import { describe, expect, it } from "vitest";
import {
  AVATAR_SIZE,
  BASE_HEAD,
  OVERLAY_HEAD,
  SKIN_SIZE,
} from "../shared/constants.ts";
import type { RgbaPixel } from "../shared/types.ts";
import { composePixel, convertDecodedSkin } from "./compose.ts";

describe("source-over RGBA parity", () => {
  it.each<{ base: RgbaPixel; overlay: RgbaPixel; want: RgbaPixel }>([
    {
      base: [12, 34, 56, 255],
      overlay: [99, 88, 77, 0],
      want: [12, 34, 56, 255],
    },
    {
      base: [12, 34, 56, 127],
      overlay: [99, 88, 77, 255],
      want: [99, 88, 77, 255],
    },
    {
      base: [0, 0, 255, 255],
      overlay: [255, 0, 0, 128],
      want: [128, 0, 127, 255],
    },
    {
      base: [0, 0, 255, 128],
      overlay: [255, 0, 0, 128],
      want: [170, 0, 85, 192],
    },
    {
      base: [200, 100, 50, 128],
      overlay: [1, 2, 3, 0],
      want: [200, 100, 50, 128],
    },
    {
      base: [255, 255, 255, 0],
      overlay: [10, 20, 30, 128],
      want: [10, 20, 30, 128],
    },
    { base: [255, 5, 3, 0], overlay: [99, 88, 77, 0], want: [0, 0, 0, 0] },
    { base: [0, 0, 0, 170], overlay: [1, 1, 1, 102], want: [1, 1, 1, 204] },
    {
      base: [1, 255, 128, 1],
      overlay: [255, 1, 64, 1],
      want: [128, 128, 96, 2],
    },
  ])("composes $base under $overlay to $want", ({ base, overlay, want }) => {
    expect(composePixel(base, overlay)).toEqual({ ok: true, value: want });
  });
  it("rejects malformed channels before composition", () => {
    expect(composePixel([0, 0, 0, -1], [0, 0, 0, 0])).toEqual({
      ok: false,
      error: "invalid-pixel",
    });
    expect(composePixel([0, 0, 0, 0], [0, 0, 0, 256])).toEqual({
      ok: false,
      error: "invalid-pixel",
    });
  });
  it.each([false, true])(
    "extracts every coordinate in order with opaque overlay=%s",
    (overlayVisible) => {
      const data = new Uint8ClampedArray(SKIN_SIZE * SKIN_SIZE * 4);
      for (let y = 0; y < SKIN_SIZE; y++)
        for (let x = 0; x < SKIN_SIZE; x++) {
          data.set([x, y, x + y, 255], (y * SKIN_SIZE + x) * 4);
        }
      if (!overlayVisible)
        for (let y = 0; y < AVATAR_SIZE; y++)
          for (let x = 0; x < AVATAR_SIZE; x++) {
            data[
              ((OVERLAY_HEAD.y + y) * SKIN_SIZE + OVERLAY_HEAD.x + x) * 4 + 3
            ] = 0;
          }
      const result = convertDecodedSkin({
        width: SKIN_SIZE,
        height: SKIN_SIZE,
        data,
      });
      expect(result.ok).toBe(true);
      if (!result.ok) throw new Error("Expected matrix");
      const origin = overlayVisible ? OVERLAY_HEAD : BASE_HEAD;
      expect(result.value).toHaveLength(8);
      for (let y = 0; y < 8; y++) {
        expect(result.value[y]).toHaveLength(8);
        for (let x = 0; x < 8; x++) {
          const actual = result.value[y]?.[x];
          if (!actual) throw new Error("Missing coordinate");
          expect(
            [actual.slice(1, 3), actual.slice(3, 5), actual.slice(5, 7)].map(
              (channel) => Number.parseInt(channel, 16),
            ),
          ).toEqual([origin.x + x, origin.y + y, origin.x + x + origin.y + y]);
          expect(actual).toMatch(/^#[0-9A-F]{6}FF$/);
        }
      }
      expect(result.value[0][0]).toBe(
        overlayVisible ? "#280830FF" : "#080810FF",
      );
      expect(result.value[7][7]).toBe(
        overlayVisible ? "#2F0F3EFF" : "#0F0F1EFF",
      );
    },
  );
  it.each([
    [64, 32],
    [63, 64],
    [64, 63],
  ])("rejects %s by %s without scaling", (width, height) => {
    expect(
      convertDecodedSkin({
        width,
        height,
        data: new Uint8ClampedArray(width * height * 4),
      }),
    ).toEqual({ ok: false, error: "invalid-dimensions" });
  });
  it.each([-1, 1])("rejects buffer length delta %s", (delta) => {
    expect(
      convertDecodedSkin({
        width: SKIN_SIZE,
        height: SKIN_SIZE,
        data: new Uint8ClampedArray(SKIN_SIZE * SKIN_SIZE * 4 + delta),
      }),
    ).toEqual({ ok: false, error: "decode-failed" });
  });
});
