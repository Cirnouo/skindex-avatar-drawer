import { readFileSync } from "node:fs";
import { inflateSync } from "node:zlib";
import { expect, test } from "@playwright/test";
import { translate } from "../src/i18n/catalogs.ts";
import { APP_VERSION, TARGET_URL } from "../src/shared/constants.ts";
import { checkCaptureVersion } from "../tooling/readme/capture.ts";
import { prepareEditor } from "../tooling/readme/editor.ts";
import { launch, selectLanguage, snapshot } from "./fixtures/extension.ts";
import { png } from "./fixtures/png.ts";
import { guideSkin, verifyPreview } from "./fixtures/sample.ts";

const skin = { name: "local-skin.png", mimeType: "image/png", buffer: png() };

test("downloads only a confirmed PNG without moving the header or touching the editor", async () => {
  const h = await launch({ language: "zh-CN", theme: "dark" });
  const page = h.popup;
  try {
    const before = await snapshot(h.target);
    await page.setViewportSize({ width: 396, height: 424 });
    await page.locator("#skin-file").setInputFiles({
      ...skin,
      name: "Luna.blue.PNG",
      buffer: png({ portrait: true }),
    });
    const dialog = page.locator("#download-dialog");
    const input = page.locator("#download-size");
    const confirm = page.locator("#download-confirm");
    const bounds = async (selector: string) =>
      page.locator(selector).evaluate((el) => {
        const { x, y, width, height } = el.getBoundingClientRect();
        return { cx: x + width / 2, cy: y + height / 2 };
      });
    await expect(page.locator("#download")).toBeVisible();
    const downloadTool = await bounds("#download");
    const swapTool = await bounds(".swap");
    expect(downloadTool.cx).toBeCloseTo(swapTool.cx);
    expect(swapTool.cy - downloadTool.cy).toBeGreaterThanOrEqual(40);
    const downloads: string[] = [];
    page.on("download", (file) => downloads.push(file.suggestedFilename()));
    await page.locator("#download").click();
    await expect(dialog).toBeVisible();
    await expect
      .poll(() => bounds("#download-dialog"))
      .toEqual({ cx: 198, cy: 212 });
    await expect(page.locator("#download-thumbnail")).toBeVisible();
    await expect(page.locator("#download-name")).toHaveText(
      "Luna.blue_avatar.png",
    );
    const header = () =>
      page.locator("#theme, #language").evaluateAll((controls) =>
        controls.map((control) => ({
          box: control.getBoundingClientRect().toJSON(),
          animations: control.getAnimations({ subtree: true }).length,
        })),
      );
    const first = await header();
    for (const n of [8, 128, 256, 512, 1024]) {
      await page.locator(`[data-size="${n}"]`).click();
      await expect(input).toHaveValue(String(n));
      expect(await header()).toEqual(first);
    }
    const field = page.locator("#download-field");
    const label = page.locator("#download-custom");
    const middle = await bounds("#download-custom");
    await input.click();
    await expect(field).toHaveClass(/editing/);
    await expect
      .poll(async () => (await bounds("#download-custom")).cy)
      .toBeLessThan(middle.cy - 12);
    await expect
      .poll(async () => (await bounds("#download-custom")).cx)
      .toBeLessThan(middle.cx - 4);
    await expect(label).toHaveText("自定义");
    await expect(field.locator("button")).toHaveCount(0);
    await expect(input).toHaveAttribute("inputmode", "numeric");
    await expect(input).toHaveCSS("opacity", "1");
    await page.keyboard.type("768");
    await expect(input).toHaveValue("768");
    await input.blur();
    await expect(field).toHaveClass(/editing/);
    await expect(input).toHaveCSS("opacity", "1");
    await page.locator('[data-size="256"]').click();
    await expect(field).not.toHaveClass(/editing/);
    await expect.poll(() => bounds("#download-custom")).toEqual(middle);
    await input.fill("513");
    await expect(confirm).toBeDisabled();
    await input.press("ArrowDown");
    await expect(input).toHaveValue("513");
    await input.fill("51200");
    await expect(confirm).toBeDisabled();
    await input.fill("2048");
    await expect(confirm).toBeEnabled();
    await expect(input).toHaveValue("2048");
    expect(await header()).toEqual(first);
    await page.keyboard.press("Escape");
    await expect(dialog).toBeHidden();
    await expect(page.locator("#download")).toBeFocused();
    expect(downloads).toEqual([]);
    await page.evaluate(() => {
      Object.defineProperty(window, "showSaveFilePicker", {
        configurable: true,
        value: undefined,
      });
    });
    await page.locator("#download").click();
    await input.fill("768");
    const started = page.waitForEvent("download");
    await confirm.click();
    const file = await started;
    expect(downloads).toEqual(["Luna.blue_avatar.png"]);
    const data = readFileSync(await file.path());
    expect([data.readUInt32BE(16), data.readUInt32BE(20)]).toEqual([768, 768]);
    const rows = inflateSync(data.subarray(41, 41 + data.readUInt32BE(33)));
    const offset = (768 * 4 + 1) * 192 + 288 * 4 + 1;
    expect([...rows.subarray(offset, offset + 4)]).toEqual([242, 137, 62, 255]);
    expect([...rows.subarray(1, 5)]).toEqual([0, 0, 0, 0]);
    await expect(dialog).toBeHidden();
    expect(await snapshot(h.target)).toEqual(before);
    expect(h.posts).toEqual([]);
    expect(h.network).toEqual([`GET ${TARGET_URL}`]);
  } finally {
    await h.context.close();
  }
});
test("download picker cancellation and write failure leave a retryable dialog", async () => {
  const h = await launch();
  const page = h.popup;
  try {
    await page.locator("#skin-file").setInputFiles(skin);
    await page.locator("#download").click();
    const dialog = page.locator("#download-dialog");
    const confirm = page.locator("#download-confirm");
    await page.evaluate(() => {
      let attempts = 0;
      Object.defineProperty(window, "showSaveFilePicker", {
        configurable: true,
        value: async ({ suggestedName }: { suggestedName: string }) => {
          if (suggestedName !== "local-skin_avatar.png")
            throw new Error("wrong filename");
          if (++attempts === 1) throw new DOMException("cancel", "AbortError");
          return {
            createWritable: async () =>
              new WritableStream({
                write() {
                  if (attempts === 2)
                    throw new DOMException("private write error", "AbortError");
                },
                close() {
                  document.body.dataset.saved = "yes";
                },
              }),
          };
        },
      });
    });
    await confirm.click();
    await expect(confirm).toBeEnabled();
    await expect(dialog).toBeVisible();
    await expect(page.locator("#download-error")).toBeHidden();
    await confirm.click();
    await expect(page.locator("#download-error")).toBeVisible();
    await expect(page.locator("#download-error")).toHaveText(
      translate("en", "download.failed"),
    );
    await confirm.click();
    await expect(dialog).toBeHidden();
    await expect(page.locator("body")).toHaveAttribute("data-saved", "yes");
    expect(h.posts).toEqual([]);
  } finally {
    await h.context.close();
  }
});

