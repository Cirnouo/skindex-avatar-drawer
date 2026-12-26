import { afterEach, expect, it, vi } from "vitest";
import { readStraightPixels } from "./straight-pixels.ts";

afterEach(() => vi.unstubAllGlobals());

const bitmap = { width: 1, height: 1 } as ImageBitmap;
function plane(format: string, stride = 4) {
  const close = vi.fn();
  vi.stubGlobal(
    "VideoFrame",
    class {
      format = format;
      codedWidth = 1;
      codedHeight = 1;
      close = close;
      async copyTo(data: Uint8ClampedArray) {
        data.set([1, 255, 128, 1]);
        return [{ offset: 0, stride }];
      }
    },
  );
  return close;
}

it.each([
  ["RGBA", [1, 255, 128, 1]],
  ["BGRA", [128, 255, 1, 1]],
  ["RGBX", [1, 255, 128, 255]],
  ["BGRX", [128, 255, 1, 255]],
] as const)(
  "copies native %s without premultiplication",
  async (format, expected) => {
    const close = plane(format);
    expect(Array.from(await readStraightPixels(bitmap))).toEqual(expected);
    expect(close).toHaveBeenCalledOnce();
  },
);

it.each([
  ["I420", 4],
  ["BGRA", 8],
] as const)("refuses unknown plane or stride %s %i", async (format, stride) => {
  const close = plane(format, stride);
  await expect(readStraightPixels(bitmap)).rejects.toThrow();
  expect(close).toHaveBeenCalledOnce();
});
