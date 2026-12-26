import { expect, type Page, test } from "@playwright/test";
import { build } from "vite";
import { MAX_FILE_BYTES, PNG_SIGNATURE } from "../src/shared/constants.ts";
import type { convertSkinFile } from "../src/skin-conversion/decode.ts";
import { layoutPng, PNG_LAYOUT_CASES, png } from "./fixtures/png.ts";

let adapterScript: string;
test.beforeAll(async ({ browserName }) => {
  const bundle = await build({
    configFile: false,
    define: {
      "import.meta.env.FIREFOX": JSON.stringify(browserName === "firefox"),
    },
    logLevel: "silent",
    build: {
      write: false,
      minify: false,
      lib: {
        entry: "src/skin-conversion/decode.ts",
        formats: ["iife"],
        name: "skinConversion",
      },
    },
  });
  const output = Array.isArray(bundle) ? bundle[0] : bundle;
  if (!output || !("output" in output))
    throw new Error("Expected browser bundle");
  const script = output.output.find((entry) => entry.type === "chunk");
  if (script?.type !== "chunk")
    throw new Error("Missing browser adapter bundle");
  adapterScript = script.code;
});
test.beforeEach(async ({ page }) => {
  // Match the secure context of an extension page, without a live origin.
  await page.context().setOffline(true);
  await page.goto(new URL("./fixtures/blank.html", import.meta.url).href);
  await page.addScriptTag({ content: adapterScript });
});

async function convert(page: Page, bytes: Buffer, mime = "image/png") {
  return page.evaluate(
    async ({ base64, mime }) => {
      const bytes = Uint8Array.from(atob(base64), (character) =>
        character.charCodeAt(0),
      );
      const adapter = (
        globalThis as unknown as {
          skinConversion: { convertSkinFile: typeof convertSkinFile };
        }
      ).skinConversion;
      return adapter.convertSkinFile(
        new File([bytes], "skin.png", { type: mime }),
      );
    },
    { base64: bytes.toString("base64"), mime },
  );
}

test("real PNG decoder preserves partial alpha before deterministic composition", async ({
  page,
}) => {
  expect(await convert(page, png())).toEqual({
    ok: true,
    value: Array.from({ length: 8 }, () => Array(8).fill("#AA0055C0")),
  });
});
test("accepts a PNG at the exact byte limit", async ({ page }) => {
  const result = await convert(page, png({ totalBytes: MAX_FILE_BYTES }));
  expect(result.ok).toBe(true);
});
test("preserves non-premultiplied RGB at very low alpha", async ({ page }) => {
  expect(await convert(page, png({ lowAlpha: true }))).toEqual({
    ok: true,
    value: Array.from({ length: 8 }, () => Array(8).fill("#01FF8001")),
  });
});
test("keeps asymmetric head coordinates and transparent corners", async ({
  page,
}) => {
  const result = await convert(page, png({ portrait: true }));
  expect(result.ok).toBe(true);
  if (result.ok) {
    expect(result.value[0]?.[0]).toBe("#00000000");
    expect(result.value[0]?.[1]).toBe("#242D37FF");
    expect(result.value[7]?.[1]).toBe("#00000000");
    expect(result.value[3]?.[0]).toBe("#F2893EFF");
  }
});
test("decodes a zlib stream split across contiguous IDAT chunks", async ({
  page,
}) => {
  expect(await convert(page, png({ splitData: true }))).toEqual({
    ok: true,
    value: Array.from({ length: 8 }, () => Array(8).fill("#AA0055C0")),
  });
});
for (const mime of ["", "image/jpeg", "application/octet-stream"]) {
  test(`rejects MIME ${JSON.stringify(mime)}`, async ({ page }) => {
    expect(await convert(page, png(), mime)).toEqual({
      ok: false,
      error: "invalid-file-type",
    });
  });
}
test("rejects oversized input before decoding", async ({ page }) => {
  expect(await convert(page, png({ totalBytes: MAX_FILE_BYTES + 1 }))).toEqual({
    ok: false,
    error: "file-too-large",
  });
});
for (const [name, bytes] of [
  ["spoofed JPEG", Buffer.from([255, 216, 255, 224, 1, 2, 3, 4])],
  ["wrong PNG signature", Buffer.from([0, ...PNG_SIGNATURE.slice(1)])],
  ["empty input", Buffer.alloc(0)],
  ["short signature", Buffer.from(PNG_SIGNATURE.slice(0, 7))],
] as const) {
  test(`rejects ${name}`, async ({ page }) => {
    expect(await convert(page, bytes)).toEqual({
      ok: false,
      error: "invalid-png-signature",
    });
  });
}
for (const [width, height] of [
  [64, 32],
  [63, 64],
  [64, 63],
]) {
  test(`rejects ${width} by ${height} PNG`, async ({ page }) => {
    expect(await convert(page, png({ width, height }))).toEqual({
      ok: false,
      error: "invalid-dimensions",
      dimensions: { width, height },
    });
  });
}
for (const [name, bytes] of [
  ["signature only", Buffer.from(PNG_SIGNATURE)],
  ["truncated IDAT", png().subarray(0, 45)],
  ["missing IEND", png().subarray(0, -12)],
  ["truncated IEND", png().subarray(0, -1)],
  [
    "invalid chunk CRC",
    (() => {
      const bytes = png();
      bytes[29] = bytes.readUInt8(29) ^ 1;
      return bytes;
    })(),
  ],
  ["broken compressed data", png({ brokenDeflate: true })],
  ["truncated compressed stream", png({ truncatedDeflate: true })],
  ["short decompressed pixels", png({ shortScanlines: true })],
  ["one surplus decompressed byte", png({ surplusBytes: 1 })],
  ["one surplus decompressed row", png({ surplusBytes: 257 })],
  ["excessive decompressed pixels", png({ excessivePixels: true })],
  ["animation", png({ animated: true })],
  ["trailing junk", Buffer.concat([png(), Buffer.from([1])])],
] as const) {
  test(`rejects ${name} without a matrix`, async ({ page }) => {
    expect(await convert(page, bytes)).toEqual({
      ok: false,
      error: "decode-failed",
    });
  });
}

for (const [color, depth, plainBytes, adamBytes] of PNG_LAYOUT_CASES) {
  for (const interlace of [0, 1]) {
    test(`accepts static color ${color} depth ${depth} interlace ${interlace}`, async ({
      page,
    }) => {
      expect(
        await convert(
          page,
          layoutPng(
            color,
            depth,
            interlace,
            interlace ? adamBytes : plainBytes,
          ),
        ),
      ).toEqual({
        ok: true,
        value: Array.from({ length: 8 }, () =>
          Array(8).fill(color === 4 || color === 6 ? "#00000000" : "#000000FF"),
        ),
      });
    });
  }
}
