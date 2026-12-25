import { AVATAR_SIZE } from "../shared/constants.ts";
import type {
  AvatarMatrix,
  Eight,
  HexRgba,
  RgbaPixel,
} from "../shared/types.ts";
import type { ConversionResult } from "./result.ts";

export function createRgbaPixel(value: unknown): ConversionResult<RgbaPixel> {
  if (!Array.isArray(value) || value.length !== 4)
    return { ok: false, error: "invalid-pixel" };
  for (const channel of value) {
    if (!Number.isInteger(channel) || channel < 0 || channel > 255)
      return { ok: false, error: "invalid-pixel" };
  }
  const pixel: RgbaPixel =
    value[3] === 0 ? [0, 0, 0, 0] : [value[0], value[1], value[2], value[3]];
  return { ok: true, value: Object.freeze(pixel) };
}

export function createHexRgba(value: unknown): ConversionResult<HexRgba> {
  if (
    typeof value !== "string" ||
    value.length !== 9 ||
    !/^#[0-9A-F]{8}$/.test(value)
  )
    return { ok: false, error: "invalid-pixel" };
  return {
    ok: true,
    value: (value.endsWith("00") ? "#00000000" : value) as HexRgba,
  };
}

export function createAvatarMatrix(
  value: unknown,
): ConversionResult<AvatarMatrix> {
  if (!Array.isArray(value) || value.length !== AVATAR_SIZE)
    return { ok: false, error: "invalid-matrix" };
  const rows: Eight<HexRgba>[] = [];
  for (const row of value) {
    if (!Array.isArray(row) || row.length !== AVATAR_SIZE)
      return { ok: false, error: "invalid-matrix" };
    const pixels: HexRgba[] = [];
    for (const candidate of row) {
      const pixel = createHexRgba(candidate);
      if (!pixel.ok) return { ok: false, error: "invalid-matrix" };
      pixels.push(pixel.value);
    }
    // Exact lengths and every element were checked above; freeze a new copy.
    rows.push(Object.freeze(pixels) as Eight<HexRgba>);
  }
  return { ok: true, value: Object.freeze(rows) as AvatarMatrix };
}
