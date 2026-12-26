import { readFileSync } from "node:fs";
import type { Page } from "@playwright/test";
import {
  AVATAR_SIZE,
  BASE_HEAD,
  OVERLAY_HEAD,
  SKIN_SIZE,
} from "../../src/shared/constants.ts";

export function guideSkin(theme: keyof typeof skins) {
  return readFileSync(
    new URL(`../../tooling/readme/fixtures/${skins[theme]}`, import.meta.url),
  );
}

export const skins = {
  light: "c56d661e26165613.png",
  dark: "9893a943f29dc874.png",
};

// Both supplied files have opaque faces and binary overlay alpha. Check the
// preview independently, then use its pixels to verify the editor.
export async function verifyPreview(page: Page, input: Buffer) {
  return page.evaluate(
    async ({ size, face, hat, skin, bytes }) => {
      const file = new Blob([new Uint8Array(bytes)], { type: "image/png" });
      const preview =
        document.querySelector<HTMLCanvasElement>("#avatar-preview");
      if (!preview) throw new Error("Missing selected file or preview");
      const bitmap = await createImageBitmap(file);
      if (bitmap.width !== skin || bitmap.height !== skin)
        throw new Error("Bad skin dimensions");
      const tile = document.createElement("canvas");
      tile.width = tile.height = size;
      const ctx = tile.getContext("2d");
      if (!ctx) throw new Error("Missing 2D context");
      const read = ({ x, y }: { x: number; y: number }) => {
        ctx.clearRect(0, 0, size, size);
        ctx.drawImage(bitmap, x, y, size, size, 0, 0, size, size);
        return ctx.getImageData(0, 0, size, size).data;
      };
      const base = read(face),
        overlay = read(hat);
      bitmap.close();
      const pixels = preview
        .getContext("2d")
        ?.getImageData(0, 0, size, size).data;
      if (!pixels) throw new Error("Missing preview pixels");
      let changed = 0;
      for (let i = 0; i < pixels.length; i += 4) {
        const alpha = overlay[i + 3];
        if (base[i + 3] !== 255 || (alpha !== 0 && alpha !== 255))
          throw new Error("Unexpected sample alpha");
        const expected = alpha ? overlay : base;
        for (let j = i; j < i + 4; j++)
          if (pixels[j] !== expected[j])
            throw new Error("Preview pixel mismatch");
        if (pixels.slice(i, i + 4).some((c, k) => c !== base[i + k])) changed++;
      }
      if (!changed) throw new Error("Overlay has no visible detail");
      return Array.from(pixels);
    },
    {
      size: AVATAR_SIZE,
      face: BASE_HEAD,
      hat: OVERLAY_HEAD,
      skin: SKIN_SIZE,
      bytes: Array.from(input),
    },
  );
}
