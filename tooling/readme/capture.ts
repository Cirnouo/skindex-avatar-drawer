import { readFileSync } from "node:fs";
import { expect, type Page } from "@playwright/test";
import { launch, snapshot } from "../../e2e/fixtures/extension.ts";
import { translate } from "../../src/i18n/catalogs.ts";
import {
  AVATAR_SIZE,
  BASE_HEAD,
  OVERLAY_HEAD,
  SKIN_SIZE,
  TARGET_URL,
} from "../../src/shared/constants.ts";
import type { ResolvedLocale } from "../../src/shared/types.ts";
import type { Theme } from "./assets.ts";
import { prepareEditor, showDrawing } from "./editor.ts";

const skins = { light: "c56d661e26165613.png", dark: "9893a943f29dc874.png" };

// Both supplied files have opaque faces and binary overlay alpha. Check the
// preview independently, then use its pixels to verify the editor.
async function verifyPreview(page: Page, input: Buffer) {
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

// Capture the complete extension popup, never the surrounding browser.
async function shot(page: Page) {
  await page.evaluate(async () => {
    await document.fonts.ready;
    await Promise.all(Array.from(document.images, (img) => img.decode()));
  });
  const app = await page.locator("#app").boundingBox();
  if (app?.width !== 396 || app.y < 0 || app.y + app.height > 600)
    throw new Error("Unexpected popup layout");
  const y = Math.floor(app.y);
  const height = Math.ceil(app.y + app.height) - y;
  const png = await page.screenshot({
    animations: "disabled",
    clip: { x: app.x, y, width: app.width, height },
  });
  return {
    src: `data:image/png;base64,${png.toString("base64")}`,
    width: app.width,
    height,
  };
}

export async function capture(locale: ResolvedLocale, theme: Theme) {
  const h = await launch({ language: locale, theme, deviceScaleFactor: 2 });
  const page = h.popup;
  try {
    const open = await prepareEditor(h.target);
    const before = await snapshot(h.target);
    await expect(page.locator("html")).toHaveAttribute("lang", locale);
    await expect(page.locator("html")).toHaveAttribute("data-theme", theme);
    await expect(page.locator("#choose")).toHaveText(
      translate(locale, "file.choose"),
    );
    const choose = await shot(page);
    const buffer = readFileSync(
      new URL(`fixtures/${skins[theme]}`, import.meta.url),
    );
    await page
      .locator("#skin-file")
      .setInputFiles({ name: skins[theme], mimeType: "image/png", buffer });
    const app = page.locator("#app");
    const draw = page.locator("#draw");
    await expect(app).toHaveAttribute("data-state", "ready");
    await expect(draw).toBeEnabled();
    await expect(draw).toHaveText(translate(locale, "action.draw"));
    const ready = await shot(page);
    const pixels = await verifyPreview(page, buffer);
    expect(await snapshot(h.target)).toEqual(before);
    // Exercise the actual Draw action on the isolated editor. Never invoke Save.
    await h.target.bringToFront();
    await draw.click();
    await expect(app).toHaveAttribute("data-state", "applied");
    await expect(draw).toHaveText(translate(locale, "applied.title"));
    const success = await shot(page);
    await expect(app).toHaveAttribute("data-state", "applied");
    const { drawn, save } = await showDrawing(h.target, pixels, success.src);
    const after = await snapshot(h.target);
    expect(after.counters).toEqual({ push: 1, save: 0, writes: 1 });
    expect(after.history).toEqual([before.canvas, after.canvas]);
    expect(after.grid).toBe(before.grid);
    expect(h.posts).toEqual([]);
    expect(h.network).toEqual([`GET ${TARGET_URL}`]);
    if (!after.canvas || after.canvas === before.canvas)
      throw new Error("Missing editor result");
    return {
      locale,
      theme,
      open,
      choose,
      ready,
      drawn,
      save,
    };
  } finally {
    await h.context.close();
  }
}
export type Capture = Awaited<ReturnType<typeof capture>>;
