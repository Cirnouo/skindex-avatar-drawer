// Firefox's 2D canvas premultiplies channels before reading them back. Copy
// the native, unconverted bitmap plane instead. No video encoding is involved.
export async function readStraightPixels(bitmap: ImageBitmap) {
  const frame = new VideoFrame(bitmap, { timestamp: 0 });
  try {
    const { format, codedWidth, codedHeight } = frame;
    if (
      codedWidth !== bitmap.width ||
      codedHeight !== bitmap.height ||
      (format !== "RGBA" &&
        format !== "BGRA" &&
        format !== "RGBX" &&
        format !== "BGRX")
    )
      throw new Error("Unsupported bitmap plane");
    const data = new Uint8ClampedArray(codedWidth * codedHeight * 4);
    const planes = await frame.copyTo(data);
    if (
      planes.length !== 1 ||
      planes[0]?.offset !== 0 ||
      planes[0].stride !== codedWidth * 4
    )
      throw new Error("Unexpected bitmap layout");
    for (let i = 0; i < data.length; i += 4) {
      if (format === "BGRA" || format === "BGRX") {
        const blue = data[i] as number;
        data[i] = data[i + 2] as number;
        data[i + 2] = blue;
      }
      if (format === "RGBX" || format === "BGRX") data[i + 3] = 255;
    }
    return data;
  } finally {
    frame.close();
  }
}
