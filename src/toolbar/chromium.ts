import {
  TARGET_HOSTNAME,
  TARGET_PATHNAME,
  TARGET_PROTOCOL,
} from "../shared/constants.ts";
import fox from "./fox.json";

// Match the host literally. The path expression rejects non-default ports.
// Chromium strips credentials here, so the popup still checks the full URL.
export const pageUrl = {
  hostEquals: TARGET_HOSTNAME,
  originAndPathMatches: `^${TARGET_PROTOCOL}//[^/:]+${TARGET_PATHNAME}/*$`,
};

// SetIcon needs decoded pixels in a service worker. Use the same pixel map as
// the packaged icons without loading external resources or a DOM canvas.
export function foxPixels(size: 16 | 32) {
  const pixels = new Uint8ClampedArray(size * size * 4);
  const scale = size / 16;
  for (const [symbol, hex] of Object.entries(fox.colors)) {
    const rgb = Number.parseInt(hex.slice(1), 16);
    const color = [rgb >> 16, (rgb >> 8) & 255, rgb & 255, 255];
    for (let y = 0; y < size; y++)
      for (let x = 0; x < size; x++)
        if (fox.rows[Math.floor(y / scale)]?.[Math.floor(x / scale)] === symbol)
          pixels.set(color, 4 * (y * size + x));
  }
  return pixels;
}
