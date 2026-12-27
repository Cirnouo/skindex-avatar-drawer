// @vitest-environment happy-dom
import { afterEach, expect, it, vi } from "vitest";
import { themeReveal } from "./theme-reveal.ts";

afterEach(() => {
  document.body.replaceChildren();
  delete document.documentElement.dataset.theme;
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
});

function scene(reduced = false) {
  const root = document.createElement("main");
  root.innerHTML =
    '<input type="file"><canvas id="avatar-preview"></canvas><div class="confetti"></div><button data-feedback="success"><span class="draw-previous"></span>Toggle</button>';
  document.body.append(root);
  document.documentElement.dataset.theme = "dark";
  vi.spyOn(root, "getBoundingClientRect").mockReturnValue(
    new DOMRect(0, 0, 300, 400),
  );
  vi.spyOn(window, "matchMedia").mockReturnValue({
    matches: !reduced,
  } as MediaQueryList);
  vi.stubGlobal("CSS", { registerProperty: vi.fn() });
  const drawImage = vi.fn();
  vi.spyOn(HTMLCanvasElement.prototype, "getContext").mockReturnValue({
    drawImage,
  } as unknown as CanvasRenderingContext2D);
  const animations: { cancel: ReturnType<typeof vi.fn>; finish: () => void }[] =
    [];
  const animate = vi.fn(() => {
    const { promise, resolve, reject } = Promise.withResolvers<void>();
    const cancel = vi.fn(() => reject(Error("cancelled")));
    animations.push({ cancel, finish: resolve });
    return { cancel, finished: promise };
  });
  const previous = Object.getOwnPropertyDescriptor(
    HTMLElement.prototype,
    "animate",
  );
  Object.defineProperty(HTMLElement.prototype, "animate", {
    configurable: true,
    value: animate,
  });
  const controller = new AbortController();
  const reveal = themeReveal(root, controller.signal);
  return {
    root,
    controller,
    reveal,
    animations,
    animate,
    drawImage,
    restore() {
      controller.abort();
      if (previous)
        Object.defineProperty(HTMLElement.prototype, "animate", previous);
      else Reflect.deleteProperty(HTMLElement.prototype, "animate");
    },
  };
}

it("reveals past the opposite corner and clears the inert old theme on completion", async ({
  onTestFinished,
}) => {
  const s = scene();
  onTestFinished(s.restore);
  const style = document.createElement("style");
  style.textContent =
    ':root { color: black } :root[data-theme="dark"] { color: white }';
  document.head.append(style);
  onTestFinished(() => style.remove());
  const attach = vi.spyOn(Element.prototype, "attachShadow");
  s.reveal();
  const copy = s.root.nextElementSibling as HTMLElement;
  expect(copy.className).toBe("theme-snapshot");
  expect(copy.inert).toBe(true);
  expect(copy.getAttribute("aria-hidden")).toBe("true");
  expect(copy.dataset.theme).toBe("dark");
  expect([copy.style.width, copy.style.height]).toEqual(["300px", "400px"]);
  expect(copy.shadowRoot).toBeNull();
  expect(attach).toHaveBeenCalledExactlyOnceWith({ mode: "closed" });
  const shadow = attach.mock.results[0]?.value as ShadowRoot;
  expect(shadow.host).toBe(copy);
  expect(
    shadow.querySelector("input, .confetti, .draw-previous, [data-feedback]"),
  ).toBeNull();
  expect(shadow.querySelector("canvas")).not.toBeNull();
  expect(shadow.querySelector("button")?.textContent).toBe("Toggle");
  const selectors = Array.from(
    shadow.adoptedStyleSheets[0]?.cssRules ?? [],
    (rule) => (rule as CSSStyleRule).selectorText,
  );
  expect(selectors).toEqual([":host", ':host([data-theme="dark"])']);
  expect(s.drawImage).toHaveBeenCalledWith(
    s.root.querySelector("canvas"),
    0,
    0,
  );
  expect(s.animate).toHaveBeenCalledWith(
    [{ "--theme-radius": "0px" }, { "--theme-radius": "502px" }],
    expect.objectContaining({ duration: 420 }),
  );
  s.animations[0]?.finish();
  await Promise.resolve();
  expect(copy.isConnected).toBe(false);
  expect(s.root.querySelector("input")).not.toBeNull();
  expect(s.root.querySelector(".confetti")).not.toBeNull();
});

it("keeps only the latest snapshot during rapid switches and cancels it on teardown", async ({
  onTestFinished,
}) => {
  const s = scene();
  onTestFinished(s.restore);
  s.reveal();
  document.documentElement.dataset.theme = "light";
  s.reveal();
  await Promise.resolve();
  expect(s.animations[0]?.cancel).toHaveBeenCalledOnce();
  expect(document.querySelectorAll(".theme-snapshot")).toHaveLength(1);
  expect(s.root.nextElementSibling?.getAttribute("data-theme")).toBe("light");
  s.controller.abort();
  expect(s.animations[1]?.cancel).toHaveBeenCalledOnce();
  expect(s.root.nextElementSibling).toBeNull();
});

it("skips animation for reduced motion", ({ onTestFinished }) => {
  const s = scene(true);
  onTestFinished(s.restore);
  s.reveal();
  expect(s.drawImage).not.toHaveBeenCalled();
  expect(s.animate).not.toHaveBeenCalled();
  expect(s.root.nextElementSibling).toBeNull();
});

it("removes a partially mounted snapshot if animation startup fails", ({
  onTestFinished,
}) => {
  const s = scene();
  onTestFinished(s.restore);
  s.animate.mockImplementationOnce(() => {
    throw Error("animation unavailable");
  });
  expect(s.reveal).not.toThrow();
  expect(s.animate).toHaveBeenCalledOnce();
  expect(s.root.nextElementSibling).toBeNull();
});