test("toolbar installs a single icon rule and keeps the popup clickable", async () => {
  const h = await launch({ target: false });
  try {
    const rules = () =>
      h.popup.evaluate(async () => {
        const api = (
          globalThis as typeof globalThis & {
            chrome: typeof import("wxt/browser").browser;
          }
        ).chrome;
        const installed = await new Promise<string[]>((resolve) =>
          api.declarativeContent.onPageChanged.getRules((entries) =>
            resolve(entries.map((rule) => rule.id ?? "")),
          ),
        );
        return { installed, enabled: await api.action.isEnabled() };
      });
    await expect
      .poll(rules)
      .toEqual({ installed: ["avatar-maker"], enabled: true });
    await expect(h.popup.getByRole("link")).toBeVisible();
  } finally {
    await h.context.close();
  }
});

test("keyboard language picker stays above the unavailable overlay", async () => {
  const h = await launch({ target: false, language: "en" });
  try {
    const picker = h.popup.getByRole("combobox");
    await picker.focus();
    await picker.press("Enter");
    await expect(h.popup.getByRole("listbox")).toBeVisible();
    await picker.press("End");
    await picker.press("Escape");
    await expect(picker).toBeFocused();
    await expect(h.popup.locator("html")).toHaveAttribute("lang", "en");
    await picker.click();
    await picker.press("Home");
    await picker.press("ArrowDown");
    await picker.press("Enter");
    await expect(h.popup.locator("html")).toHaveAttribute("lang", "zh-CN");
    await expect(picker).toBeFocused();
  } finally {
    await h.context.close();
  }
});

test("store artwork rejects a transparent or clipped popup version", async () => {
  const h = await launch();
  try {
    await checkCaptureVersion(h.popup);
    const label = h.popup.locator("header .version");
    for (const style of ["opacity:0", "transform:translateX(500px)"]) {
      await label.evaluate(
        (node, value) => node.setAttribute("style", value),
        style,
      );
      await expect(checkCaptureVersion(h.popup)).rejects.toThrow(/version/i);
    }
  } finally {
    await h.context.close();
  }
});

for (const [language, theme] of [
  ["en", "light"],
  ["zh-CN", "dark"],
] as const) {
  test(`guide preview keeps the pixel pattern and leaves the page untouched (${language}, ${theme})`, async () => {
    const h = await launch({ language, theme });
    try {
      const before = await snapshot(h.target);
      await h.popup.locator("#skin-file").setInputFiles({
        ...skin,
        name: "fox.png",
        buffer: png({ portrait: true }),
      });
      await expect(h.popup.locator("#app")).toHaveAttribute(
        "data-state",
        "ready",
      );
      await expect(h.popup.locator("html")).toHaveAttribute("lang", language);
      await expect(h.popup.locator("html")).toHaveAttribute(
        "data-theme",
        theme,
      );
      const pixels = await h.popup
        .locator("canvas")
        .evaluate((canvas: HTMLCanvasElement) => {
          const ctx = canvas.getContext("2d");
          if (!ctx) throw new Error("Missing preview");
          return (
            [
              [0, 0],
              [3, 2],
              [2, 4],
              [3, 6],
            ] as const
          ).map(([x, y]) => Array.from(ctx.getImageData(x, y, 1, 1).data));
        });
      expect(pixels).toEqual([
        [0, 0, 0, 0],
        [242, 137, 62, 255],
        [36, 45, 55, 255],
        [255, 238, 201, 255],
      ]);
      // Retain the transparent synthetic face as an independent regression case.
      const sample = guideSkin(theme);
      await h.popup.locator("#skin-file").setInputFiles({
        ...skin,
        name: theme === "dark" ? "Luna.png" : "Snow.png",
        buffer: sample,
      });
      await expect(h.popup.locator("#app")).toHaveAttribute(
        "data-state",
        "ready",
      );
      await verifyPreview(h.popup, sample);
      await expect(h.popup.locator("#draw")).toBeEnabled();
      await h.popup.locator("#app").screenshot({
        path: test.info().outputPath(`guide-${language}-${theme}.png`),
      });
      await h.popup.locator("#download").click();
      await expect(h.popup.locator("#download-dialog")).toBeVisible();
      await h.popup.mouse.move(0, 0);
      await h.popup.locator("#app").screenshot({
        animations: "disabled",
        path: test.info().outputPath(`download-${language}-${theme}.png`),
      });
      await h.popup.locator("#download-size").click();
      await h.popup.locator("#download-size").fill("768");
      await h.popup.locator("#download-size").blur();
      await h.popup.mouse.move(0, 0);
      await h.popup.locator("#app").screenshot({
        animations: "disabled",
        path: test.info().outputPath(`custom-${language}-${theme}.png`),
      });
      expect(await snapshot(h.target)).toEqual(before);
      expect(h.posts).toEqual([]);
      expect(h.network).toEqual([`GET ${TARGET_URL}`]);
    } finally {
      await h.context.close();
    }
  });

  test(`extension preview → explicit Draw → manual native Save (${language}, ${theme})`, async () => {
    const testInfo = test.info();
    const h = await launch({ language, theme });
    try {
      const before = await snapshot(h.target);
      const url = h.target.url();
      await h.popup.locator("#skin-file").setInputFiles(skin);
      await expect(h.popup.locator("#app")).toHaveAttribute(
        "data-state",
        "ready",
      );
      await expect(h.popup.locator("html")).toHaveAttribute("lang", language);
      await expect(h.popup.locator("html")).toHaveAttribute(
        "data-theme",
        theme,
      );
      expect(await snapshot(h.target)).toEqual(before);
      expect(h.posts).toHaveLength(0);
      expect(
        await h.popup
          .locator("canvas")
          .evaluate((canvas: HTMLCanvasElement) => ({
            width: canvas.width,
            height: canvas.height,
            pixel: Array.from(
              canvas.getContext("2d")?.getImageData(0, 0, 1, 1).data ?? [],
            ),
            smoothing: getComputedStyle(canvas).imageRendering,
          })),
      ).toEqual({
        width: 8,
        height: 8,
        pixel: [170, 0, 85, 192],
        smoothing: "pixelated",
      });
      await expect(h.popup.locator("#draw")).toBeInViewport();
      await h.popup.locator("#app").screenshot({
        path: testInfo.outputPath(`preview-${language}-${theme}.png`),
      });
      await h.target.bringToFront();
      await h.popup.locator("#draw").click();
      await expect(h.popup.locator("#app")).toHaveAttribute(
        "data-state",
        "applied",
      );
      const after = await snapshot(h.target);
      expect(after.canvas).not.toBe(before.canvas);
      expect(after.grid).toBe(before.grid);
      expect(after.history).toEqual([before.canvas, after.canvas]);
      expect(after.pixel).toEqual([170, 0, 85, 192]);
      expect(after.shared).toBe(true);
      expect([after.canvasStep, after.presetsStep]).toEqual([1, 1]);
      expect(after.counters).toEqual({ push: 1, save: 0, writes: 1 });
      expect(h.posts).toEqual([]);
      expect(h.target.url()).toBe(url);
      expect(h.network).toEqual([`GET ${TARGET_URL}`]);
      await expect(h.popup.locator("#draw")).toBeFocused();
      await expect(h.popup.locator("#status")).toContainText("Save");
      const saveCanvas = await h.target
        .locator("#avatarCanvas")
        .evaluate((canvas: HTMLCanvasElement) =>
          canvas.toDataURL("image/png", 1),
        );
      expect(after.history[after.canvasStep]).toBe(saveCanvas);
      // This is the user pressing the fixture's native Save; the extension never does it.
      await h.target.locator("#native-save").click();
      await expect.poll(() => h.posts.length).toBe(1);
      expect(JSON.parse(h.posts[0] ?? "{}")).toEqual({ avatar: saveCanvas });
      expect((await snapshot(h.target)).counters.save).toBe(1);
    } finally {
      await h.context.close();
    }
  });
}

