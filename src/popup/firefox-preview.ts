import { AVATAR_SIZE, PNG_MIME_TYPE } from "../shared/constants.ts";
import { readStraightPixels } from "../skin-conversion/straight-pixels.ts";
import { avatarPng } from "./avatar-png.ts";

// An unpremultiplied bitmap transferred to bitmaprenderer can still display
// with premultiplied blending. Keep the verified matrix in a lossless local
// image instead. Its only input is the 8×8 preview, never the original file.
export async function firefoxPreview(rgba: Uint8ClampedArray) {
  const encoded = await avatarPng(rgba, AVATAR_SIZE);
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
