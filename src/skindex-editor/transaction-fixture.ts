import { createHash } from "node:crypto";
import { vi } from "vitest";
import { PAGE_CONTRACT } from "../shared/constants.ts";
import type { EditorDrawRequest, RgbaPixel } from "../shared/types.ts";

// An in-memory canvas is necessary: Happy DOM has no raster backend. The DOM
// elements stay real; this fake implements the byte-copy and snapshot boundaries.
export function pageFixture() {
  document.body.innerHTML =
    '<avatar-canvas></avatar-canvas><avatar-presets></avatar-presets><canvas id="avatarCanvas" width="200" height="200"></canvas><canvas id="gridCanvas" width="200" height="200"></canvas>';
  const canvas = document.querySelector<HTMLCanvasElement>(
    "#avatarCanvas",
  ) as HTMLCanvasElement;
  const grid = document.querySelector<HTMLCanvasElement>(
    "#gridCanvas",
  ) as HTMLCanvasElement;
  const pixels = new Uint8ClampedArray(160_000);
  pixels.fill(17);
  const context = {
    getImageData: vi.fn(() => ({
      width: 200,
      height: 200,
      data: new Uint8ClampedArray(pixels),
    })),
    createImageData: vi.fn((width: number, height: number) => ({
      width,
      height,
      data: new Uint8ClampedArray(width * height * 4),
    })),
    putImageData: vi.fn((data: ImageData) => {
      pixels.set(data.data);
    }),
  };
  const gridContext = { putImageData: vi.fn() };
  Object.defineProperty(canvas, "getContext", {
    configurable: true,
    value: vi.fn(() => context),
  });
  Object.defineProperty(grid, "getContext", {
    configurable: true,
    value: vi.fn(() => gridContext),
  });
  Object.defineProperty(canvas, "toDataURL", {
    configurable: true,
    value: vi.fn(
      () =>
        `data:image/png;base64,${createHash("sha256").update(pixels).digest("base64")}`,
    ),
  });
  const history = [canvas.toDataURL()];
  const splice = vi.spyOn(history, "splice");
  const canvasVm = {
    cPushArray: history,
    cStep: 0,
    cPush: vi.fn(() => {
      const data = canvas.toDataURL();
      if (history[canvasVm.cStep] !== data) {
        history.splice(canvasVm.cStep + 1, history.length, data);
        canvasVm.cStep++;
      }
    }),
  };
  const presetsVm = { cPushArray: history, cStep: 0, saveAvatar: vi.fn() };
  const viewModel = vi.fn((element: Element) =>
    element.localName === "avatar-canvas" ? canvasVm : presetsVm,
  );
  const registry = { modules: { "can-view-model": viewModel } };
  vi.stubGlobal("_define", registry);
  vi.stubGlobal("location", {
    href: "https://www.minecraftskins.com/avatar-maker/?test=1#preview",
  });
  const request: EditorDrawRequest = {
    pixels: Array.from(
      { length: 64 },
      (_, index): RgbaPixel => [
        index,
        255 - index,
        (index * 3) % 256,
        index % 2 ? 128 : 255,
      ],
    ),
    contract: JSON.parse(JSON.stringify(PAGE_CONTRACT)),
  };
  return {
    canvas,
    grid,
    context,
    gridContext,
    pixels,
    history,
    splice,
    canvasVm,
    presetsVm,
    registry,
    viewModel,
    request,
  };
}
export type PageFixture = ReturnType<typeof pageFixture>;