// Observe a native animation on Draw itself, not a descendant's spinning icon.
function recordFeedback(button: HTMLElement | SVGElement) {
  button.addEventListener("animationstart", (event) => {
    if (event.target === button)
      button.dataset.played = button.dataset.feedback;
  });
}

test("confetti fans above the center and both sides without covering Draw", async () => {
  const h = await launch({ language: "ru" });
  try {
    await h.popup.setViewportSize({ width: 320, height: 532 });
    await h.popup.locator("#skin-file").setInputFiles(skin);
    const draw = h.popup.locator("#draw");
    await expect(draw).toBeVisible();
    await draw.evaluate(recordFeedback);
    await h.popup.clock.install({ time: new Date("2026-01-01T00:00:00Z") });
    await h.popup.clock.pauseAt(new Date("2026-01-01T00:01:00Z"));
    await h.target.bringToFront();
    await draw.click();
    await expect(h.popup.locator("#app")).toHaveAttribute(
      "data-state",
      "applied",
    );
    await expect(draw).toHaveAttribute("data-played", "success");
    const burst = draw.locator("canvas.confetti");
    await expect(burst).toHaveAttribute("aria-hidden", "true");
    await expect(burst).toHaveCSS("pointer-events", "none");
    await expect(burst).toHaveCSS("width", "320px");
    await expect(burst).toHaveCSS("height", "280px");
    await expect(draw).toBeFocused();
    await expect(draw).toHaveAccessibleName("Готово");
    await expect(h.popup.locator("#status")).toContainText("Save");
    // Sample the actual popup raster in CSS coordinates, independent of frame rate.
    const sample = () =>
      burst.evaluate((canvas: HTMLCanvasElement) => {
        const ctx = canvas.getContext("2d");
        const button = canvas.closest("button")?.getBoundingClientRect();
        if (!ctx || !button) throw new Error("Missing Draw or confetti");
        const box = canvas.getBoundingClientRect();
        const pixels = (x: number, width: number, height: number) => {
          const { data } = ctx.getImageData(x * 2, 0, width * 2, height * 2);
          let count = 0;
          for (let i = 3; i < data.length; i += 4)
            if ((data[i] ?? 0) > 64) count++;
          return count;
        };
        return {
          size: [canvas.width, canvas.height],
          above: box.bottom <= button.top + 1,
          offset: box.left + box.width / 2 - (button.left + button.width / 2),
          left: pixels(0, 65, 160),
          peak: pixels(136, 48, 80),
          right: pixels(255, 65, 160),
        };
      });
    await h.popup.clock.runFor(400);
    const spread = await sample();
    expect(spread.size).toEqual([640, 560]);
    expect(spread.above).toBe(true);
    expect(spread.offset).toBeCloseTo(0, 0);
    expect(spread.left).toBeGreaterThan(40);
    expect(spread.peak).toBeGreaterThan(40);
    expect(spread.right).toBeGreaterThan(40);
    await h.popup
      .locator("#app")
      .screenshot({ path: test.info().outputPath("confetti.png") });
    await h.popup.clock.runFor(900);
    expect((await sample()).peak).toBeLessThan(spread.peak);
    await h.popup.clock.runFor(700);
    await expect(burst).toHaveCount(0);
    await expect(draw).toBeEnabled();
    await h.popup.emulateMedia({ reducedMotion: "reduce" });
    await draw.evaluate((button) => delete button.dataset.played);
    await h.target.bringToFront();
    await draw.click();
    await expect(h.popup.locator("#app")).toHaveAttribute(
      "data-state",
      "applied",
    );
    await expect(burst).toHaveCount(0);
    await expect(draw).not.toHaveAttribute("data-played");
    await expect(draw).toBeFocused();
    await expect(draw).toHaveAccessibleName("Готово");
    expect(h.posts).toEqual([]);
    expect(h.network).toEqual([`GET ${TARGET_URL}`]);
    expect((await snapshot(h.target)).counters).toEqual({
      push: 2,
      save: 0,
      writes: 2,
    });
  } finally {
    await h.context.close();
  }
});

for (const theme of ["light", "dark"] as const) {
  test(`release artwork keeps the Russian Save arrow clear of the canvas (${theme})`, async () => {
    const h = await launch({ language: "ru", theme, deviceScaleFactor: 2 });
    try {
      const page = h.target;
      await prepareEditor(page);
      const before = await snapshot(page);
      await h.popup.locator("#skin-file").setInputFiles(skin);
      await page.bringToFront();
      await h.popup.locator("#draw").click();
      const hint = page.locator("[data-skindex-save-reminder]");
      const button = page.locator("#native-save");
      await button.hover();
      const canvas = await page.locator("#avatarCanvas").boundingBox();
      const save = await button.boundingBox();
      if (!canvas || !save) throw new Error("Missing artwork controls");
      for (const width of ["natural", "maximum"]) {
        if (width === "maximum") {
          // Exercise the extension's own max-width even on narrower system fonts.
          await page.addStyleTag({
            content: "[data-skindex-save-reminder] { width: 100vw !important }",
          });
          await page.evaluate(() => window.dispatchEvent(new Event("resize")));
        }
        await expect(hint, width).toHaveText(translate("ru", "reminder.save"));
        await expect(hint).toBeVisible();
        const box = await hint.boundingBox();
        const tip = await hint.locator("[data-arrow]").boundingBox();
        if (!box || !tip) throw new Error("Missing artwork Save arrow");
        expect(box.x).toBeGreaterThanOrEqual(canvas.x + canvas.width);
        expect(tip.x + tip.width / 2).toBeCloseTo(save.x + save.width / 2, 0);
        expect(tip.y + tip.height).toBeLessThan(save.y);
      }
      const after = await snapshot(page);
      expect(after.counters).toEqual({ push: 1, save: 0, writes: 1 });
      expect(after.history).toEqual([before.canvas, after.canvas]);
      expect(after.grid).toBe(before.grid);
      expect(h.posts).toEqual([]);
      expect(h.network).toEqual([`GET ${TARGET_URL}`]);
    } finally {
      await h.context.close();
    }
  });

  test(`manual Save reminder uses the webpage background with a ${theme} popup`, async () => {
    const h = await launch({ language: "zh-CN", theme });
    try {
      const page = h.target;
      await page.setViewportSize({ width: 640, height: 420 });
      await page.clock.install({ time: new Date("2026-01-01T00:00:00Z") });
      await page.clock.pauseAt(new Date("2026-01-01T00:01:00Z"));
      await page.addStyleTag({
        content: `
        body { min-height: 1000px; background: #f3f4f5 }
        #native-save { position:absolute; left:490px; top:286px; width:86px; height:36px; }
      `,
      });
      await page.evaluate(() => {
        const button = document.querySelector("button");
        if (!button) throw new Error("Missing fixture Save");
        button.insertAdjacentHTML("afterend", "<button hidden>Save</button>");
        document.querySelector("h1")?.setAttribute("tabindex", "0");
      });
      const focus = page.locator("h1");
      await focus.focus();
      const before = await snapshot(page);
      const save = page.locator("#native-save");
      const markup = await save.evaluate((node) => node.outerHTML);
      const hint = page.locator("[data-skindex-save-reminder]");
      await h.popup.locator("#skin-file").setInputFiles(skin);
      await expect(hint).toHaveCount(0);
      await page.bringToFront();
      await h.popup.locator("#draw").click();
      await expect(hint).toHaveText("点击 Save 保存头像");
      await expect(hint).toHaveCSS("pointer-events", "none");
      await expect(hint).toHaveCSS("background-color", "rgb(36, 35, 41)");
      await expect(focus).toBeFocused();
      await save.click({ trial: true });
      expect(await save.evaluate((node) => node.outerHTML)).toBe(markup);
      const first = await hint.boundingBox();
      if (!first) throw new Error("Missing Save reminder");
      expect(first.y + first.height).toBeLessThan(286);
      await page.evaluate(() => {
        document.body.style.background = "#17191d";
        window.scrollBy(0, 80);
      });
      await expect(hint).toHaveCSS("background-color", "rgb(255, 222, 190)");
      expect((await hint.boundingBox())?.y).toBeCloseTo(first.y - 80, 0);
      await h.popup.close();
      await page.clock.fastForward(5900);
      await expect(hint).toBeVisible();
      await page.clock.fastForward(100);
      await expect(hint).toHaveCount(0);
      const after = await snapshot(page);
      expect(after.history).toEqual([before.canvas, after.canvas]);
      expect(after.counters).toEqual({ push: 1, save: 0, writes: 1 });
      expect(h.posts).toEqual([]);
      expect(h.network).toEqual([`GET ${TARGET_URL}`]);
    } finally {
      await h.context.close();
    }
  });
}

