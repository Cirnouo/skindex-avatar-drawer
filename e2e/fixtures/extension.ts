import { createHash } from "node:crypto";
import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { chromium, expect, type Page } from "@playwright/test";
import { TARGET_URL } from "../../src/shared/constants.ts";

const extensionPath = resolve(".output/e2e/chrome-mv3");
const fixture = readFileSync(new URL("./editor.html", import.meta.url), "utf8");

export async function selectLanguage(popup: Page, language: string) {
  await popup.locator("#language").click();
  await popup.locator(`#language-${language}`).click();
  await expect(popup.locator("#language")).toHaveAttribute(
    "aria-expanded",
    "false",
  );
}
export async function snapshot(page: Page) {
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

export async function launch(
  options: {
    target?: boolean;
    mismatch?: boolean;
    language?: "en" | "zh-CN" | "zh-TW" | "ja" | "ko" | "ru";
    theme?: "light" | "dark";
    deviceScaleFactor?: number;
  } = {},
) {
  const manifest = JSON.parse(
    readFileSync(resolve(extensionPath, "manifest.json"), "utf8"),
  );
  expect(manifest.background).toEqual({ service_worker: "background.js" });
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
    deviceScaleFactor: options.deviceScaleFactor,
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
  try {
    context.setDefaultTimeout(15000);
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
        request.url() ===
          "https://www.minecraftskins.com/fixture-avatar-save" &&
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
      if (options.language) await selectLanguage(popup, options.language);
      if (options.theme)
        await expect(popup.locator("html")).toHaveAttribute(
          "data-theme",
          options.theme,
        );
    }
    return { context, popup, target, posts, network };
  } catch (error) {
    await context.close();
    throw error;
  }
}
