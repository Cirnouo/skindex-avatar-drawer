import { expect, test } from "@playwright/test";
import { build } from "vite";
import type { AvatarMatrix } from "../src/shared/types.ts";

test.beforeAll(async ({ browserName }) => {
  const output = await build({
    configFile: false,
    define: {
      "import.meta.env.FIREFOX": JSON.stringify(browserName === "firefox"),
    },
    logLevel: "silent",
    build: {
      write: false,
      minify: false,
      lib: { entry: "src/popup/view.ts", formats: ["iife"], name: "popupView" },
    },
  });
  const result = Array.isArray(output) ? output[0] : output;
  if (!result || !("output" in result))
    throw new Error("Missing preview bundle");
  const script = result.output.find((item) => item.type === "chunk");
  if (!script || script.type !== "chunk")
    throw new Error("Missing preview script");
  preview = script.code;
});

let preview: string;
test.beforeEach(async ({ page }) => {
  await page.context().setOffline(true);
  await page.goto(new URL("./fixtures/blank.html", import.meta.url).href);
  await page.addScriptTag({ content: preview });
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
    const view = createView(document.body);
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
