import { expect, type Page } from "@playwright/test";
import { launch, snapshot } from "../../e2e/fixtures/extension.ts";
import { guideSkin, verifyPreview } from "../../e2e/fixtures/sample.ts";
import { translate } from "../../src/i18n/catalogs.ts";
import { APP_VERSION, TARGET_URL } from "../../src/shared/constants.ts";
import type { ResolvedLocale } from "../../src/shared/types.ts";
import type { Theme } from "./assets.ts";
import { prepareEditor, showDrawing } from "./editor.ts";

export async function checkCaptureVersion(page: Page) {
  const label = page.locator("#app header .version");
  await expect(label).toHaveText(`v${APP_VERSION}`);
  await expect(label).toBeVisible();
  // A transparent or out-of-frame element can still have a layout box.
  const visible = await label.evaluate((node) => {
    const app = node.closest("#app")?.getBoundingClientRect();
    const box = node.getBoundingClientRect();
    return (
      node.checkVisibility({ opacityProperty: true }) &&
      app &&
      box.left >= app.left &&
      box.top >= app.top &&
      box.right <= app.right &&
      box.bottom <= app.bottom
    );
  });
  if (!visible) throw new Error("Popup version outside the visible capture");
}

async function shot(page: Page) {
  await page.evaluate(async () => {
    await document.fonts.ready;
    await Promise.all(Array.from(document.images, (img) => img.decode()));
  });
  const app = await page.locator("#app").boundingBox();
  if (app?.width !== 396 || app.x !== 0 || app.y !== 0 || app.height > 600)
    throw new Error("Unexpected popup layout");
  await checkCaptureVersion(page);
  const { width } = app;
  const height = Math.ceil(app.height);
  const png = await page.screenshot({
    animations: "disabled",
    clip: { ...app, height },
  });
  return {
    src: `data:image/png;base64,${png.toString("base64")}`,
    width,
    height,
  };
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
    // The language menu can leave the pointer over the next preview.
    await page.mouse.move(0, 0);
    const choose = await shot(page);
    const buffer = guideSkin(theme);
    const drop = await dropSkin(
      page,
      locale,
      theme === "dark" ? "Luna.png" : "Snow.png",
      buffer,
    );
    const texture = `data:image/png;base64,${buffer.toString("base64")}`;
    const app = page.locator("#app");
    const draw = page.locator("#draw");
    await expect(app).toHaveAttribute("data-state", "ready");
    await expect(draw).toBeEnabled();
    await expect(draw).toHaveText(translate(locale, "action.draw"));
    await page.locator("#replace").blur();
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
