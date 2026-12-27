// @vitest-environment happy-dom
import { runInNewContext } from "node:vm";
import { afterEach, describe, expect, it, vi } from "vitest";
import type { EditorDrawRequest, EditorDrawResult } from "../shared/types.ts";
import { drawInPage } from "./transaction.ts";
import { type PageFixture, pageFixture } from "./transaction-fixture.ts";

afterEach(() => {
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
});

it.each(["success", "rollback"] as const)(
  "keeps reminder lookup outside the %s transaction",
  (outcome) => {
    const f = pageFixture();
    const lookup = vi
      .spyOn(document, "querySelectorAll")
      .mockImplementation(() => {
        throw new Error("Page lookup failed");
      });
    if (outcome === "rollback")
      f.canvasVm.cPush.mockImplementation(() => {
        throw new Error("push failed");
      });
    const result = drawInPage({
      ...f.request,
      reminder: { language: "en", save: "Save", canvas: "Drawn" },
    });
    if (outcome === "success") {
      expect(lookup).toHaveBeenCalledOnce();
      expect(result.status).toBe("applied");
      expect(f.context.putImageData).toHaveBeenCalledOnce();
      expect(f.presetsVm.cStep).toBe(1);
      expect(f.history).toHaveLength(2);
    } else {
      expect(lookup).not.toHaveBeenCalled();
      expect(result.status).toBe("draw-failed-rolled-back");
      expect(f.history).toHaveLength(1);
    }
    expect(f.presetsVm.saveAvatar).not.toHaveBeenCalled();
  },
);

it.each(["button", "input"] as const)(
  "anchors to a visible Save %s and falls back when its label changes",
  (tag) => {
    const f = pageFixture();
    const save = document.createElement(tag);
    save.type = "button";
    save.setAttribute("aria-label", "Save");
    const label = (text: string) => {
      if (save instanceof HTMLInputElement) save.value = text;
      else save.textContent = text;
    };
    label(" Save ");
    document.body.append(save);
    const click = vi.fn();
    save.addEventListener("click", click);
    // Happy DOM has no layout. Keep the control, text and reminder DOM real.
    vi.spyOn(document.documentElement, "clientWidth", "get").mockReturnValue(
      800,
    );
    vi.spyOn(document.documentElement, "clientHeight", "get").mockReturnValue(
      600,
    );
    vi.spyOn(document, "elementFromPoint").mockReturnValue(save);
    vi.spyOn(HTMLElement.prototype, "getBoundingClientRect").mockImplementation(
      function (this: HTMLElement) {
        if (this === f.canvas) return new DOMRect(60, 60, 200, 200);
        if (this === save) return new DOMRect(600, 400, 80, 32);
        return new DOMRect(0, 0, 160, 32);
      },
    );
    try {
      const result = drawInPage({
        ...f.request,
        reminder: { language: "en", save: "Click Save", canvas: "Drawn" },
      });
      expect(result.status).toBe("applied");
      const hint = document.getElementById(f.request.contract.reminderId);
      expect(hint?.shadowRoot?.textContent).toBe("Click Save");
      expect(hint?.shadowRoot?.querySelector("[data-arrow]")).toBeTruthy();
      label("Cancel");
      window.dispatchEvent(new Event("resize"));
      expect(hint?.shadowRoot?.textContent).toBe("Drawn");
      expect(hint?.shadowRoot?.querySelector("[data-arrow]")).toBeNull();
      expect(click).not.toHaveBeenCalled();
      expect(f.presetsVm.saveAvatar).not.toHaveBeenCalled();
    } finally {
      window.dispatchEvent(new Event("pagehide"));
    }
  },
);