test("manual Save reminder ignores hidden text in button labels", async () => {
  const h = await launch({ language: "en", theme: "light" });
  try {
    const page = h.target;
    await page.setViewportSize({ width: 960, height: 600 });
    const save = page.locator("#native-save");
    await save.evaluate((button) => {
      button.style.cssText =
        "position:fixed;right:100px;top:200px;width:120px;height:40px";
      button.setAttribute("aria-label", "Save");
      button.innerHTML = "Sa<span hidden>ve</span>";
    });
    const hint = page.locator("[data-skindex-save-reminder]");
    const arrow = hint.locator("[data-arrow]");
    await h.popup.locator("#skin-file").setInputFiles(skin);
    await page.bringToFront();
    await h.popup.locator("#draw").click();
    await expect(hint).toHaveText("Drawn. Save your avatar on the webpage.");
    await expect(arrow).toHaveCount(0);

    await save.evaluate((button) => {
      button.removeAttribute("aria-label");
      button.innerHTML = "Save<span hidden> draft</span>";
      window.dispatchEvent(new Event("resize"));
    });
    await expect(hint).toHaveText("Click Save to save your avatar.");
    await expect(arrow).toBeVisible();

    await save.evaluate((button) => {
      const cover = document.createElement("div");
      cover.style.cssText = button.style.cssText;
      document.body.append(cover);
      window.dispatchEvent(new Event("resize"));
    });
    await expect(hint).toHaveText("Drawn. Save your avatar on the webpage.");
    await expect(arrow).toHaveCount(0);
    await expect(save).not.toBeFocused();
    expect((await snapshot(page)).counters.save).toBe(0);
    expect(h.posts).toEqual([]);
    expect(h.network).toEqual([`GET ${TARGET_URL}`]);
  } finally {
    await h.context.close();
  }
});

test("manual Save reminder points to the editor's Save link beside Cancel", async () => {
  const h = await launch({ language: "en", theme: "light" });
  try {
    const page = h.target;
    await page.setViewportSize({ width: 1280, height: 800 });
    await page.addStyleTag({
      content: `
        body { background: #242729; color: white }
        avatar-presets { position: absolute; right: 100px; bottom: 80px }
        avatar-presets a { background: #ed5017; color: white; padding: 6px 12px }
      `,
    });
    await page.locator("avatar-presets").evaluate((presets) => {
      // Both links on the editor share the same id. Neither may be activated.
      presets.innerHTML =
        '<a id="regBtn" href="#cancel">Cancel</a> <a id="regBtn" href="#save"><span>Save</span></a>';
      presets.addEventListener("click", () =>
        presets.setAttribute("clicked", ""),
      );
      const unrelated = document.createElement("a");
      unrelated.href = "#other";
      unrelated.textContent = "Save";
      document.body.append(unrelated);
    });
    const save = page.locator('avatar-presets a[href="#save"]');
    const markup = await save.evaluate((link) => link.outerHTML);
    const hint = page.locator("[data-skindex-save-reminder]");
    await h.popup.locator("#skin-file").setInputFiles(skin);
    await page.bringToFront();
    await h.popup.locator("#draw").click();
    await expect(hint).toHaveText("Click Save to save your avatar.");
    await expect(hint.locator("[data-arrow]")).toBeVisible();
    await expect(hint).toHaveCSS("background-color", "rgb(255, 222, 190)");
    const button = await save.boundingBox();
    const tip = await hint.locator("[data-arrow]").boundingBox();
    if (!button || !tip) throw new Error("Missing Save link or arrow");
    expect(tip.x + tip.width / 2).toBeCloseTo(button.x + button.width / 2, 0);
    expect(tip.y + tip.height).toBeLessThan(button.y);
    expect(await save.evaluate((link) => link.outerHTML)).toBe(markup);
    await expect(save).not.toBeFocused();
    await page.screenshot({ path: test.info().outputPath("save-link.png") });
    await save.evaluate((node) => {
      node.setAttribute("aria-disabled", "true");
      window.dispatchEvent(new Event("resize"));
    });
    await expect(hint.locator("[data-arrow]")).toHaveCount(0);
    await expect(hint).toHaveText("Drawn. Save your avatar on the webpage.");
    await expect(hint).toBeVisible();
    await expect(page.locator("avatar-presets")).not.toHaveAttribute("clicked");
    expect(page.url()).toBe(TARGET_URL);
    expect((await snapshot(page)).counters.save).toBe(0);
    expect(h.posts).toEqual([]);
  } finally {
    await h.context.close();
  }
});

