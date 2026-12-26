import {
  MAX_FILE_BYTES,
  PNG_MIME_TYPE,
  SKIN_SIZE,
} from "../shared/constants.ts";
import type { AvatarMatrix } from "../shared/types.ts";
import { convertDecodedSkin } from "./compose.ts";
import { validatePng } from "./png.ts";
import type { ConversionResult } from "./result.ts";
import { readStraightPixels } from "./straight-pixels.ts";

/** File/Blob lifetime ends here; consumers receive only validated JSON values. */
export async function convertSkinFile(
  file: File,
): Promise<ConversionResult<AvatarMatrix>> {
  if (file.type !== PNG_MIME_TYPE)
    return { ok: false, error: "invalid-file-type" };
  if (file.size > MAX_FILE_BYTES) return { ok: false, error: "file-too-large" };
  let bitmap: ImageBitmap | undefined;
  try {
    const png = validatePng(new Uint8Array(await file.arrayBuffer()));
    if (!png.ok) return png;
    // Chromium can accept incomplete zlib streams. Native stream decompression
    // also checks the trailer/checksum. The exact validated scanline layout is
    // a hard streaming bound, including packed samples and Adam7 filter bytes.
    const reader = new Blob([...png.value.compressed])
      .stream()
      .pipeThrough(new DecompressionStream("deflate"))
      .getReader();
    let decodedBytes = 0;
    try {
      while (true) {
        const part = await reader.read();
        if (part.done) break;
        decodedBytes += part.value.byteLength;
        if (decodedBytes > png.value.filteredBytes) {
          await reader.cancel();
          return { ok: false, error: "decode-failed" };
        }
      }
    } finally {
      reader.releaseLock();
    }
    if (decodedBytes !== png.value.filteredBytes)
      return { ok: false, error: "decode-failed" };
    bitmap = await createImageBitmap(file, {
      imageOrientation: "none",
      premultiplyAlpha: "none",
      colorSpaceConversion: "none",
    });
    if (bitmap.width !== SKIN_SIZE || bitmap.height !== SKIN_SIZE)
      return {
        ok: false,
        error: "invalid-dimensions",
        dimensions: { width: bitmap.width, height: bitmap.height },
      };
    if (import.meta.env.FIREFOX) {
      const data = await readStraightPixels(bitmap);
      return convertDecodedSkin({
        width: bitmap.width,
        height: bitmap.height,
        data,
      });
    }
    const canvas = new OffscreenCanvas(SKIN_SIZE, SKIN_SIZE);
    // Float16 backing avoids 8-bit premultiplication destroying low-alpha RGB.
    const settings = {
      willReadFrequently: true,
      colorType: "float16" as const,
    };
    const context = canvas.getContext("2d", settings);
    if (!context) return { ok: false, error: "decode-failed" };
    // The pinned DOM declarations predate this Chromium canvas attribute.
    const precisionContext = context as OffscreenCanvasRenderingContext2D & {
      getContextAttributes(): { colorType?: string };
    };
    const attributes = precisionContext.getContextAttributes();
    if (attributes.colorType !== "float16")
      return { ok: false, error: "decode-failed" };
    // One unscaled copy decodes RGBA; head blending is exclusively pure TS.
    context.globalCompositeOperation = "copy";
    context.drawImage(bitmap, 0, 0);
    return convertDecodedSkin(context.getImageData(0, 0, SKIN_SIZE, SKIN_SIZE));
  } catch {
    return { ok: false, error: "decode-failed" };
  } finally {
    bitmap?.close();
  }
}
