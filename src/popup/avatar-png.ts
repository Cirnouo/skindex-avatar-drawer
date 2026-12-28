import {
  AVATAR_EXPORT,
  AVATAR_SIZE,
  PNG_MIME_TYPE,
  PNG_SIGNATURE,
} from "../shared/constants.ts";
import type { AvatarMatrix } from "../shared/types.ts";
import { pngCrc } from "../skin-conversion/png.ts";

export function avatarPixels(matrix: AvatarMatrix) {
  const rgba = new Uint8ClampedArray(AVATAR_SIZE * AVATAR_SIZE * 4);
  let offset = 0;
  for (const row of matrix)
    for (const pixel of row)
      for (let channel = 0; channel < 4; channel++)
        rgba[offset++] = Number.parseInt(
          pixel.slice(1 + channel * 2, 3 + channel * 2),
          16,
        );
  return rgba;
}

export function validSize(size: number) {
  return (
    size >= AVATAR_SIZE &&
    size <= AVATAR_EXPORT.maxSize &&
    size % AVATAR_SIZE === 0
  );
}

function chunk(type: string, data: Uint8Array) {
  const bytes = new Uint8Array(12 + data.length);
  const view = new DataView(bytes.buffer);
  view.setUint32(0, data.length);
  bytes.set(new TextEncoder().encode(type), 4);
  bytes.set(data, 8);
  view.setUint32(8 + data.length, pngCrc(bytes.subarray(4, 8 + data.length)));
  return bytes;
}

export async function avatarPng(rgba: Uint8ClampedArray, size: number) {
  if (!validSize(size) || rgba.length !== AVATAR_SIZE * AVATAR_SIZE * 4)
    throw new RangeError("Invalid avatar dimensions");
  const header = new Uint8Array(13);
  const view = new DataView(header.buffer);
  view.setUint32(0, size);
  view.setUint32(4, size);
  header.set([8, 6], 8);
  // Replicate straight RGBA bytes without a premultiplying canvas round trip.
  // The zero byte at the start of each scanline selects PNG filter None.
  const stride = size * 4 + 1;
  const scale = size / AVATAR_SIZE;
  const rows = new Uint8Array(stride * size);
  for (let y = 0; y < AVATAR_SIZE; y++) {
    const start = y * scale * stride;
    for (let x = 0; x < AVATAR_SIZE; x++) {
      const offset = (y * AVATAR_SIZE + x) * 4;
      const pixel = rgba.subarray(offset, offset + 4);
      for (let i = 0; i < scale; i++)
        rows.set(pixel, start + 1 + (x * scale + i) * 4);
    }
    for (let i = 1; i < scale; i++)
      rows.copyWithin(start + i * stride, start, start + stride);
  }
  const deflated = new Blob([rows])
    .stream()
    .pipeThrough(new CompressionStream("deflate"));
  return new Blob(
    [
      new Uint8Array(PNG_SIGNATURE),
      chunk("IHDR", header),
      chunk("IDAT", new Uint8Array(await new Response(deflated).arrayBuffer())),
      chunk("IEND", new Uint8Array(0)),
    ],
    { type: PNG_MIME_TYPE },
  );
}
