import { deflateSync } from "node:zlib";
import { PNG_SIGNATURE, SKIN_SIZE } from "../../src/shared/constants.ts";

// Encode fixture samples directly; production composition never computes expected colors.
export function chunk(type: string, data: Buffer): Buffer {
  const payload = Buffer.concat([Buffer.from(type), data]);
  let crc = 0xffffffff;
  for (const byte of payload) {
    crc ^= byte;
    for (let bit = 0; bit < 8; bit++)
      crc = (crc >>> 1) ^ (crc & 1 ? 0xedb88320 : 0);
  }
  const result = Buffer.alloc(data.length + 12);
  result.writeUInt32BE(data.length);
  payload.copy(result, 4);
  result.writeUInt32BE((crc ^ 0xffffffff) >>> 0, result.length - 4);
  return result;
}

const fox = [
  ".D....D.",
  ".OD..DO.",
  ".WOOOOW.",
  "OOOOOOOO",
  "OODOODOO",
  "OWWDDWWO",
  ".WWWWWW.",
  "..WWWW..",
] as const;
const palette: Record<string, number[]> = {
  D: [36, 45, 55, 255],
  O: [242, 137, 62, 255],
  W: [255, 238, 201, 255],
};

export function png(
  options: {
    width?: number;
    height?: number;
    portrait?: boolean;
    animated?: boolean;
    brokenDeflate?: boolean;
    truncatedDeflate?: boolean;
    shortScanlines?: boolean;
    totalBytes?: number;
    lowAlpha?: boolean;
    splitData?: boolean;
    excessivePixels?: boolean;
    surplusBytes?: number;
  } = {},
): Buffer {
  const { width = SKIN_SIZE, height = SKIN_SIZE } = options;
  const header = Buffer.alloc(13);
  header.writeUInt32BE(width, 0);
  header.writeUInt32BE(height, 4);
  header[8] = 8;
  header[9] = 6;
  const scanlines = Buffer.alloc(height * (width * 4 + 1));
  for (let y = 0; y < height; y++)
    for (let x = 0; x < width; x++) {
      const offset = y * (width * 4 + 1) + 1 + x * 4;
      if (options.portrait) {
        const color = palette[fox[y - 8]?.[x - 8] ?? ""];
        if (color) scanlines.set(color, offset);
        continue;
      }
      if (x >= 8 && x < 16 && y >= 8 && y < 16)
        scanlines.set(
          options.lowAlpha ? [1, 255, 128, 1] : [0, 0, 255, 128],
          offset,
        );
      if (x >= 40 && x < 48 && y >= 8 && y < 16)
        scanlines.set(
          options.lowAlpha ? [0, 0, 0, 0] : [255, 0, 0, 128],
          offset,
        );
    }
  const chunks = [Buffer.from(PNG_SIGNATURE), chunk("IHDR", header)];
  if (options.animated) {
    const animation = Buffer.alloc(8);
    animation.writeUInt32BE(1);
    chunks.push(chunk("acTL", animation));
  }
  let compressed = deflateSync(
    options.excessivePixels
      ? Buffer.alloc(100_000)
      : options.shortScanlines
        ? scanlines.subarray(0, -100)
        : Buffer.concat([scanlines, Buffer.alloc(options.surplusBytes ?? 0)]),
  );
  if (options.brokenDeflate) compressed = Buffer.from([1, 2, 3]);
  if (options.truncatedDeflate) compressed = compressed.subarray(0, -4);
  if (options.splitData) {
    const middle = Math.floor(compressed.length / 2);
    chunks.push(
      chunk("IDAT", compressed.subarray(0, middle)),
      chunk("IDAT", compressed.subarray(middle)),
    );
  } else chunks.push(chunk("IDAT", compressed));
  const end = chunk("IEND", Buffer.alloc(0));
  if (options.totalBytes)
    chunks.push(
      chunk(
        "paDd",
        Buffer.alloc(
          options.totalBytes - Buffer.concat(chunks).length - end.length - 12,
        ),
      ),
    );
  return Buffer.concat([...chunks, end]);
}

/** Caller supplies independently calculated filtered bytes for PNG layout tests. */
export function layoutPng(
  colorType: number,
  bitDepth: number,
  interlace: number,
  filteredBytes: number,
): Buffer {
  const header = Buffer.alloc(13);
  header.writeUInt32BE(SKIN_SIZE, 0);
  header.writeUInt32BE(SKIN_SIZE, 4);
  header[8] = bitDepth;
  header[9] = colorType;
  header[12] = interlace;
  const chunks = [Buffer.from(PNG_SIGNATURE), chunk("IHDR", header)];
  if (colorType === 3) chunks.push(chunk("PLTE", Buffer.from([0, 0, 0])));
  chunks.push(
    chunk("IDAT", deflateSync(Buffer.alloc(filteredBytes))),
    chunk("IEND", Buffer.alloc(0)),
  );
  return Buffer.concat(chunks);
}

// [color type, bit depth, noninterlaced bytes, Adam7 bytes]. Black zero-valued
// samples and filter=0 make each format's valid scanline boundaries explicit.
export const PNG_LAYOUT_CASES = [
  [0, 1, 576, 632],
  [0, 2, 1088, 1144],
  [0, 4, 2112, 2168],
  [0, 8, 4160, 4216],
  [0, 16, 8256, 8312],
  [2, 8, 12352, 12408],
  [2, 16, 24640, 24696],
  [3, 1, 576, 632],
  [3, 2, 1088, 1144],
  [3, 4, 2112, 2168],
  [3, 8, 4160, 4216],
  [4, 8, 8256, 8312],
  [4, 16, 16448, 16504],
  [6, 8, 16448, 16504],
  [6, 16, 32832, 32888],
] as const;
