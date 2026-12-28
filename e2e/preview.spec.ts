import { readFileSync } from "node:fs";
import { inflateSync } from "node:zlib";
import { expect, test } from "@playwright/test";
import type { AvatarMatrix } from "../src/shared/types.ts";
import { browserBundle, offlinePage } from "./fixtures/offline.ts";

let preview: string;
test.beforeAll(async ({ browserName }) => {
  preview = await browserBundle(browserName, "src/popup/view.ts", "popupView");
});
test.beforeEach(async ({ page }) => offlinePage(page, preview));

test("download fallback preserves low-alpha and transparent bytes from a supplied matrix", async ({
  page,
  browserName,
}) => {
  const code = await browserBundle(
    browserName,
    "src/popup/download.ts",
    "popupDownload",
  );
  await page.addScriptTag({ content: code });
  await page.evaluate(() => {
    const env = globalThis as unknown as {
      popupView: typeof import("../src/popup/view.ts");
      popupDownload: typeof import("../src/popup/download.ts");
    };
    Object.defineProperty(window, "showSaveFilePicker", { value: undefined });
    const { get } = env.popupView.createView(document.body, "en");
    get("workbench").hidden = false;
    const trigger = get("download");
    trigger.hidden = false;
    const matrix = Array.from({ length: 8 }, () =>
      Array(8).fill("#01FF8001"),
    ) as string[][];
    matrix[0]?.splice(0, 1, "#FE020300");
    trigger.addEventListener("click", () => {
      void env.popupDownload.savePng(
        document,
        "head.png",
        matrix as unknown as AvatarMatrix,
        new AbortController().signal,
      );
    });
  });
  const download = page.waitForEvent("download");
  await page.locator("#download").click();
  const file = await download;
  expect(file.suggestedFilename()).toBe("head_avatar.png");
  const bytes = readFileSync(await file.path());
  const rows = inflateSync(bytes.subarray(41, 41 + bytes.readUInt32BE(33)));
  expect([bytes.readUInt32BE(16), bytes.readUInt32BE(20)]).toEqual([512, 512]);
  expect([...rows.subarray(253, 261)]).toEqual([254, 2, 3, 0, 1, 255, 128, 1]);
});
test("withholds an unverified preview when the precision API fails", async ({
  page,
}) => {
  const result = await page.evaluate(async () => {
    const { createView } = (
      globalThis as unknown as {
        popupView: typeof import("../src/popup/view.ts");
      }
    ).popupView;
    const view = createView(document.body, "en");
    const image = view.get<HTMLCanvasElement | HTMLImageElement>(
      "avatar-preview",
    );
    if (image instanceof HTMLImageElement) {
      const copy = VideoFrame.prototype.copyTo;
      VideoFrame.prototype.copyTo = async function (buffer, options) {
        const layout = await copy.call(this, buffer, options);
        if (buffer instanceof Uint8ClampedArray) buffer[0] = 0;
        return layout;
      };
    } else {
      Object.defineProperty(image, "getContext", { value: () => null });
    }
    const matrix = Array.from({ length: 8 }, () =>
      Array(8).fill("#01FF8001"),
    ) as unknown as AvatarMatrix;
    const painted = await view.paint(matrix);
    return { painted, source: image.getAttribute("src") };
  });
  expect(result).toEqual({ painted: false, source: null });
});
test("preserves the displayed source of all 64 low-alpha pixels", async ({
  page,
}) => {
  const result = await page.evaluate(async () => {
    const { createView } = (
      globalThis as unknown as {
        popupView: {
          createView: typeof import("../src/popup/view.ts").createView;
        };
      }
    ).popupView;
    const view = createView(document.body, "en");
    const matrix = Array.from({ length: 8 }, () =>
      Array(8).fill("#01FF8001"),
    ) as unknown as AvatarMatrix;
    if (!(await view.paint(matrix))) throw new Error("Preview unavailable");
    const image = view.get<HTMLCanvasElement | HTMLImageElement>(
      "avatar-preview",
    );
    if (image instanceof HTMLCanvasElement) {
      const ctx = image.getContext("2d");
      return Array.from(ctx?.getImageData(0, 0, 8, 8).data ?? []);
    }
    await image.decode();
    document.body.replaceChildren(image);
    document.body.style.cssText = "background:black;margin:0";
    image.style.cssText =
      "display:block;width:32px;height:32px;image-rendering:pixelated";
    const bytes = Uint8Array.from(atob(image.src.split(",")[1] ?? ""), (ch) =>
      ch.charCodeAt(0),
    );
    const bitmap = await createImageBitmap(
      new Blob([bytes], { type: "image/png" }),
      { premultiplyAlpha: "none", colorSpaceConversion: "none" },
    );
    const plane = new VideoFrame(bitmap, { timestamp: 0 });
    try {
      const pixels = new Uint8Array(plane.allocationSize());
      await plane.copyTo(pixels);
      if (plane.format === "BGRA")
        for (let i = 0; i < pixels.length; i += 4) {
          const blue = pixels[i] as number;
          pixels[i] = pixels[i + 2] as number;
          pixels[i + 2] = blue;
        }
      return Array.from(pixels);
    } finally {
      plane.close();
      bitmap.close();
    }
  });
  expect(result).toEqual(
    Array.from({ length: 64 }, () => [1, 255, 128, 1]).flat(),
  );
  if (await page.locator("img#avatar-preview").count()) {
    const shot = await page.locator("#avatar-preview").screenshot();
    const visible = await page.evaluate(
      async (bytes) => {
        const bitmap = await createImageBitmap(
          new Blob([Uint8Array.from(bytes)], { type: "image/png" }),
        );
        const ctx = new OffscreenCanvas(32, 32).getContext("2d");
        if (!ctx) throw new Error("Missing screenshot reader");
        ctx.drawImage(bitmap, 0, 0);
        bitmap.close();
        return Array.from(ctx.getImageData(16, 16, 1, 1).data);
      },
      [...shot],
    );
    // A straight-alpha buffer misidentified as premultiplied looks bright green.
    expect(visible[3]).toBe(255);
    expect(Math.max(...visible.slice(0, 3))).toBeLessThanOrEqual(2);
  }
});
