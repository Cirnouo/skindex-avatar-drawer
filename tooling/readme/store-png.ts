import { crc32, inflateSync } from "node:zlib";
import { PNG_SIGNATURE } from "../../src/shared/constants.ts";

// The renderer emits non-interlaced, 8-bit RGB or RGBA screenshots.
// Check the compressed rows too, since matching IHDR dimensions alone can
// leave a corrupt image in a gallery.
export function verifyStorePng(
  bytes: Buffer,
  { path, width, height }: { path: string; width: number; height: number },
) {
  const invalid = new Error(`Invalid store PNG: ${path}`);
  if (!PNG_SIGNATURE.every((byte, i) => bytes[i] === byte)) throw invalid;
  let stride = 0;
  let ended = false;
  const data: Buffer[] = [];
  for (let offset = 8; offset + 12 <= bytes.length; ) {
    const size = bytes.readUInt32BE(offset);
    const end = offset + 12 + size;
    if (
      end > bytes.length ||
      crc32(bytes.subarray(offset + 4, end - 4)) !== bytes.readUInt32BE(end - 4)
    )
      throw invalid;
    const type = bytes.toString("latin1", offset + 4, offset + 8);
    const payload = bytes.subarray(offset + 8, end - 4);
    if (offset === 8) {
      if (
        type !== "IHDR" ||
        size !== 13 ||
        payload.readUInt32BE(0) !== width ||
        payload.readUInt32BE(4) !== height ||
        payload[8] !== 8 ||
        (payload[9] !== 2 && payload[9] !== 6) ||
        payload[10] !== 0 ||
        payload[11] !== 0 ||
        payload[12] !== 0
      )
        throw invalid;
      stride = width * (payload[9] === 2 ? 3 : 4) + 1;
    } else if (type === "IDAT") {
      if (ended) throw invalid;
      data.push(payload);
    } else if (type === "IEND") {
      if (size !== 0 || end !== bytes.length || !data.length) throw invalid;
      const expected = stride * height;
      const rows = inflateSync(Buffer.concat(data), {
        maxOutputLength: expected,
      });
      if (rows.length !== expected) throw invalid;
      for (let i = 0; i < expected; i += stride)
        if (rows.readUInt8(i) > 4) throw invalid;
      return;
    } else {
      if (
        !/^[a-z][A-Za-z][A-Z][A-Za-z]$/.test(type) ||
        ["acTL", "fcTL", "fdAT"].includes(type)
      )
        throw invalid;
      if (data.length) ended = true;
    }
    offset = end;
  }
  throw invalid;
}
