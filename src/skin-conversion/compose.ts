import {
  AVATAR_SIZE,
  BASE_HEAD,
  OVERLAY_HEAD,
  SKIN_SIZE,
} from "../shared/constants.ts";
import type { AvatarMatrix, RgbaPixel } from "../shared/types.ts";
import type { ConversionResult } from "./result.ts";
import { createAvatarMatrix, createRgbaPixel } from "./values.ts";

/** Round a nonnegative rational to nearest integer, with exact halves upward. */
function roundRatio(numerator: number, denominator: number): number {
  return Math.floor((2 * numerator + denominator) / (2 * denominator));
}

export function composePixel(
  base: RgbaPixel,
  overlay: RgbaPixel,
): ConversionResult<RgbaPixel> {
  const checkedBase = createRgbaPixel(base);
  if (!checkedBase.ok) return checkedBase;
  const checkedOverlay = createRgbaPixel(overlay);
  if (!checkedOverlay.ok) return checkedOverlay;
  const b = checkedBase.value;
  const o = checkedOverlay.value;
  // Keep alpha as a rational until each output channel is rounded once.
  // All products (including doubled numerators) fit exactly in JS integers.
  const baseWeight = b[3] * (255 - o[3]);
  const overlayWeight = o[3] * 255;
  const alpha = overlayWeight + baseWeight;
  if (alpha === 0) return createRgbaPixel([0, 0, 0, 0]);
  return createRgbaPixel([
    roundRatio(o[0] * overlayWeight + b[0] * baseWeight, alpha),
    roundRatio(o[1] * overlayWeight + b[1] * baseWeight, alpha),
    roundRatio(o[2] * overlayWeight + b[2] * baseWeight, alpha),
    roundRatio(alpha, 255),
  ]);
}

export interface DecodedSkin {
  readonly width: number;
  readonly height: number;
  readonly data: Uint8ClampedArray;
}

export function convertDecodedSkin(
  skin: DecodedSkin,
): ConversionResult<AvatarMatrix> {
  if (skin.width !== SKIN_SIZE || skin.height !== SKIN_SIZE)
    return { ok: false, error: "invalid-dimensions" };
  if (
    !(skin.data instanceof Uint8ClampedArray) ||
    skin.data.length !== SKIN_SIZE * SKIN_SIZE * 4
  )
    return { ok: false, error: "decode-failed" };
  const rows: string[][] = [];
  for (let y = 0; y < AVATAR_SIZE; y++) {
    const row: string[] = [];
    for (let x = 0; x < AVATAR_SIZE; x++) {
      const read = (origin: { x: number; y: number }): RgbaPixel => {
        const offset = ((origin.y + y) * SKIN_SIZE + origin.x + x) * 4;
        // The fixed buffer length and shared coordinates bound every read.
        return [
          skin.data[offset] as number,
          skin.data[offset + 1] as number,
          skin.data[offset + 2] as number,
          skin.data[offset + 3] as number,
        ];
      };
      const pixel = composePixel(read(BASE_HEAD), read(OVERLAY_HEAD));
      if (!pixel.ok) return pixel;
      row.push(
        `#${pixel.value
          .map((channel) => channel.toString(16).padStart(2, "0"))
          .join("")
          .toUpperCase()}`,
      );
    }
    rows.push(row);
  }
  return createAvatarMatrix(rows);
}