test("manual Save reminder falls back to the canvas and never stacks on retry", async () => {
  const h = await launch({ language: "zh-CN", theme: "dark" });
  try {
    const page = h.target;
    await page.setViewportSize({ width: 640, height: 440 });
    await page.addStyleTag({
      content: `
      body { background:#191a1f }
      button { position:absolute; right: 14px; top: 120px; }
      #extra {top:200px}
    `,
    });
    await page.evaluate(() => {
      document
        .querySelector("button")
        ?.insertAdjacentHTML("afterend", '<button id="extra">Save</button>');
    });
    await h.popup.locator("#skin-file").setInputFiles(skin);
    await page.bringToFront();
    const hint = page.locator("[data-skindex-save-reminder]");
    const draw = h.popup.locator("#draw");
    await draw.click();
    await expect(hint).toHaveText("已绘制，请在网页上手动保存");
    await expect(hint).toHaveCSS("background-color", "rgb(255, 222, 190)");
    await expect(hint.locator("[data-arrow]")).toHaveCount(0);
    const canvas = await page.locator("#avatarCanvas").boundingBox();
    if (!canvas) throw new Error("Missing avatar canvas");
    expect((await hint.boundingBox())?.y).toBeGreaterThan(
      canvas.y + canvas.height,
    );
    await page.locator("#extra").evaluate((node) => node.remove());
    await page.locator("#native-save").evaluate((node) => {
      node.style.cssText = "top:0;height:100vh;width:220px";
      window.dispatchEvent(new Event("resize"));
    });
    await expect(hint).toHaveText("已绘制，请在网页上手动保存");
    await page.locator("#native-save").evaluate((node) => node.remove());
    await page.bringToFront();
    await draw.click();
    await expect(h.popup.locator("#app")).toHaveAttribute(
      "data-state",
      "applied",
    );
    await expect(hint).toHaveCount(1);
    await expect(hint).toHaveText("已绘制，请在网页上手动保存");
    expect((await snapshot(page)).counters).toEqual({
      push: 2,
      save: 0,
      writes: 2,
    });
    expect(h.posts).toEqual([]);
  } finally {
    await h.context.close();
  }
});

test("fixture native Save reads the current canvas independently of the history entry", async () => {
  const h = await launch();
  try {
    await h.popup.locator("#skin-file").setInputFiles(skin);
    await expect(h.popup.locator("#app")).toHaveAttribute(
      "data-state",
      "ready",
    );
    await h.target.bringToFront();
    await h.popup.locator("#draw").click();
    await expect(h.popup.locator("#app")).toHaveAttribute(
      "data-state",
      "applied",
    );
    const drawn = await snapshot(h.target);
    // Deliberately change only the local fixture canvas. History remains a
    // different, valid PNG so a history-sourced Save cannot satisfy this test.
    const currentCanvas = await h.target
      .locator("#avatarCanvas")
      .evaluate((canvas: HTMLCanvasElement) => {
        const context = canvas.getContext("2d");
        if (!context) throw new Error("Missing fixture canvas context");
        context.fillStyle = "#123456";
        context.fillRect(0, 0, canvas.width, canvas.height);
        return canvas.toDataURL("image/png", 1);
      });
    const beforeSave = await snapshot(h.target);
    expect(beforeSave.pixel).toEqual([18, 52, 86, 255]);
    expect(beforeSave.canvas).toBe(currentCanvas);
    expect(beforeSave.history).toEqual(drawn.history);
    expect(beforeSave.history[beforeSave.presetsStep]).not.toBe(currentCanvas);
    expect([beforeSave.canvasStep, beforeSave.presetsStep]).toEqual([1, 1]);
    expect(beforeSave.counters.save).toBe(0);
    expect(h.posts).toEqual([]);
    await h.target.locator("#native-save").click();
    await expect.poll(() => h.posts.length).toBe(1);
    const saved = JSON.parse(h.posts[0] ?? "{}");
    expect(saved).toEqual({ avatar: currentCanvas });
    expect(saved.avatar).not.toBe(beforeSave.history[beforeSave.presetsStep]);
    expect((await snapshot(h.target)).history).toEqual(drawn.history);
  } finally {
    await h.context.close();
  }
});

for (const [name, length, step] of [
  ["history length", 1, 1],
  ["history step", 2, 0],
] as const) {
  test(`fixture native Save preserves the ${name} eligibility gate`, async () => {
    const h = await launch();
    try {
      await h.target.evaluate(
        async ({ length, step }) => {
          const state = (
            window as unknown as {
              fixture: {
                presetsVm: {
                  cPushArray: string[];
                  cStep: number;
                  saveAvatar(): Promise<void>;
                };
              };
            }
          ).fixture.presetsVm;
          if (length === 2) state.cPushArray.push(state.cPushArray[0] ?? "");
          state.cStep = step;
          // Only the locally routed fixture is present in this context.
          await state.saveAvatar();
        },
        { length, step },
      );
      expect((await snapshot(h.target)).counters.save).toBe(1);
      expect(h.posts).toEqual([]);
      expect(h.network).toEqual([`GET ${TARGET_URL}`]);
    } finally {
      await h.context.close();
    }
  });
}

test("non-target popup centers a blocking overlay and opens only the foreground editor tab", async () => {
  const testInfo = test.info();
  const h = await launch({ target: false });
  try {
    await expect(h.popup.locator("#workbench")).toHaveJSProperty("inert", true);
    await expect(h.popup.locator("#draw")).toBeHidden();
    await expect(h.popup.locator("#target-address")).toHaveAttribute(
      "href",
      TARGET_URL,
    );
    const pages = h.context.pages().length;
    const centered = () =>
      h.popup.locator(".prompt").evaluate((panel) => {
        const p = panel.getBoundingClientRect();
        const root = document.querySelector("#app")?.getBoundingClientRect();
        return (
          !!root &&
          Math.abs(p.x + p.width / 2 - root.x - root.width / 2) < 1 &&
          Math.abs(p.y + p.height / 2 - root.y - root.height / 2) < 1
        );
      });
    expect(await centered()).toBe(true);
    await expect(h.popup.locator("#unavailable button")).toHaveCount(0);
    const heading = h.popup.locator("#page-heading");
    const link = h.popup.locator("#target-address");
    await expect(heading).toBeFocused();
    await expect(heading).toHaveCSS("outline-style", "none");
    await expect(link).not.toBeFocused();
    await expect(link).toHaveCSS("outline-style", "none");
    await h.popup.locator("#app").screenshot({
      path: testInfo.outputPath("unavailable-initial.png"),
    });
    await h.popup.keyboard.press("Tab");
    await expect(link).toBeFocused();
    await expect(link).toHaveCSS("outline-style", "solid");
    await h.popup.keyboard.press("Shift+Tab");
    await expect(h.popup.locator("#language")).toBeFocused();
    await expect(h.popup.locator("#page-note")).toBeHidden();
    expect(h.context.pages()).toHaveLength(pages);
    expect(h.target.url()).toBe("https://example.test/");

    await selectLanguage(h.popup, "zh-CN");
    await h.popup.locator("#theme").click();
    await expect(h.popup.locator("html")).toHaveAttribute("lang", "zh-CN");
    await expect(h.popup.locator("html")).toHaveAttribute("data-theme", "dark");
    await expect(h.popup.locator("#unavailable")).toContainText("头像编辑器");
    await h.popup.locator("#app").screenshot({
      path: testInfo.outputPath("unavailable-zh-dark.png"),
    });
    expect(await centered()).toBe(true);
    // Capture the production request at the browser API, but never let the
    // first document of a new tab be a live URL. Bind routing before loading
    // the synthetic editor. No test code is bundled with the extension.
    const launches = await h.popup.evaluateHandle(() => {
      type Request = { url: string; active: boolean };
      const { tabs } = (
        globalThis as unknown as {
          chrome: {
            tabs: {
              create(options: Request): Promise<{ active: boolean }>;
            };
          };
        }
      ).chrome;
      const create = tabs.create.bind(tabs);
      const calls: Request[] = [];
      const isolated = (options: Request) => {
        calls.push({ ...options });
        return create({ url: "about:blank", active: options.active });
      };
      tabs.create = isolated;
      if (tabs.create !== isolated)
        throw new Error("Cannot isolate new tab navigation");
      return calls;
    });
    const next = h.context.waitForEvent("page");
    await h.popup.locator("#target-address").click();
    const tab = await next;
    await tab.waitForURL("about:blank");
    expect(await launches.jsonValue()).toEqual([
      { url: TARGET_URL, active: true },
    ]);
    await launches.dispose();
    expect(h.context.pages()).toHaveLength(pages + 1);
    expect(h.target.url()).toBe("https://example.test/");
    await expect
      .poll(() => tab.evaluate(() => document.visibilityState))
      .toBe("visible");
    await tab.goto(TARGET_URL);
    await expect(tab.locator("#avatarCanvas")).toBeAttached();
    await h.popup.reload();
    await expect(h.popup.locator("#app")).toHaveAttribute(
      "data-state",
      "empty",
    );
    expect(h.network).toEqual([
      "GET https://example.test/",
      `GET ${TARGET_URL}`,
    ]);
    expect(h.posts).toEqual([]);
  } finally {
    await h.context.close();
  }
});

