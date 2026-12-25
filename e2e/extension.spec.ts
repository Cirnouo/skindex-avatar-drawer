import { createHash } from "node:crypto";
import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { chromium, expect, type Page, test } from "@playwright/test";
import { TARGET_URL } from "../src/shared/constants.ts";
import { png } from "./fixtures/png.ts";

const extensionPath = resolve(".output/e2e/chrome-mv3");
const fixture = readFileSync(
  new URL("./fixtures/editor.html", import.meta.url),
  "utf8",
);
const skin = { name: "local-skin.png", mimeType: "image/png", buffer: png() };

async function snapshot(page: Page) {
  return page.evaluate(() => {
    const canvas = document.querySelector<HTMLCanvasElement>("#avatarCanvas");
    const grid = document.querySelector<HTMLCanvasElement>("#gridCanvas");
    const state = (
      window as unknown as {
        fixture: {
          canvasVm: { cPushArray: string[]; cStep: number };
          presetsVm: { cPushArray: string[]; cStep: number };
          counters: { push: number; save: number; writes: number };
        };
      }
    ).fixture;
    return {
      canvas: canvas?.toDataURL("image/png", 1),
      grid: grid?.toDataURL(),
      history: [...state.canvasVm.cPushArray],
      canvasStep: state.canvasVm.cStep,
      presetsStep: state.presetsVm.cStep,
      shared: state.canvasVm.cPushArray === state.presetsVm.cPushArray,
      counters: { ...state.counters },
      pixel: Array.from(
        canvas?.getContext("2d")?.getImageData(0, 0, 1, 1).data ?? [],
      ),
    };
  });
}

