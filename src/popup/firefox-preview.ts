import {
  AVATAR_SIZE,
  PNG_MIME_TYPE,
  PNG_SIGNATURE,
} from "../shared/constants.ts";
import { pngCrc } from "../skin-conversion/png.ts";
import { readStraightPixels } from "../skin-conversion/straight-pixels.ts";

function chunk(type: string, data: Uint8Array) {
  const bytes = new Uint8Array(12 + data.length);
  const view = new DataView(bytes.buffer);
  view.setUint32(0, data.length);
  bytes.set(new TextEncoder().encode(type), 4);
  bytes.set(data, 8);
  view.setUint32(8 + data.length, pngCrc(bytes.subarray(4, 8 + data.length)));
  return bytes;
}

// An unpremultiplied bitmap transferred to bitmaprenderer can still display
// with premultiplied blending. Keep the verified matrix in a lossless local
// image instead. Its only input is the 8×8 preview, never the original file.
export async function firefoxPreview(rgba: Uint8ClampedArray) {
  const size = AVATAR_SIZE;
  const header = new Uint8Array(13);
  const view = new DataView(header.buffer);
  view.setUint32(0, size);
  view.setUint32(4, size);
  header.set([8, 6], 8);
  const stride = size * 4;
  // Unfiltered scanlines, each starting with a zero filter byte.
  const rows = new Uint8Array((stride + 1) * size);
  for (let y = 0; y < size; y++)
    rows.set(rgba.subarray(y * stride, (y + 1) * stride), y * (stride + 1) + 1);
  const deflated = new Blob([rows])
    .stream()
    .pipeThrough(new CompressionStream("deflate"));
  const encoded = new Blob(
    [
      new Uint8Array(PNG_SIGNATURE),
      chunk("IHDR", header),
      chunk("IDAT", new Uint8Array(await new Response(deflated).arrayBuffer())),
      chunk("IEND", new Uint8Array(0)),
    ],
    { type: PNG_MIME_TYPE },
  );
  const bitmap = await createImageBitmap(encoded, {
    premultiplyAlpha: "none",
    colorSpaceConversion: "none",
  });
  try {
    const actual = await readStraightPixels(bitmap);
    if (
      actual.length !== rgba.length ||
      actual.some((value, index) => value !== rgba[index])
    )
      throw new Error("Preview precision mismatch");
  } finally {
    bitmap.close();
  }
  return `data:${PNG_MIME_TYPE};base64,${btoa(String.fromCharCode(...new Uint8Array(await encoded.arrayBuffer())))}`;
}