it("clears a successful Draw reminder if the next edit cannot roll back", () => {
  const f = pageFixture();
  const request: EditorDrawRequest = {
    ...f.request,
    reminder: { language: "en", save: "Save", canvas: "Drawn" },
  };
  const reminder = () => document.getElementById(request.contract.reminderId);
  expect(drawInPage(request)).toEqual({ status: "applied" });
  expect(reminder()).not.toBeNull();
  const lookup = vi.spyOn(document, "querySelectorAll");
  f.context.putImageData.mockImplementation(() => {
    f.pixels[0] = 99;
    throw new Error("partial canvas write");
  });
  expect(drawInPage(request)).toEqual({ status: "rollback-failed" });
  expect(reminder()).toBeNull();
  expect(lookup).not.toHaveBeenCalled();
  expect(f.presetsVm.saveAvatar).not.toHaveBeenCalled();
});

function expectUntouched(f: PageFixture, before: Uint8ClampedArray) {
  if (typeof f.context.putImageData === "function")
    expect(f.context.putImageData).not.toHaveBeenCalled();
  expect(f.splice).not.toHaveBeenCalled();
  if (typeof f.canvasVm.cPush === "function")
    expect(f.canvasVm.cPush).not.toHaveBeenCalled();
  expect(f.gridContext.putImageData).not.toHaveBeenCalled();
  if (typeof f.presetsVm.saveAvatar === "function")
    expect(f.presetsVm.saveAvatar).not.toHaveBeenCalled();
  expect(f.pixels.every((value, index) => value === before[index])).toBe(true);
}

