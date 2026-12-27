// @vitest-environment happy-dom
import { afterEach, expect, it, vi } from "vitest";
import { celebrate } from "./confetti.ts";

afterEach(() => {
  vi.restoreAllMocks();
  document.body.replaceChildren();
});

function fixture() {
  const button = document.createElement("button");
  document.body.append(button);
  const frames: FrameRequestCallback[] = [];
  const cancel = vi
    .spyOn(window, "cancelAnimationFrame")
    .mockImplementation(() => {});
  vi.spyOn(window, "requestAnimationFrame").mockImplementation((fn) =>
    frames.push(fn),
  );
  const media = window.matchMedia("(prefers-reduced-motion: reduce)");
  vi.spyOn(window, "matchMedia").mockReturnValue(media);
  const ctx = {
    fillStyle: "",
    setTransform: vi.fn(),
    clearRect: vi.fn(),
    translate: vi.fn(),
    rotate: vi.fn(),
    scale: vi.fn(),
    save: vi.fn(),
    restore: vi.fn(),
    fillRect: vi.fn(),
    beginPath: vi.fn(),
    arc: vi.fn(),
    fill: vi.fn(),
  };
  const colors = new Set<string>();
  ctx.restore.mockImplementation(() => {
    colors.add(ctx.fillStyle);
  });
  const context = vi
    .spyOn(HTMLCanvasElement.prototype, "getContext")
    .mockReturnValue(ctx as unknown as CanvasRenderingContext2D);
  return { button, ctx, colors, context, frames, cancel, media };
}

it("sends up 224 round and rectangular pieces together, then stops drawing", () => {
  const h = fixture();
  const start = performance.now();
  const stop = celebrate(h.button);
  h.frames[0]?.(start + 400);
  const { fill, fillRect, translate } = h.ctx;
  expect(fill.mock.calls.length + fillRect.mock.calls.length).toBe(224);
  expect(fill.mock.calls.length).toBeGreaterThan(35);
  expect(fillRect.mock.calls.length).toBeGreaterThan(140);
  expect(h.colors).toEqual(
    new Set([
      "#f95b94",
      "#ffad28",
      "#f5e566",
      "#44dab1",
      "#48acff",
      "#bb87ff",
      "#fff5df",
    ]),
  );
  const ys = translate.mock.calls.map(([, y]) => y);
  expect(Math.min(...ys)).toBeGreaterThanOrEqual(32);
  expect(Math.min(...ys)).toBeLessThan(50);
  h.frames[1]?.(start + 2100);
  expect(h.button.childElementCount).toBe(0);
  expect(h.frames).toHaveLength(2);
  stop?.();
});
it("cancels the next frame when motion preferences change", () => {
  const h = fixture();
  const stop = celebrate(h.button);
  h.media.dispatchEvent(new Event("change"));
  expect(h.cancel).toHaveBeenCalledWith(1);
  expect(h.button.childElementCount).toBe(0);
  stop?.();
  expect(h.cancel).toHaveBeenCalledOnce();
});
it("keeps success static if the decorative canvas has no context", () => {
  const h = fixture();
  h.context.mockReturnValue(null);
  celebrate(h.button);
  expect(h.frames).toHaveLength(0);
  expect(h.button.childElementCount).toBe(0);
});