test("private-contract mismatch makes zero partial writes and exposes a focused error", async () => {
  const h = await launch({ mismatch: true });
  try {
    const before = await snapshot(h.target);
    await h.popup.locator("#skin-file").setInputFiles(skin);
    await expect(h.popup.locator("#app")).toHaveAttribute(
      "data-state",
      "ready",
    );
    await h.target.bringToFront();
    await h.popup.locator("#draw").click();
    await expect(h.popup.locator("#error")).toContainText(
      "canvas was not changed",
    );
    await expect(h.popup.locator("#draw")).toBeFocused();
    expect(await snapshot(h.target)).toEqual(before);
    expect(h.posts).toEqual([]);
  } finally {
    await h.context.close();
  }
});

test("losing target eligibility before Draw clears the workflow until the popup reopens", async () => {
  const h = await launch();
  try {
    const before = await snapshot(h.target);
    await h.popup.locator("#skin-file").setInputFiles(skin);
    await expect(h.popup.locator("#app")).toHaveAttribute(
      "data-state",
      "ready",
    );
    const ordinary = await h.context.newPage();
    await ordinary.goto("https://example.test/");
    await ordinary.bringToFront();
    await h.popup.locator("#draw").click();
    await expect(h.popup.locator("#app")).toHaveAttribute(
      "data-state",
      "unavailable",
    );
    for (const selector of ["#preview", "#draw"])
      await expect(h.popup.locator(selector)).toBeHidden();
    await expect(h.popup.locator("#skin-file")).toHaveValue("");
    expect(
      await h.popup
        .locator("#avatar-preview")
        .evaluate((canvas: HTMLCanvasElement) =>
          Array.from(
            canvas.getContext("2d")?.getImageData(0, 0, 8, 8).data ?? [],
          ),
        ),
    ).toEqual(Array(256).fill(0));
    await expect(h.popup.locator("#unavailable")).toBeVisible();
    await expect(h.popup.locator("#target-address")).toHaveAttribute(
      "href",
      TARGET_URL,
    );
    await expect(h.popup.locator("#unavailable button")).toHaveCount(0);
    await expect(h.popup.locator("#target-address")).toBeFocused();

    await selectLanguage(h.popup, "zh-CN");
    await h.popup.locator("#theme").click();
    await expect(h.popup.locator("html")).toHaveAttribute("lang", "zh-CN");
    await expect(h.popup.locator("html")).toHaveAttribute("data-theme", "dark");
    await expect(h.popup.locator("#unavailable")).toContainText("头像编辑器");
    expect(await snapshot(h.target)).toEqual(before);
    expect(h.posts).toEqual([]);
    expect(ordinary.url()).toBe("https://example.test/");

    await h.target.bringToFront();
    await h.popup.reload();
    await expect(h.popup.locator("#app")).toHaveAttribute(
      "data-state",
      "empty",
    );
    await expect(h.popup.locator("#choose")).toBeVisible();
    await expect(h.popup.locator("#preview")).toBeHidden();
    await expect(h.popup.locator("#draw")).toBeHidden();
    await expect(h.popup.locator("#workbench")).toHaveJSProperty(
      "inert",
      false,
    );
    expect(await snapshot(h.target)).toEqual(before);
  } finally {
    await h.context.close();
  }
});

test("both theme directions reveal from the upper right and clean up on interruption", async () => {
  const h = await launch({ language: "en", theme: "light" });
  try {
    const popup = h.popup;
    const layer = popup.locator(".theme-snapshot");
    const toggle = popup.locator("#theme");
    await expect(toggle).toBeEnabled();
    await expect(layer).toHaveCount(0);
    for (const previous of ["light", "dark"]) {
      const sample = await toggle.evaluate((button: HTMLButtonElement) => {
        button.focus();
        button.click();
        const host = document.querySelector<HTMLElement>(".theme-snapshot");
        const animation = host?.getAnimations()[0];
        if (!host || !animation) throw Error("Missing transition");
        animation.pause();
        animation.currentTime = 150;
        const style = getComputedStyle(host);
        const result = {
          previous: host.dataset.theme,
          inert: host.inert,
          mask: style.maskImage,
          background: style.backgroundColor,
          radius: Number.parseFloat(style.getPropertyValue("--theme-radius")),
          focused: document.activeElement === button,
        };
        animation.finish();
        return result;
      });
      expect(sample).toMatchObject({ previous, inert: true, focused: true });
      expect(sample.background).toBe(
        previous === "dark" ? "rgb(22, 24, 28)" : "rgb(235, 235, 235)",
      );
      expect(sample.mask).toContain("100% 0%");
      expect(sample.radius).toBeGreaterThan(0);
      expect(sample.radius).toBeLessThan(582);
      await expect(layer).toHaveCount(0);
    }
    await toggle.evaluate((button: HTMLButtonElement) => {
      button.click();
      button.click();
      button.click();
    });
    await expect(popup.locator("html")).toHaveAttribute("data-theme", "dark");
    await expect(layer).toHaveCount(0);
    await popup.emulateMedia({ reducedMotion: "reduce" });
    await toggle.click();
    await expect(layer).toHaveCount(0);
    await expect(toggle.locator(".disc")).toHaveCSS(
      "transition-duration",
      "0s",
    );
  } finally {
    await h.context.close();
  }
});

