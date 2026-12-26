import { PNG_SIGNATURE, SKIN_SIZE } from "../shared/constants.ts";
import type { ConversionResult } from "./result.ts";

export interface PngLayout {
  readonly width: number;
  readonly height: number;
  readonly bitDepth: number;
  readonly colorType: number;
  readonly interlace: number;
}

/** Internal layout arithmetic; the caller validates IHDR and bounds dimensions first. */
export function filteredDataLength(layout: PngLayout): number {
  const channels =
    layout.colorType === 2
      ? 3
      : layout.colorType === 4
        ? 2
        : layout.colorType === 6
          ? 4
          : 1;
  const bitsPerPixel = channels * layout.bitDepth;
  const passes =
    layout.interlace === 0
      ? [[0, 0, 1, 1] as const]
      : ([
          [0, 0, 8, 8],
          [4, 0, 8, 8],
          [0, 4, 4, 8],
          [2, 0, 4, 4],
          [0, 2, 2, 4],
          [1, 0, 2, 2],
          [0, 1, 1, 2],
        ] as const);
  let bytes = 0;
  for (const [x, y, stepX, stepY] of passes) {
    const columns = Math.max(0, Math.ceil((layout.width - x) / stepX));
    const rows = Math.max(0, Math.ceil((layout.height - y) / stepY));
    if (columns === 0 || rows === 0) continue;
    bytes += rows * (1 + Math.ceil((columns * bitsPerPixel) / 8));
  }
  return bytes;
}

interface ValidatedPng {
  readonly compressed: readonly Uint8Array<ArrayBuffer>[];
  readonly layout: PngLayout;
  readonly filteredBytes: number;
}

export function pngCrc(bytes: Uint8Array) {
  let crc = 0xffffffff;
  for (const byte of bytes) {
    crc ^= byte;
    for (let bit = 0; bit < 8; bit++)
      crc = (crc >>> 1) ^ (crc & 1 ? 0xedb88320 : 0);
  }
  return (crc ^ 0xffffffff) >>> 0;
}

/** Browser decoders may tolerate truncated PNGs and ignore CRCs/APNG chunks.
 * Validate the complete container before giving a static PNG to the decoder.
 */
export function validatePng(bytes: Uint8Array): ConversionResult<ValidatedPng> {
  if (!PNG_SIGNATURE.every((byte, index) => bytes[index] === byte))
    return { ok: false, error: "invalid-png-signature" };
  const invalid = { ok: false, error: "decode-failed" } as const;
  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  let offset: number = PNG_SIGNATURE.length;
  let header = false;
  let imageData = false;
  let dataEnded = false;
  let palette = false;
  let width = 0;
  let height = 0;
  let bitDepth = 0;
  let colorType = 0;
  let interlace = 0;
  const compressed: Uint8Array<ArrayBuffer>[] = [];
  while (offset + 12 <= bytes.length) {
    const length = view.getUint32(offset);
    const end = offset + 12 + length;
    if (end > bytes.length) return invalid;
    const type = String.fromCharCode(...bytes.subarray(offset + 4, offset + 8));
    if (!/^[A-Za-z]{2}[A-Z][A-Za-z]$/.test(type)) return invalid;
    if (pngCrc(bytes.subarray(offset + 4, end - 4)) !== view.getUint32(end - 4))
      return invalid;
    if (!header && type !== "IHDR") return invalid;
    if (type === "IHDR") {
      if (header || length !== 13) return invalid;
      header = true;
      width = view.getUint32(offset + 8);
      height = view.getUint32(offset + 12);
      const depth = view.getUint8(offset + 16);
      const color = view.getUint8(offset + 17);
      bitDepth = depth;
      colorType = color;
      interlace = view.getUint8(offset + 20);
      const depths: Readonly<Record<number, readonly number[]>> = {
        0: [1, 2, 4, 8, 16],
        2: [8, 16],
        3: [1, 2, 4, 8],
        4: [8, 16],
        6: [8, 16],
      };
      if (
        !width ||
        !height ||
        !depths[color]?.includes(depth) ||
        view.getUint8(offset + 18) !== 0 ||
        view.getUint8(offset + 19) !== 0 ||
        view.getUint8(offset + 20) > 1
      )
        return invalid;
    } else if (type === "IDAT") {
      if (dataEnded) return invalid;
      imageData = true;
      compressed.push(new Uint8Array(bytes.subarray(offset + 8, end - 4)));
    } else {
      if (imageData) dataEnded = true;
      if (type === "IEND") {
        if (length !== 0 || !imageData || end !== bytes.length) return invalid;
        if (width !== SKIN_SIZE || height !== SKIN_SIZE)
          return {
            ok: false,
            error: "invalid-dimensions",
            dimensions: { width, height },
          };
        const layout = { width, height, bitDepth, colorType, interlace };
        return {
          ok: true,
          value: {
            compressed,
            layout,
            filteredBytes: filteredDataLength(layout),
          },
        };
      }
      if (type === "PLTE") {
        if (
          palette ||
          imageData ||
          length === 0 ||
          length > 768 ||
          length % 3 !== 0
        )
          return invalid;
        palette = true;
      } else if (
        type === "acTL" ||
        type === "fcTL" ||
        type === "fdAT" ||
        type[0] === type[0]?.toUpperCase()
      ) {
        return invalid;
      }
    }
    offset = end;
  }
  return invalid;
}
