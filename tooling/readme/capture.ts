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

// Capture only the popup or its unavailable-page prompt.
async function shot(page: Page, region = "#app") {
  await page.evaluate(async () => {
    await document.fonts.ready;
    await Promise.all(Array.from(document.images, (img) => img.decode()));
  });
  const app = await page.locator("#app").boundingBox();
  if (app?.width !== 396 || app.y < 0 || app.y + app.height > 600)
    throw new Error("Unexpected popup layout");
  if (region === "#app") await checkCaptureVersion(page);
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
    const ready = await shot(page);
    const pixels = await verifyPreview(page, buffer);
    expect(await snapshot(h.target)).toEqual(before);
    // Exercise the actual Draw action on the isolated editor. Never invoke Save.
    await page.emulateMedia({ reducedMotion: "reduce" });
    await page.locator("#download").click();
    const dialog = page.locator("#download-dialog");
    await expect(dialog).toBeVisible();
    await expect(page.locator("#download-size")).toHaveAttribute("step", "8");
    await expect(page.locator('[data-size="512"]')).toHaveAttribute(
      "aria-pressed",
      "true",
    );
    await page.locator("#download-size").click();
    await expect(page.locator("#download-up")).toBeVisible();
    await expect(page.locator("#download-up")).toBeEnabled();
    await expect(page.locator("#download-down")).toBeEnabled();
    await page.locator("#download-size").blur();
    await page.mouse.move(0, 0);
    const download = await shot(page);
    await page.keyboard.press("Escape");
    await expect(dialog).toBeHidden();
    expect(await snapshot(h.target)).toEqual(before);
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
      download,
      drawn,
      save,
    };
  } finally {
    await h.context.close();
  }
}
export type Capture = Awaited<ReturnType<typeof capture>>;