const missingContracts: [string, (f: PageFixture) => void][] = [
  ["avatar canvas missing", (f) => f.canvas.remove()],
  [
    "avatar canvas wrong type",
    (f) => (f.canvas.outerHTML = '<div id="avatarCanvas"></div>'),
  ],
  ["grid canvas missing", (f) => f.grid.remove()],
  [
    "grid canvas wrong type",
    (f) => (f.grid.outerHTML = '<div id="gridCanvas"></div>'),
  ],
  ["avatar width", (f) => (f.canvas.width = 199)],
  ["avatar height", (f) => (f.canvas.height = 201)],
  ["grid width", (f) => (f.grid.width = 100)],
  ["grid height", (f) => (f.grid.height = 100)],
  [
    "avatar context",
    (f) => Object.defineProperty(f.canvas, "getContext", { value: () => null }),
  ],
  [
    "grid context",
    (f) => Object.defineProperty(f.grid, "getContext", { value: () => null }),
  ],
  ["registry", () => vi.stubGlobal("_define", undefined)],
  ["modules", (f) => Reflect.deleteProperty(f.registry, "modules")],
  [
    "view model module",
    (f) => Reflect.deleteProperty(f.registry.modules, "can-view-model"),
  ],
  [
    "view model not a function",
    (f) => Reflect.set(f.registry.modules, "can-view-model", {}),
  ],
  ["canvas component", () => document.querySelector("avatar-canvas")?.remove()],
  [
    "presets component",
    () => document.querySelector("avatar-presets")?.remove(),
  ],
  ["canvas VM", (f) => f.viewModel.mockReturnValueOnce(undefined as never)],
  [
    "presets VM",
    (f) =>
      f.viewModel.mockImplementation((element) =>
        element.localName === "avatar-canvas"
          ? f.canvasVm
          : (undefined as never),
      ),
  ],
  [
    "VM getter throws",
    (f) =>
      f.viewModel.mockImplementation(() => {
        throw Error("private error");
      }),
  ],
  ["canvas history", (f) => Reflect.deleteProperty(f.canvasVm, "cPushArray")],
  ["presets history", (f) => Reflect.deleteProperty(f.presetsVm, "cPushArray")],
  [
    "different history objects",
    (f) => (f.presetsVm.cPushArray = [...f.history]),
  ],
  [
    "history splice missing",
    (f) => Reflect.set(f.history, "splice", undefined),
  ],
  ["frozen history", (f) => Object.freeze(f.history)],
  ["sealed history", (f) => Object.seal(f.history)],
  ["non-extensible history", (f) => Object.preventExtensions(f.history)],
  [
    "ImageData allocation aliases snapshot",
    (f) => {
      const shared = { width: 200, height: 200, data: f.pixels.slice() };
      f.context.getImageData.mockReturnValue(shared);
      f.context.createImageData.mockReturnValue(shared);
    },
  ],
  [
    "non-configurable history entry",
    (f) => Object.defineProperty(f.history, "0", { configurable: false }),
  ],
  [
    "getImageData missing",
    (f) => Reflect.set(f.context, "getImageData", undefined),
  ],
  [
    "putImageData missing",
    (f) => Reflect.set(f.context, "putImageData", undefined),
  ],
  [
    "createImageData missing",
    (f) => Reflect.set(f.context, "createImageData", undefined),
  ],
  [
    "toDataURL missing",
    (f) => Object.defineProperty(f.canvas, "toDataURL", { value: undefined }),
  ],
  [
    "new ImageData incomplete",
    (f) =>
      f.context.createImageData.mockReturnValue({
        width: 200,
        height: 200,
        data: new Uint8ClampedArray(4),
      }),
  ],
  [
    "new ImageData throws",
    (f) =>
      f.context.createImageData.mockImplementation(() => {
        throw Error("allocation failed");
      }),
  ],
  [
    "read-only history length",
    (f) => Object.defineProperty(f.history, "length", { writable: false }),
  ],
  [
    "read-only history entry",
    (f) => Object.defineProperty(f.history, "0", { writable: false }),
  ],
  [
    "empty history",
    (f) => {
      f.history.length = 0;
    },
  ],
  ["non-string history entry", (f) => Reflect.set(f.history, "0", 5)],
  ["invalid history image", (f) => (f.history[0] = "bad data")],
  ["missing cPush", (f) => Reflect.deleteProperty(f.canvasVm, "cPush")],
  [
    "missing Save method",
    (f) => Reflect.deleteProperty(f.presetsVm, "saveAvatar"),
  ],
  ["canvas step missing", (f) => Reflect.deleteProperty(f.canvasVm, "cStep")],
  ["presets step missing", (f) => Reflect.deleteProperty(f.presetsVm, "cStep")],
  ["negative step", (f) => (f.canvasVm.cStep = -1)],
  ["fractional step", (f) => (f.canvasVm.cStep = 0.5)],
  ["NaN step", (f) => (f.canvasVm.cStep = Number.NaN)],
  ["infinite step", (f) => (f.presetsVm.cStep = Infinity)],
  ["out-of-range step", (f) => (f.presetsVm.cStep = 1)],
  [
    "read-only canvas step",
    (f) => Object.defineProperty(f.canvasVm, "cStep", { writable: false }),
  ],
  [
    "read-only presets step",
    (f) => Object.defineProperty(f.presetsVm, "cStep", { get: () => 0 }),
  ],
  [
    "snapshot throws",
    (f) =>
      f.context.getImageData.mockImplementation(() => {
        throw Error("tainted");
      }),
  ],
  [
    "snapshot incomplete",
    (f) =>
      f.context.getImageData.mockReturnValue({
        width: 200,
        height: 200,
        data: new Uint8ClampedArray(4),
      }),
  ],
];