async function launch(
  options: {
    target?: boolean;
    mismatch?: boolean;
    language?: "en" | "zh-CN" | "ja" | "ko" | "ru";
    theme?: "light" | "dark";
  } = {},
) {
  const manifest = JSON.parse(
    readFileSync(resolve(extensionPath, "manifest.json"), "utf8"),
  );
  expect(manifest.background).toBeUndefined();
  expect(manifest.host_permissions).toEqual([
    "https://www.minecraftskins.com/*",
  ]);
  const id = createHash("sha256")
    .update(Buffer.from(manifest.key, "base64"))
    .digest("hex")
    .slice(0, 32)
    .replace(/[0-9a-f]/g, (digit) =>
      String.fromCharCode(97 + parseInt(digit, 16)),
    );
  const context = await chromium.launchPersistentContext("", {
    channel: "chromium",
    headless: true,
    offline: true,
    args: [
      `--disable-extensions-except=${extensionPath}`,
      `--load-extension=${extensionPath}`,
      // Browser-created tabs may start a request before Playwright attaches.
      "--host-resolver-rules=MAP * ~NOTFOUND",
      "--disable-background-networking",
      "--proxy-server=http://127.0.0.1:1",
    ],
    locale: options.language ?? "en-US",
    colorScheme: options.theme ?? "light",
  });
  const posts: string[] = [];
  const network: string[] = [];
  await context.route("**/*", async (route) => {
    const request = route.request();
    if (request.url().startsWith("chrome-extension://")) {
      await route.continue();
      return;
    }
    network.push(`${request.method()} ${request.url()}`);
    if (request.url() === TARGET_URL)
      await route.fulfill({ contentType: "text/html", body: fixture });
    else if (
      request.url() === "https://www.minecraftskins.com/fixture-avatar-save" &&
      request.method() === "POST"
    ) {
      posts.push(request.postData() ?? "");
      await route.fulfill({
        contentType: "application/json",
        body: '{"ok":true}',
      });
    } else if (request.url() === "https://example.test/")
      await route.fulfill({
        contentType: "text/html",
        body: "<title>Non-target fixture</title><p>Local ordinary page</p>",
      });
    else await route.abort();
  });
  const target = await context.newPage();
  await target.goto(
    options.target === false ? "https://example.test/" : TARGET_URL,
  );
  if (options.mismatch)
    await target.evaluate(() => {
      document.querySelector("avatar-presets")?.remove();
    });
  const popup = await context.newPage();
  await popup.setViewportSize({ width: 396, height: 600 });
  await target.bringToFront();
  await popup.goto(`chrome-extension://${id}/popup.html`);
  await expect(popup.locator("#app")).toHaveAttribute(
    "data-state",
    options.target === false ? "unavailable" : "empty",
  );
  // Settings are real product UI; no test hooks or fake product adapters are bundled.
  if (options.language || options.theme) {
    if (options.language)
      await popup.locator("#language").selectOption(options.language);
    if (options.theme)
      await expect(popup.locator("html")).toHaveAttribute(
        "data-theme",
        options.theme,
      );
  }
  return { context, popup, target, posts, network };
}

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
      await expect(h.popup.locator("#draw")).toBeEnabled();
      await h.popup.locator("#app").screenshot({
        path: test.info().outputPath(`guide-${language}-${theme}.png`),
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
    await expect(h.popup.locator("#target-address")).toBeFocused();
    await expect(h.popup.locator("#page-note")).toBeHidden();
    expect(h.context.pages()).toHaveLength(pages);
    expect(h.target.url()).toBe("https://example.test/");

    await h.popup.locator("#language").selectOption("zh-CN");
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

    await h.popup.locator("#language").selectOption("zh-CN");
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

test("one-click theme remembers the first system value and shows the current state", async () => {
  const h = await launch({ language: "zh-CN", theme: "dark" });
  try {
    const button = h.popup.locator("button#theme");
    const html = h.popup.locator("html");
    await expect(h.popup.locator("select#theme")).toHaveCount(0);
    await expect(button.locator("svg path")).toHaveCount(1);
    await expect(button).toHaveAccessibleName("切换到浅色");
    await expect(button).toHaveAttribute("title", "切换到浅色");
    await h.popup.emulateMedia({ colorScheme: "light" });
    await expect(html).toHaveAttribute("data-theme", "dark");
    await h.popup.reload();
    await expect(button).toBeEnabled();
    await expect(html).toHaveAttribute("data-theme", "dark");
    await button.click();
    await expect(html).toHaveAttribute("data-theme", "light");
    await expect(button.locator("svg circle")).toHaveCount(1);
    await expect(button).toHaveAccessibleName("切换到深色");
    await expect(button).toHaveAttribute("title", "切换到深色");
    await h.popup.emulateMedia({ colorScheme: "dark" });
    await h.popup.reload();
    await expect(button).toBeEnabled();
    await expect(html).toHaveAttribute("data-theme", "light");
    await button.press("Space");
    await expect(html).toHaveAttribute("data-theme", "dark");
    await expect(button.locator("svg circle")).toHaveCount(0);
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
    await h.popup.locator("#language").selectOption("en");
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
    expect(await cue.boundingBox()).toEqual(
      await preview.locator("canvas").boundingBox(),
    );
    await app.screenshot({ path: test.info().outputPath("hover-zh-CN.png") });
    await h.popup.mouse.move(8, 8);
    await expect(cue).toHaveCSS("opacity", "0");
    await h.popup.emulateMedia({ reducedMotion: "reduce" });
    await preview.hover();
    await expect(cue).toHaveCSS("transition-duration", "0s");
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
    await h.popup.locator("#draw").click();
    // This characterizes the unresolved full-RGBA limitation. Safe rollback is
    // required, but this is explicitly not a successful low-alpha Draw test.
    await expect(h.popup.locator("#app")).toHaveAttribute(
      "data-state",
      "error",
    );
    await expect(h.popup.locator("#error")).toContainText(
      "previous canvas and edit history were restored",
    );
    await expect(h.popup.locator("#draw")).toContainText("Draw failed");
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

for (const locale of ["zh-CN", "en", "ja", "ko", "ru"] as const) {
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
