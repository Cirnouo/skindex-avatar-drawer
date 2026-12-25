import { afterEach, describe, expect, it, vi } from "vitest";
import { png } from "../../e2e/fixtures/png.ts";
import {
  MAX_FILE_BYTES,
  PNG_MIME_TYPE,
  PNG_SIGNATURE,
  SKIN_SIZE,
} from "../shared/constants.ts";
import { convertSkinFile } from "./decode.ts";

afterEach(() => vi.unstubAllGlobals());

function skin(bytes = png(), type = PNG_MIME_TYPE): File {
  return new File([new Uint8Array(bytes)], "skin.png", { type });
}

// Node has real File and DecompressionStream APIs, but no image/canvas decoder.
// Only those unavailable browser boundaries are replaced; Chromium tests cover them for real.
function browserBoundary(
  options: {
    width?: number;
    context?: "null" | "throw" | "read-fails" | "low-precision";
  } = {},
) {
  const bitmap = {
    width: options.width ?? SKIN_SIZE,
    height: SKIN_SIZE,
    close: vi.fn(),
  };
  vi.stubGlobal("createImageBitmap", async () => bitmap);
  vi.stubGlobal(
    "OffscreenCanvas",
    class {
      getContext() {
        if (options.context === "null") return null;
        if (options.context === "throw")
          throw new Error("private canvas details");
        return {
          globalCompositeOperation: "source-over",
          getContextAttributes() {
            return {
              colorType:
                options.context === "low-precision" ? "unorm8" : "float16",
            };
          },
          drawImage() {},
          getImageData() {
            if (options.context === "read-fails")
              throw new Error("private readback details");
            return {
              width: SKIN_SIZE,
              height: SKIN_SIZE,
              data: new Uint8ClampedArray(SKIN_SIZE * SKIN_SIZE * 4),
            };
          },
        };
      }
    },
  );
  return bitmap;
}

describe("browser adapter error and lifetime boundary", () => {
  it("returns a matrix and releases a decoded bitmap", async () => {
    const bitmap = browserBoundary();
    expect(await convertSkinFile(skin())).toEqual({
      ok: true,
      value: Array.from({ length: 8 }, () => Array(8).fill("#00000000")),
    });
    expect(bitmap.close).toHaveBeenCalledOnce();
  });
  it.each(["null", "throw", "read-fails", "low-precision"] as const)(
    "releases the bitmap after canvas %s",
    async (context) => {
      const bitmap = browserBoundary({ context });
      expect(await convertSkinFile(skin())).toEqual({
        ok: false,
        error: "decode-failed",
      });
      expect(bitmap.close).toHaveBeenCalledOnce();
    },
  );
  it("rejects decoder dimension mismatch and releases bitmap", async () => {
    const bitmap = browserBoundary({ width: SKIN_SIZE - 1 });
    expect(await convertSkinFile(skin())).toEqual({
      ok: false,
      error: "invalid-dimensions",
      dimensions: { width: SKIN_SIZE - 1, height: SKIN_SIZE },
    });
    expect(bitmap.close).toHaveBeenCalledOnce();
  });
  it("reports actual dimensions from validated headers before decoding", async () => {
    expect(await convertSkinFile(skin(png({ width: 63 })))).toEqual({
      ok: false,
      error: "invalid-dimensions",
      dimensions: { width: 63, height: 64 },
    });
  });
  it("contains file read exceptions", async () => {
    const file = skin();
    vi.spyOn(file, "arrayBuffer").mockRejectedValue(
      new Error("private file path"),
    );
    expect(await convertSkinFile(file)).toEqual({
      ok: false,
      error: "decode-failed",
    });
  });
  it("contains browser decode exceptions", async () => {
    vi.stubGlobal("createImageBitmap", async () => {
      throw new Error("private decoder details");
    });
    expect(await convertSkinFile(skin())).toEqual({
      ok: false,
      error: "decode-failed",
    });
  });
  it.each([
    [skin(png(), ""), "invalid-file-type"],
    [skin(png({ totalBytes: MAX_FILE_BYTES + 1 })), "file-too-large"],
    [skin(Buffer.from([0])), "invalid-png-signature"],
    [skin(Buffer.from(PNG_SIGNATURE)), "decode-failed"],

    [skin(png({ truncatedDeflate: true })), "decode-failed"],
    [skin(png({ excessivePixels: true })), "decode-failed"],
    [skin(png({ surplusBytes: 1 })), "decode-failed"],
    [skin(png({ surplusBytes: 257 })), "decode-failed"],
  ] as const)("rejects invalid file with %s", async (file, error) => {
    expect(await convertSkinFile(file)).toEqual({ ok: false, error });
  });
});