describe("MAIN-world transaction preflight", () => {
  it.each([0, 4])(
    "rejects distinct image views sharing backing storage before filling (offset=%s)",
    (offset) => {
      const f = pageFixture();
      const previous = f.pixels.slice();
      const buffer = new ArrayBuffer(160_000 + offset);
      const snapshot = new Uint8ClampedArray(buffer, 0, 160_000);
      snapshot.set(previous);
      f.context.getImageData.mockReturnValueOnce({
        width: 200,
        height: 200,
        data: snapshot,
      });
      f.context.createImageData.mockReturnValue({
        width: 200,
        height: 200,
        data: new Uint8ClampedArray(buffer, offset, 160_000),
      });
      expect(drawInPage(f.request)).toEqual({ status: "contract-mismatch" });
      expectUntouched(f, previous);
      expect(snapshot.every((value, index) => value === previous[index])).toBe(
        true,
      );
      expect(f.canvasVm.cStep).toBe(0);
      expect(f.presetsVm.cStep).toBe(0);
    },
  );
  it.each(missingContracts)(
    "fails closed with zero writes: %s",
    (_name, alter) => {
      const f = pageFixture();
      const before = f.pixels.slice();
      alter(f);
      expect(drawInPage(f.request)).toEqual({ status: "contract-mismatch" });
      expectUntouched(f, before);
    },
  );
  it.each([
    "http://www.minecraftskins.com/avatar-maker/",
    "https://www.minecraftskins.com:444/avatar-maker/",
    "https://www.minecraftskins.com/skin-editor/",
  ])("rejects navigation at the point of injection: %s", (url) => {
    const f = pageFixture();
    vi.stubGlobal("location", { href: url });
    expect(drawInPage(f.request)).toEqual({ status: "unsupported-page" });
    expectUntouched(f, f.pixels.slice());
  });
  it.each(
    [
      [],
      Array(64),
      Array(64).fill([1, 2, 3]),
      Array(64).fill([1, 2, 3, 256]),
      Array(64).fill([1, 2, 3, 0.5]),
      Array(64).fill(new Uint8Array([1, 2, 3, 4])),
    ].map((pixels) => ({ pixels })),
  )("rejects malformed injected pixels before writes", ({ pixels }) => {
    const f = pageFixture();
    expect(drawInPage({ ...f.request, pixels } as EditorDrawRequest)).toEqual({
      status: "contract-mismatch",
    });
    expectUntouched(f, f.pixels.slice());
  });
});

