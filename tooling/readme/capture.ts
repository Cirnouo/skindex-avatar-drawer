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

// Capture only the popup or its unavailable-page prompt.
async function shot(page: Page, region = "#app") {
  await page.evaluate(async () => {
    await document.fonts.ready;
    await Promise.all(Array.from(document.images, (img) => img.decode()));
  });
  const app = await page.locator("#app").boundingBox();
  if (app?.width !== 396 || app.y < 0 || app.y + app.height > 600)
    throw new Error("Unexpected popup layout");
  const content =
    region === "#app" ? app : await page.locator(region).boundingBox();
  if (!content) throw new Error("Missing capture region");
  const x = Math.floor(content.x);
  const y = Math.floor(content.y);
  const width = Math.ceil(content.x + content.width) - x;
  const height = Math.ceil(content.y + content.height) - y;
  if (
    x < app.x ||
    x + width > app.x + app.width ||
    y < app.y ||
    y + height > Math.ceil(app.y + app.height)
  )
    throw new Error("Capture outside popup");
  const png = await page.screenshot({
    animations: "disabled",
    clip: { x, y, width, height },
  });
  return {
    src: `data:image/png;base64,${png.toString("base64")}`,
    width,
    height,
  };
}

async function editorLink(language: ResolvedLocale, theme: Theme) {
  const h = await launch({
    target: false,
    language,
    theme,
    deviceScaleFactor: 2,
  });
  try {
    await expect(h.popup.locator("html")).toHaveAttribute("lang", language);
    const link = h.popup.locator("#target-address");
    await expect(link).toHaveAttribute("href", TARGET_URL);
    await expect(link).toHaveAccessibleName(
      translate(language, "page.addressLabel"),
    );
    await h.popup.locator("#page-heading").click();
    await expect(link).not.toBeFocused();
    return await shot(h.popup, ".prompt");
  } finally {
    await h.context.close();
  }
}

async function dropSkin(
  page: Page,
  locale: ResolvedLocale,
  name: string,
  buffer: Buffer,
) {
  const dataTransfer = await page.evaluateHandle(
    ({ name, bytes }) => {
      const transfer = new DataTransfer();
      transfer.items.add(
        new File([new Uint8Array(bytes)], name, { type: "image/png" }),
      );
      return transfer;
    },
    { name, bytes: Array.from(buffer) },
  );
  try {
    const app = page.locator("#app");
    const overlay = page.locator("#drop-overlay");
    await app.dispatchEvent("dragenter", { dataTransfer });
    await app.dispatchEvent("dragover", { dataTransfer });
    await expect(overlay).toBeVisible();
    await expect(overlay).toHaveText(translate(locale, "file.dropHere"));
    await expect(app).toHaveAttribute("data-state", "empty");
    const drop = await shot(page);
    await app.dispatchEvent("drop", { dataTransfer });
    await expect(overlay).toBeHidden();
    return drop;
  } finally {
    await dataTransfer.dispose();
  }
}

export async function capture(locale: ResolvedLocale, theme: Theme) {
  const link = await editorLink(locale, theme);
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
    const choose = {
      ...(await shot(page)),
      background: await page.evaluate(
        () => getComputedStyle(document.body).backgroundColor,
      ),
    };
    const buffer = readFileSync(
      new URL(`fixtures/${skins[theme]}`, import.meta.url),
    );
    const drop = await dropSkin(page, locale, skins[theme], buffer);
    const texture = `data:image/png;base64,${buffer.toString("base64")}`;
    const app = page.locator("#app");
    const draw = page.locator("#draw");
    await expect(app).toHaveAttribute("data-state", "ready");
    await expect(draw).toBeEnabled();
    await expect(draw).toHaveText(translate(locale, "action.draw"));
    const ready = await shot(page);
    const pixels = await verifyPreview(page, buffer);
    expect(await snapshot(h.target)).toEqual(before);
    // Exercise the actual Draw action on the isolated editor. Never invoke Save.
    await page.emulateMedia({ reducedMotion: "reduce" });
    await h.target.bringToFront();
    await draw.click();
    await expect(app).toHaveAttribute("data-state", "applied");
    await expect(draw).toHaveText(translate(locale, "applied.title"));
    const success = await shot(page);
    await expect(app).toHaveAttribute("data-state", "applied");
    const { drawn, save } = await showDrawing(
      h.target,
      pixels,
      success.src,
      translate(locale, "reminder.save"),
    );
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
      link,
      choose,
      drop,
      texture,
      ready,
      drawn,
      save,
    };
  } finally {
    await h.context.close();
  }
}
export type Capture = Awaited<ReturnType<typeof capture>>;