test("one-click theme remembers the first system value and shows the current state", async () => {
  const h = await launch({ language: "zh-CN", theme: "dark" });
  try {
    const button = h.popup.locator("button#theme");
    const html = h.popup.locator("html");
    await expect(h.popup.locator("select#theme")).toHaveCount(0);
    await expect(button.locator(".disc")).toHaveCSS(
      "color",
      "rgb(182, 168, 206)",
    );
    await expect(button).toHaveAccessibleName("切换到浅色");
    await expect(button).toHaveAttribute("title", "切换到浅色");
    await h.popup.emulateMedia({ colorScheme: "light" });
    await expect(html).toHaveAttribute("data-theme", "dark");
    await h.popup.reload();
    await expect(button).toBeEnabled();
    await expect(html).toHaveAttribute("data-theme", "dark");
    await button.click();
    await expect(html).toHaveAttribute("data-theme", "light");
    await expect(button.locator(".disc")).toHaveCSS(
      "color",
      "rgb(184, 121, 0)",
    );
    await expect(button.locator(".rays")).toHaveCSS("opacity", "1");
    await expect(button).toHaveAccessibleName("切换到深色");
    await expect(button).toHaveAttribute("title", "切换到深色");
    await h.popup.emulateMedia({ colorScheme: "dark" });
    await h.popup.reload();
    await expect(button).toBeEnabled();
    await expect(html).toHaveAttribute("data-theme", "light");
    await button.press("Space");
    await expect(html).toHaveAttribute("data-theme", "dark");
    await expect(button.locator(".rays")).toHaveCSS("opacity", "0");
  } finally {
    await h.context.close();
  }
});

test("file drop overlay covers the popup and restores the preview on exit", async () => {
  const h = await launch({ language: "zh-CN", theme: "dark" });
  try {
    const app = h.popup.locator("#app");
    const overlay = app.locator("#drop-overlay");
    const dataTransfer = await h.popup.evaluateHandle(
      (bytes) => {
        const data = new DataTransfer();
        data.items.add(
          new File([new Uint8Array(bytes)], "fox.png", { type: "image/png" }),
        );
        return data;
      },
      Array.from(png({ portrait: true })),
    );
    await h.popup.setViewportSize({ width: 320, height: 532 });
    await app.dispatchEvent("dragenter", { dataTransfer });
    await app.dispatchEvent("dragover", { dataTransfer });
    await expect(overlay).toHaveText("拖放到此处");
    await expect(overlay).toBeVisible();
    expect(await overlay.boundingBox()).toEqual(await app.boundingBox());
    await expect(overlay).toHaveCSS("pointer-events", "none");
    await app.screenshot({ path: test.info().outputPath("drop-zh-CN.png") });
    await app.dispatchEvent("drop", { dataTransfer });
    await expect(overlay).toBeHidden();
    await expect(app).toHaveAttribute("data-state", "ready");
    await h.popup.locator("#theme").click();
    await selectLanguage(h.popup, "en");
    const avatar = app.locator("#avatar-preview");
    await avatar.dispatchEvent("dragenter", { dataTransfer });
    await expect(overlay).toHaveText("Drop a skin here");
    await expect(overlay).toBeVisible();
    await app.screenshot({ path: test.info().outputPath("drop-en-light.png") });
    await avatar.dispatchEvent("dragleave", { dataTransfer });
    await expect(overlay).toBeHidden();
    await expect(avatar).toBeVisible();
    await expect(app.locator("#draw")).toBeEnabled();
    expect((await snapshot(h.target)).counters.writes).toBe(0);
    await dataTransfer.dispose();
  } finally {
    await h.context.close();
  }
});

test("avatar hover hints at reselection without obscuring the next skin", async () => {
  const h = await launch({ language: "zh-CN", theme: "dark" });
  try {
    const app = h.popup.locator("#app");
    const preview = app.locator("#preview");
    const cue = preview.locator(".reselect-cue");
    await h.popup.setViewportSize({ width: 320, height: 532 });
    await app.screenshot({ path: test.info().outputPath("home-compact.png") });
    await h.popup.locator("#skin-file").setInputFiles({
      ...skin,
      buffer: png({ portrait: true }),
    });
    await expect(app).toHaveAttribute("data-state", "ready");
    await expect(cue).toHaveCSS("opacity", "0");
    await preview.hover();
    await expect(cue).toHaveCSS("opacity", "1");
    await expect(cue).toHaveCSS("pointer-events", "none");
    await expect(cue.locator("svg")).toBeVisible();
    await expect(cue.locator("svg")).toHaveCSS("transition-duration", "0.18s");
    const swap = app.locator(".swap");
    const gap = await swap.evaluate((node) => {
      const box = node.getBoundingClientRect();
      const face = document.querySelector("#preview")?.getBoundingClientRect();
      return (
        box.x +
        parseFloat(getComputedStyle(node).borderLeftWidth) -
        (face?.right ?? 0)
      );
    });
    expect(gap).toBeGreaterThanOrEqual(0);
    expect(gap).toBeLessThanOrEqual(1);
    await swap.hover();
    await expect(cue).toHaveCSS("opacity", "1");
    await preview.hover();
    await expect(cue).toHaveCSS("opacity", "1");
    expect(await cue.boundingBox()).toEqual(
      await preview.locator("canvas").boundingBox(),
    );
    await app.screenshot({ path: test.info().outputPath("hover-zh-CN.png") });
    await h.popup.mouse.move(8, 8);
    await expect(cue).toHaveCSS("opacity", "0");
    await h.popup.emulateMedia({ reducedMotion: "reduce" });
    await preview.hover();
    await expect(cue).toHaveCSS("transition-duration", "0s");
    await expect(cue.locator("svg")).toHaveCSS("transform", "none");
    await expect(cue).toHaveCSS("opacity", "1");
    const picker = h.popup.waitForEvent("filechooser");
    await preview.click();
    await (await picker).setFiles(skin);
    await expect(app).toHaveAttribute("data-state", "ready");
    await expect(cue).toHaveCSS("opacity", "0");
    await h.popup.locator("#skin-file").setInputFiles({
      ...skin,
      buffer: png({ width: 64, height: 32 }),
    });
    await expect(app).toHaveAttribute("data-state", "error");
    await app.locator("#issue").hover();
    await expect(cue).toBeHidden();
    expect((await snapshot(h.target)).counters.writes).toBe(0);
  } finally {
    await h.context.close();
  }
});

test("native keyboard activation opens the picker and same-file reselection remains possible", async () => {
  const h = await launch();
  try {
    for (const key of ["Enter", "Space"]) {
      const opener = h.popup.locator(key === "Enter" ? "#choose" : "#replace");
      await opener.focus();
      const picker = h.popup.waitForEvent("filechooser");
      await opener.press(key);
      await (await picker).setFiles(skin);
      await expect(h.popup.locator("#app")).toHaveAttribute(
        "data-state",
        "ready",
      );
      await expect(h.popup.locator("#skin-file")).toHaveValue("");
    }
    expect((await snapshot(h.target)).counters).toEqual({
      push: 0,
      save: 0,
      writes: 0,
    });
  } finally {
    await h.context.close();
  }
});

