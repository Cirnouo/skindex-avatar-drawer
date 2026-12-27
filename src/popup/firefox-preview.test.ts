import { inflateSync } from "node:zlib";
import { afterEach, expect, it, vi } from "vitest";
import { PNG_SIGNATURE } from "../shared/constants.ts";
import { pngCrc } from "../skin-conversion/png.ts";
import { readStraightPixels } from "../skin-conversion/straight-pixels.ts";
import { firefoxPreview } from "./firefox-preview.ts";

vi.mock("../skin-conversion/straight-pixels.ts", () => ({
  readStraightPixels: vi.fn(),
}));

afterEach(() => {
  vi.unstubAllGlobals();
  vi.resetAllMocks();
});

function preview() {
  const pixels = Uint8ClampedArray.from({ length: 256 }, (_, i) => i);
  const close = vi.fn();
  const decode = vi.fn().mockResolvedValue({ close });
  vi.stubGlobal("createImageBitmap", decode);
  return { pixels, decode, close };
}

it("encodes only the 8×8 straight-alpha preview and returns the exact PNG checked by the decoder", async () => {
  const { pixels, close, decode } = preview();
  vi.mocked(readStraightPixels).mockResolvedValue(pixels);
  const uri = await firefoxPreview(pixels);
  expect(uri).toMatch(/^data:image\/png;base64,/);
  const png = Buffer.from(uri.slice(uri.indexOf(",") + 1), "base64");
  expect(decode).toHaveBeenCalledExactlyOnceWith(expect.any(Blob), {
    premultiplyAlpha: "none",
    colorSpaceConversion: "none",
  });
  const blob: Blob = decode.mock.calls[0]?.[0];
  expect(blob.type).toBe("image/png");
  expect(Buffer.from(await blob.arrayBuffer())).toEqual(png);
  expect(close).toHaveBeenCalledOnce();
  expect([...png.subarray(0, 8)]).toEqual(PNG_SIGNATURE);
  let offset = 8;
  for (const name of ["IHDR", "IDAT", "IEND"]) {
    const end = offset + 8 + png.readUInt32BE(offset);
    expect(png.toString("ascii", offset + 4, offset + 8)).toBe(name);
    expect(png.readUInt32BE(end)).toBe(pngCrc(png.subarray(offset + 4, end)));
    const data = png.subarray(offset + 8, end);
    if (name === "IHDR")
      expect([...data]).toEqual([0, 0, 0, 8, 0, 0, 0, 8, 8, 6, 0, 0, 0]);
    if (name === "IDAT") {
      const rows = inflateSync(data);
      expect(rows).toHaveLength(8 * 33);
      for (let y = 0; y < 8; y++) {
        expect([...rows.subarray(y * 33, (y + 1) * 33)]).toEqual([
          0,
          ...pixels.subarray(y * 32, (y + 1) * 32),
        ]);
      }
    }
    if (name === "IEND") expect(data).toHaveLength(0);
    offset = end + 4;
  }
  expect(offset).toBe(png.length);
});

it.each(["truncated", "changed", "unreadable"])(
  "closes the bitmap and refuses a %s readback",
  async (failure) => {
    const { pixels, close } = preview();
    const read = vi.mocked(readStraightPixels);
    if (failure === "unreadable")
      read.mockRejectedValue(Error("plane unavailable"));
    else
      read.mockResolvedValue(
        failure === "truncated" ? pixels.slice(0, -1) : pixels.with(255, 0),
      );
    await expect(firefoxPreview(pixels)).rejects.toThrow(
      failure === "unreadable"
        ? "plane unavailable"
        : "Preview precision mismatch",
    );
    expect(close).toHaveBeenCalledOnce();
  },
);