describe("MAIN-world draw and native history", () => {
  it("accepts a callable CanJS module registry with a modules property", () => {
    const f = pageFixture();
    const registry = Object.assign(() => undefined, {
      modules: f.registry.modules,
    });
    vi.stubGlobal("_define", registry);

    expect(drawInPage(f.request)).toEqual({ status: "applied" });
    expect(f.history).toHaveLength(2);
    expect(f.canvasVm.cStep).toBe(1);
    expect(f.presetsVm.cStep).toBe(1);
  });
  it("copies every RGBA byte into exactly 64 uniform 25-square blocks, including partial alpha", () => {
    const f = pageFixture();
    const query = vi.spyOn(document, "querySelector");
    const fetch = vi.fn(() => {
      throw Error("Network is forbidden");
    });
    vi.stubGlobal("fetch", fetch);
    const initial = f.history[0];
    expect(drawInPage(f.request)).toEqual({ status: "applied" });
    for (let y = 0; y < 200; y++) {
      for (let x = 0; x < 200; x++) {
        const logical = Math.floor(y / 25) * 8 + Math.floor(x / 25);
        const offset = (y * 200 + x) * 4;
        expect(Array.from(f.pixels.slice(offset, offset + 4))).toEqual([
          logical,
          255 - logical,
          (logical * 3) % 256,
          logical % 2 ? 128 : 255,
        ]);
      }
    }
    expect(f.context.putImageData).toHaveBeenCalledTimes(1);
    expect(f.context.putImageData).toHaveBeenCalledWith(
      expect.objectContaining({ width: 200, height: 200 }),
      0,
      0,
    );
    expect(f.canvasVm.cPush).toHaveBeenCalledTimes(1);
    expect(f.splice).toHaveBeenCalledTimes(1);
    expect(f.history).toEqual([initial, f.canvas.toDataURL("image/png", 1)]);
    expect(f.canvasVm.cStep).toBe(1);
    expect(f.presetsVm.cStep).toBe(1);
    expect(f.canvasVm.cPushArray).toBe(f.presetsVm.cPushArray);
    expect(f.gridContext.putImageData).not.toHaveBeenCalled();
    expect(f.presetsVm.saveAvatar).not.toHaveBeenCalled();
    expect(fetch).not.toHaveBeenCalled();
    expect(query.mock.calls.map(([selector]) => selector)).toEqual([
      "#avatarCanvas",
      "#gridCanvas",
      "avatar-canvas",
      "avatar-presets",
    ]);
  });
  it("forces a next entry for identical-current input to satisfy native Save", () => {
    const f = pageFixture();
    f.request.pixels.forEach((pixel, index) => {
      for (let y = 0; y < 25; y++)
        for (let x = 0; x < 25; x++) {
          f.pixels.set(
            pixel,
            ((Math.floor(index / 8) * 25 + y) * 200 + (index % 8) * 25 + x) * 4,
          );
        }
    });
    f.history[0] = f.canvas.toDataURL();
    expect(drawInPage(f.request)).toEqual({ status: "applied" });
    expect(f.history).toEqual([f.history[0], f.history[0]]);
    expect(f.splice).toHaveBeenCalledTimes(1);
    expect(f.canvasVm.cStep).toBe(1);
    expect(f.presetsVm.cStep).toBe(1);
  });
  it.each([false, true])(
    "truncates redo after Undo (identical=%s)",
    (identical) => {
      const f = pageFixture();
      if (identical) {
        expect(drawInPage(f.request)).toEqual({ status: "applied" });
        f.history[0] = f.history[1] as string;
      }
      f.history.splice(
        1,
        f.history.length,
        "data:image/png;base64,cmVkbw==",
        "data:image/png;base64,c3RhbGU=",
      );
      f.canvasVm.cStep = 0;
      f.presetsVm.cStep = 0;
      expect(drawInPage(f.request)).toEqual({ status: "applied" });
      expect(f.history).toHaveLength(2);
      expect(f.history[1]).toBe(f.canvas.toDataURL());
      expect(f.canvasVm.cStep).toBe(1);
      expect(f.presetsVm.cStep).toBe(1);
    },
  );
  it("supports a CanJS-style array-like shared list and inherited step setters", () => {
    const f = pageFixture();
    const list = { 0: f.history[0], length: 1, splice: Array.prototype.splice };
    Reflect.set(f.canvasVm, "cPushArray", list);
    Reflect.set(f.presetsVm, "cPushArray", list);
    let canvasStep = 0;
    let presetsStep = 0;
    Reflect.deleteProperty(f.canvasVm, "cStep");
    Reflect.deleteProperty(f.presetsVm, "cStep");
    Object.setPrototypeOf(f.canvasVm, {
      get cStep() {
        return canvasStep;
      },
      set cStep(value) {
        canvasStep = value;
      },
    });
    Object.setPrototypeOf(f.presetsVm, {
      get cStep() {
        return presetsStep;
      },
      set cStep(value) {
        presetsStep = value;
      },
    });
    f.canvasVm.cPush.mockImplementation(() => {
      Array.prototype.splice.call(list, 1, list.length, f.canvas.toDataURL());
      f.canvasVm.cStep++;
    });
    expect(drawInPage(f.request)).toEqual({ status: "applied" });
    expect(Array.from(list)).toEqual([f.history[0], f.canvas.toDataURL()]);
    expect(canvasStep).toBe(1);
    expect(presetsStep).toBe(1);
  });
  it("executes after serialization with no imported or captured runtime bindings", () => {
    const f = pageFixture();
    const standalone = runInNewContext(`(${drawInPage.toString()})`, {
      document,
      location,
      HTMLCanvasElement,
      URL,
      Uint8ClampedArray,
      _define: f.registry,
    }) as (request: EditorDrawRequest) => EditorDrawResult;
    expect(standalone(JSON.parse(JSON.stringify(f.request)))).toEqual({
      status: "applied",
    });
    expect(f.history).toHaveLength(2);
  });
});