test("low-alpha preview preserves every RGBA byte without automatic Draw or Save", async () => {
  const h = await launch();
  try {
    const before = await snapshot(h.target);
    await h.popup.locator("#skin-file").setInputFiles({
      name: "low-alpha.png",
      mimeType: "image/png",
      buffer: png({ lowAlpha: true }),
    });
    await expect(h.popup.locator("#app")).toHaveAttribute(
      "data-state",
      "ready",
    );
    const preview = await h.popup
      .locator("canvas")
      .evaluate((canvas: HTMLCanvasElement) => {
        const context = canvas.getContext("2d");
        const attributes: unknown = context?.getContextAttributes();
        return {
          width: canvas.width,
          height: canvas.height,
          bytes: Array.from(context?.getImageData(0, 0, 8, 8).data ?? []),
          attributes,
          smoothing: getComputedStyle(canvas).imageRendering,
        };
      });
    expect(await snapshot(h.target)).toEqual(before);
    expect(before.counters).toEqual({ push: 0, save: 0, writes: 0 });
    expect(h.posts).toEqual([]);
    expect(h.network).toEqual([`GET ${TARGET_URL}`]);
    expect(preview.bytes).toEqual(
      Array.from({ length: 64 }, () => [1, 255, 128, 1]).flat(),
    );
    expect([preview.width, preview.height]).toEqual([8, 8]);
    expect(preview.attributes).toMatchObject({
      colorType: "float16",
      colorSpace: "srgb",
    });
    expect(preview.smoothing).toBe("pixelated");
  } finally {
    await h.context.close();
  }
});

test("known precision limitation: low-alpha Draw rolls back an existing unorm8 canvas", async () => {
  const h = await launch();
  try {
    const before = await snapshot(h.target);
    const attributes = await h.target
      .locator("#avatarCanvas")
      .evaluate((canvas: HTMLCanvasElement) =>
        canvas.getContext("2d")?.getContextAttributes(),
      );
    expect(attributes).toMatchObject({
      colorType: "unorm8",
      colorSpace: "srgb",
    });
    await h.popup.locator("#skin-file").setInputFiles({
      name: "low-alpha.png",
      mimeType: "image/png",
      buffer: png({ lowAlpha: true }),
    });
    await expect(h.popup.locator("#app")).toHaveAttribute(
      "data-state",
      "ready",
    );
    await h.target.bringToFront();
    const draw = h.popup.locator("#draw");
    await draw.evaluate(recordFeedback);
    await draw.click();
    // This characterizes the unresolved full-RGBA limitation. Safe rollback is
    // required, but this is explicitly not a successful low-alpha Draw test.
    await expect(h.popup.locator("#app")).toHaveAttribute(
      "data-state",
      "error",
    );
    await expect(h.popup.locator("#error")).toContainText(
      "previous canvas and edit history were restored",
    );
    await expect(draw).toContainText("Draw failed");
    await expect(draw).toHaveAttribute("data-played", "failure");
    await expect(draw.locator(".confetti")).toHaveCount(0);
    expect(await snapshot(h.target)).toEqual({
      ...before,
      counters: { push: 1, save: 0, writes: 2 },
    });
    expect(h.posts).toEqual([]);
    expect(h.network).toEqual([`GET ${TARGET_URL}`]);
    expect(h.target.url()).toBe(TARGET_URL);
  } finally {
    await h.context.close();
  }
});

for (const locale of ["zh-CN", "zh-TW", "en", "ja", "ko", "ru"] as const) {
  test(`inline layout and file recovery in ${locale}`, async () => {
    const h = await launch({ language: locale, theme: "dark" });
    try {
      const app = h.popup.locator("#app");
      const top = async (selector: string) =>
        (await h.popup.locator(selector).boundingBox())?.y;
      const first = await top("#choose");
      await expect(h.popup.locator("html")).toHaveAttribute("lang", locale);
      await expect(h.popup.locator("body")).toHaveCSS(
        "background-color",
        "rgb(22, 24, 28)",
      );
      await expect(app.locator("header")).toHaveCSS(
        "background-color",
        "rgb(22, 24, 28)",
      );
      await expect(h.popup.locator("#choose")).toHaveCSS(
        "background-color",
        "rgb(255, 162, 101)",
      );
      await app.screenshot({
        path: test.info().outputPath(`home-${locale}.png`),
      });
      await h.popup.setViewportSize({ width: 320, height: 532 });
      await expect(app.locator("#intro .trio svg")).toHaveCount(3);
      const version = app.locator("header .version");
      await expect(version).toHaveText(`v${APP_VERSION}`);
      await expect(version).toBeVisible();
      const logo = app.locator("h1 img.wordmark");
      await expect(logo).toBeVisible();
      await expect(logo).toHaveAttribute("src", /^data:image\/svg\+xml/);
      await expect
        .poll(() => logo.evaluate((img: HTMLImageElement) => img.naturalWidth))
        .toBeGreaterThan(0);
      await expect(app.locator("h1")).toHaveAccessibleName(/Skindex/);
      expect(
        await app.locator("h1 span").evaluate((label) => {
          const controls = document.querySelector(".control");
          const bounds = label.getBoundingClientRect();
          return (
            controls &&
            bounds.height <= 24 &&
            bounds.right <= controls.getBoundingClientRect().left
          );
        }),
      ).toBe(true);
      await app.screenshot({
        path: test.info().outputPath(`compact-${locale}.png`),
      });
      const language = app.locator("#language");
      await language.click();
      const list = app.getByRole("listbox");
      await expect(list.locator(".flag")).toHaveCount(7);
      await expect(
        list.getByRole("option", { selected: true }),
      ).toHaveAttribute("id", `language-${locale}`);
      expect(
        await list.evaluate(
          (el) =>
            el.scrollHeight === el.clientHeight &&
            el.getBoundingClientRect().left >= 0 &&
            el.getBoundingClientRect().bottom <= innerHeight,
        ),
      ).toBe(true);
      await app.screenshot({
        path: test.info().outputPath(`menu-${locale}.png`),
      });
      await language.press("End");
      await language.press("Escape");
      await expect(language).toBeFocused();
      await expect(language).toHaveJSProperty("value", locale);
      await h.popup.setViewportSize({ width: 396, height: 600 });
      await h.popup.locator("#skin-file").setInputFiles(skin);
      await expect(app).toHaveAttribute("data-state", "ready");
      expect(await top("#draw")).toBe(first);
      await h.popup.locator("#theme").click();
      await expect(h.popup.locator("body")).toHaveCSS(
        "background-color",
        "rgb(235, 235, 235)",
      );
      await expect(h.popup.locator("#draw")).toHaveCSS(
        "background-color",
        "rgb(246, 144, 77)",
      );
      await h.popup
        .locator("#skin-file")
        .setInputFiles({ ...skin, buffer: png({ width: 64, height: 32 }) });
      await expect(app).toHaveAttribute("data-state", "error");
      await expect(app.locator("#dimensions")).toContainText("64 × 32");
      await expect(app.locator("#draw")).toBeHidden();
      expect(await top("#choose")).toBe(first);
      await app.screenshot({
        path: test.info().outputPath(`error-${locale}.png`),
      });
      expect(
        await app.evaluate(
          (el) => el.scrollWidth <= el.clientWidth && el.scrollHeight <= 600,
        ),
      ).toBe(true);
      expect((await snapshot(h.target)).counters.writes).toBe(0);
    } finally {
      await h.context.close();
    }
  });
}