describe("verified rollback", () => {
  it.each([
    { component: "canvas", identical: false },
    { component: "presets", identical: false },
    { component: "canvas", identical: true },
    { component: "presets", identical: true },
  ])(
    "restores the full prior history when $component step assignment corrupts a prior entry (identical=$identical)",
    ({ component, identical }) => {
      const f = pageFixture();
      if (identical)
        expect(drawInPage(f.request)).toEqual({ status: "applied" });
      f.history.splice(
        0,
        f.history.length,
        "data:image/png;base64,cHJpb3I=",
        f.canvas.toDataURL(),
        "data:image/png;base64,cmVkbw==",
      );
      f.canvasVm.cStep = 1;
      f.presetsVm.cStep = 1;
      const originalHistory = [...f.history];
      const originalPixels = f.pixels.slice();
      const vm = component === "canvas" ? f.canvasVm : f.presetsVm;
      let step = 1;
      Object.defineProperty(vm, "cStep", {
        get: () => step,
        set: (value: number) => {
          step = value;
          if (value === 2) f.history[0] = "data:image/png;base64,Y29ycnVwdA==";
        },
      });
      expect(drawInPage(f.request)).toEqual({
        status: "draw-failed-rolled-back",
      });
      expect(f.history).toEqual(originalHistory);
      expect(
        f.pixels.every((value, index) => value === originalPixels[index]),
      ).toBe(true);
      expect(f.canvasVm.cStep).toBe(1);
      expect(f.presetsVm.cStep).toBe(1);
      expect(f.canvasVm.cPushArray).toBe(f.history);
      expect(f.presetsVm.cPushArray).toBe(f.history);
      expect(f.gridContext.putImageData).not.toHaveBeenCalled();
      expect(f.presetsVm.saveAvatar).not.toHaveBeenCalled();
    },
  );
  it.each(["canvas", "presets"])(
    "reports rollback-failed when restoring the %s step corrupts restored history",
    (component) => {
      const f = pageFixture();
      const previous = f.pixels.slice();
      const vm = component === "canvas" ? f.canvasVm : f.presetsVm;
      Object.defineProperty(vm, "cStep", {
        get: () => 0,
        set: () => {
          f.history[0] = "data:image/png;base64,Y29ycnVwdA==";
        },
      });
      f.canvasVm.cPush.mockImplementation(() => {
        throw Error("trigger rollback");
      });
      expect(drawInPage(f.request)).toEqual({ status: "rollback-failed" });
      expect(f.history[0]).toBe("data:image/png;base64,Y29ycnVwdA==");
      expect(f.pixels.every((value, index) => value === previous[index])).toBe(
        true,
      );
      expect(f.gridContext.putImageData).not.toHaveBeenCalled();
      expect(f.presetsVm.saveAvatar).not.toHaveBeenCalled();
    },
  );
  it.each([
    "cPush throws",
    "pixel mismatch",
    "wrong native history",
    "replaced history",
    "wrong canvas URL",
    "ignored step setter",
    "putImageData throws",
    "mutated ImageData argument",
    "mutated earlier history",
    "native no-op on changed image",
    "native step jumps",
    "current data URL throws",
    "post-write data URL changes",
  ])("restores complete prior state after %s", (failure) => {
    const f = pageFixture();
    f.history.push("data:image/png;base64,cmVkbw==");
    const previous = f.pixels.slice();
    const history = [...f.history];
    if (failure === "cPush throws")
      f.canvasVm.cPush.mockImplementation(() => {
        throw Error("secret");
      });
    if (failure === "pixel mismatch")
      f.context.putImageData.mockImplementationOnce((data) => {
        f.pixels.set(data.data);
        f.pixels[159_999] = 42;
      });
    if (failure === "wrong native history")
      f.canvasVm.cPush.mockImplementation(() => {
        f.history.splice(1, 2, "data:image/png;base64,YmFk");
        f.canvasVm.cStep = 1;
      });
    if (failure === "replaced history")
      f.canvasVm.cPush.mockImplementation(() => {
        f.canvasVm.cPushArray = [...f.history];
      });
    if (failure === "wrong canvas URL")
      vi.mocked(f.canvas.toDataURL)
        .mockReturnValueOnce("data:image/png;base64,b25l")
        .mockReturnValueOnce("data:image/png;base64,dHdv");
    if (failure === "ignored step setter")
      Object.defineProperty(f.presetsVm, "cStep", {
        get: () => 0,
        set: () => undefined,
      });
    if (failure === "putImageData throws")
      f.context.putImageData.mockImplementationOnce(() => {
        f.pixels[0] = 99;
        throw Error("partial");
      });
    if (failure === "mutated ImageData argument")
      f.context.putImageData.mockImplementationOnce((data) => {
        data.data[0] = 99;
        f.pixels.set(data.data);
      });
    if (failure === "mutated earlier history")
      f.canvasVm.cPush.mockImplementation(() => {
        f.history.splice(
          0,
          2,
          "data:image/png;base64,YmFk",
          f.canvas.toDataURL(),
        );
        f.canvasVm.cStep = 1;
      });
    if (failure === "native no-op on changed image")
      f.canvasVm.cPush.mockImplementation(() => undefined);
    if (failure === "native step jumps")
      f.canvasVm.cPush.mockImplementation(() => {
        f.history.push(f.canvas.toDataURL());
        f.canvasVm.cStep = 3;
      });
    if (failure === "current data URL throws")
      vi.mocked(f.canvas.toDataURL).mockImplementationOnce(() => {
        throw Error("serialization failed");
      });
    if (failure === "post-write data URL changes") {
      const actual = vi
        .mocked(f.canvas.toDataURL)
        .getMockImplementation() as () => string;
      let calls = 0;
      vi.mocked(f.canvas.toDataURL).mockImplementation(() =>
        ++calls === 3 ? "data:image/png;base64,YmFk" : actual(),
      );
    }
    expect(drawInPage(f.request)).toEqual({
      status: "draw-failed-rolled-back",
    });
    expect(f.pixels.every((value, index) => value === previous[index])).toBe(
      true,
    );
    expect(f.history).toEqual(history);
    expect(f.canvasVm.cStep).toBe(0);
    expect(f.presetsVm.cStep).toBe(0);
    expect(f.canvasVm.cPushArray).toBe(f.history);
    expect(f.presetsVm.cPushArray).toBe(f.history);
    expect(f.gridContext.putImageData).not.toHaveBeenCalled();
    expect(f.presetsVm.saveAvatar).not.toHaveBeenCalled();
  });
  it.each([
    "pixel restoration",
    "history restoration",
    "step restoration",
    "snapshot verification",
    "mutated rollback ImageData",
  ])("reports rollback-failed when %s cannot be verified", (failure) => {
    const f = pageFixture();
    if (failure === "pixel restoration")
      f.context.putImageData.mockImplementation(() => {
        f.pixels.fill(99);
        throw Error("broken");
      });
    if (failure === "history restoration")
      f.canvasVm.cPush.mockImplementation(() => {
        f.history.push("data:image/png;base64,YnJva2Vu");
        Object.freeze(f.history);
        throw Error("broken");
      });
    if (failure === "step restoration")
      f.canvasVm.cPush.mockImplementation(() => {
        Object.defineProperty(f.canvasVm, "cStep", {
          value: 1,
          writable: false,
        });
        throw Error("broken");
      });
    if (failure === "snapshot verification") {
      f.canvasVm.cPush.mockImplementation(() => {
        throw Error("broken");
      });
      f.context.getImageData
        .mockImplementationOnce(() => ({
          width: 200,
          height: 200,
          data: f.pixels.slice(),
        }))
        .mockImplementation(() => {
          throw Error("broken");
        });
    }
    if (failure === "mutated rollback ImageData") {
      f.canvasVm.cPush.mockImplementation(() => {
        throw Error("broken");
      });
      f.context.putImageData
        .mockImplementationOnce((data) => {
          f.pixels.set(data.data);
        })
        .mockImplementationOnce((data) => {
          data.data[0] = 99;
          f.pixels.set(data.data);
        });
    }
    expect(drawInPage(f.request)).toEqual({ status: "rollback-failed" });
    expect(f.presetsVm.saveAvatar).not.toHaveBeenCalled();
    expect(f.gridContext.putImageData).not.toHaveBeenCalled();
  });
});
