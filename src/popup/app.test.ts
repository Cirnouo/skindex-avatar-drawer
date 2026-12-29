// @vitest-environment happy-dom
import { afterEach, describe, expect, it, vi } from "vitest";
import { translate } from "../i18n/catalogs.ts";
import {
  createPreferenceStore,
  type SyncStorage,
} from "../preferences/store.ts";
import { APP_VERSION, TARGET_URL } from "../shared/constants.ts";
import type {
  AppErrorCode,
  AvatarMatrix,
  EditorDrawResult,
} from "../shared/types.ts";
import type { ConversionResult } from "../skin-conversion/result.ts";
import {
  createEditorAdapter,
  type EditorBrowser,
  type EditorOperation,
} from "../skindex-editor/adapter.ts";
import { mountPopup } from "./app.ts";

const matrix = Array.from({ length: 8 }, () =>
  Array(8).fill("#227766FF"),
) as unknown as AvatarMatrix;
const file = () =>
  new File([new Uint8Array(80)], "skin.png", { type: "image/png" });
const cleanups: (() => void)[] = [];
// Happy DOM's DragEvent constructor does not populate dataTransfer.
function dropEvent(dataTransfer: DataTransfer, type = "drop") {
  const event = new DragEvent(type, { bubbles: true, cancelable: true });
  Object.defineProperty(event, "dataTransfer", { value: dataTransfer });
  return event;
}
afterEach(() => {
  for (const cleanup of cleanups.splice(0)) cleanup();
  document.body.replaceChildren();
  vi.useRealTimers();
  vi.restoreAllMocks();
});

function deferred<T>() {
  let resolve!: (value: T) => void;
  const promise = new Promise<T>((done) => {
    resolve = done;
  });
  return { promise, resolve };
}

function setup(
  options: {
    target?: boolean;
    browserLanguage?: string;
    stored?: Record<string, unknown>;
    readFails?: boolean;
    writeFails?: boolean;
    loadResult?: Promise<Record<string, unknown>>;
  } = {},
) {
  const root = document.createElement("main");
  document.body.append(root);
  // Happy DOM has no raster backend. Keep the real DOM/view and replace only
  // the native canvas boundary; Chromium E2E checks the actual pixel buffer.
  const rasterWrites: {
    bytes: number[];
    width: number;
    height: number;
    x: number;
    y: number;
  }[] = [];
  const nativeContext = {
    save: vi.fn(),
    restore: vi.fn(),
    clearRect: vi.fn(),
    setTransform: vi.fn(),
    rotate: vi.fn(),
    translate: vi.fn(),
    scale: vi.fn(),
    beginPath: vi.fn(),
    arc: vi.fn(),
    fill: vi.fn(),
    fillRect: vi.fn(),
    imageSmoothingEnabled: true,
    getContextAttributes() {
      return { colorType: "float16", colorSpace: "srgb" };
    },
    createImageData(width: number, height: number) {
      return {
        width,
        height,
        data: new Uint8ClampedArray(width * height * 4),
        colorSpace: "srgb",
      } as ImageData;
    },
    putImageData(image: ImageData, x: number, y: number) {
      rasterWrites.push({
        bytes: Array.from(image.data),
        width: image.width,
        height: image.height,
        x,
        y,
      });
    },
  };
  const canvasBoundary = vi
    .spyOn(HTMLCanvasElement.prototype, "getContext")
    .mockReturnValue(nativeContext as unknown as CanvasRenderingContext2D);
  const storage: SyncStorage = {
    async get() {
      if (options.readFails) throw new Error("private error");
      return options.loadResult ?? options.stored ?? {};
    },
    async set() {
      if (options.writeFails) throw new Error("private error");
    },
  };
  const preferences = createPreferenceStore(storage);
  const convert = vi
    .fn<(file: File) => Promise<ConversionResult<AvatarMatrix>>>()
    .mockResolvedValue({ ok: true, value: matrix });
  const editor = {
    checkTarget: vi
      .fn<() => Promise<EditorOperation<boolean>>>()
      .mockResolvedValue({ ok: true, value: options.target ?? true }),
    draw: vi
      .fn<(matrix: unknown) => Promise<EditorOperation<EditorDrawResult>>>()
      .mockResolvedValue({ ok: true, value: { status: "applied" } }),
  };
  const media = { matches: false };
  const matchMedia = vi.fn(() => media);
  const openEditor = vi.fn(async () => {});
  const app = mountPopup(root, {
    openEditor,
    preferences,
    convert,
    editor,
    getBrowserLanguage: () => options.browserLanguage ?? "en-US",
    matchMedia,
  });
  cleanups.push(app.dispose);
  const get = <T extends HTMLElement = HTMLElement>(selector: string) => {
    const element = root.querySelector<T>(selector);
    if (!element) throw new Error(`Missing ${selector}`);
    return element;
  };
  async function choose(value = file()) {
    const input = get<HTMLInputElement>("#skin-file");
    const files = new DataTransfer();
    files.items.add(value);
    input.files = files.files;
    input.dispatchEvent(new Event("change", { bubbles: true }));
    await vi.waitFor(() => expect(root.dataset.state).not.toBe("decoding"));
  }
  return {
    root,
    openEditor,
    app,
    get,
    choose,
    preferences,
    convert,
    editor,
    media,
    matchMedia,
    nativeContext,
    canvasBoundary,
    rasterWrites,
  };
}

describe("popup composition", () => {
  it("offers only replacement and Draw for a ready face", async () => {
    const h = setup();
    await h.app.ready;
    await h.choose();
    expect(h.get("#replace").hidden).toBe(false);
    expect(h.get("#draw").hidden).toBe(false);
    expect(h.root.querySelector("#download, dialog, [download]")).toBeNull();
  });

  it("guides visitors to reopen the extension without a mask or file access", async () => {
    const h = setup({ target: false, browserLanguage: "zh-CN" });
    await h.app.ready;
    expect(h.root.querySelector("#unavailable, .prompt")).toBeNull();
    expect(h.get("#intro").hidden).toBe(false);
    expect(h.get("#choose").hidden).toBe(true);
    expect(h.get("#target-address").textContent).toBe(
      "打开 Skindex Avatar Maker",
    );
    const hint = h.get("#requirements");
    expect(hint.textContent).toBe("进入后，再次打开本扩展，选择皮肤并绘制");
    expect(hint.childElementCount).toBe(0);
    vi.useFakeTimers();
    const data = new DataTransfer();
    Object.defineProperty(data, "types", { value: ["Files"] });
    const read = vi.fn(() => {
      throw new Error("Unexpected file access");
    });
    Object.defineProperty(data, "files", { get: read });
    const drag = (type: string) => h.root.dispatchEvent(dropEvent(data, type));
    drag("dragenter");
    expect(h.get("#drop-overlay").hidden).toBe(true);
    expect(h.root.dataset.fileDrag).toBe("over");
    expect(h.get("#web-notice").textContent).toContain(
      "请先进入编辑器，再打开本扩展拖入皮肤",
    );
    expect(hint.getAttribute("aria-hidden")).toBe("true");
    drag("dragleave");
    expect(h.get("#web-notice").hidden).toBe(true);
    drag("dragover");
    drag("drop");
    expect(h.root.dataset.fileDrag).toBe("released");
    vi.advanceTimersByTime(2200);
    expect(h.get("#web-notice").hidden).toBe(false);
    vi.advanceTimersByTime(100);
    expect(h.get("#web-notice").hidden).toBe(true);
    expect(hint.hasAttribute("aria-hidden")).toBe(false);
    expect(read).not.toHaveBeenCalled();
    expect(h.openEditor).not.toHaveBeenCalled();
    expect(h.convert).not.toHaveBeenCalled();
    expect(h.editor.draw).not.toHaveBeenCalled();
  });

  it("cancels the entry hint on Escape, another drag or disposal", async () => {
    const h = setup({ target: false });
    await h.app.ready;
    vi.useFakeTimers();
    const data = new DataTransfer();
    const notice = h.get("#web-notice");
    const drag = (type: string) => h.root.dispatchEvent(dropEvent(data, type));
    data.setData("text/plain", "ignore");
    drag("dragover");
    drag("drop");
    expect(notice.hidden).toBe(true);
    data.items.add(file());
    drag("dragenter");
    h.get("#target-address").dispatchEvent(dropEvent(data, "dragenter"));
    drag("dragleave");
    expect(notice.hidden).toBe(false);
    document.dispatchEvent(new KeyboardEvent("keydown", { key: "Escape" }));
    expect(notice.hidden).toBe(true);
    drag("drop");
    document.dispatchEvent(new Event("dragend"));
    expect(notice.hidden).toBe(false);
    drag("dragenter");
    vi.advanceTimersByTime(3000);
    expect(notice.hidden).toBe(false);
    await h.preferences.setLanguage("ja");
    expect(h.get("#status").textContent).toBe(translate("ja", "page.dropHint"));
    drag("drop");
    h.app.dispose();
    expect(vi.getTimerCount()).toBe(0);
  });
  it("shows the installed version even when the editor is unavailable", async () => {
    for (const target of [true, false]) {
      const h = setup({ target });
      await h.app.ready;
      expect(h.get("header .version").textContent).toBe(`v${APP_VERSION}`);
      await h.preferences.setLanguage("zh-CN");
      expect(h.get("header .version").textContent).toBe(`v${APP_VERSION}`);
    }
  });
  it("navigates the language list without committing until an explicit choice", async () => {
    const h = setup({ target: false });
    await h.app.ready;
    const button = h.get<HTMLButtonElement>("#language");
    const key = (key: string) =>
      button.dispatchEvent(
        new KeyboardEvent("keydown", { key, bubbles: true, cancelable: true }),
      );
    button.focus();
    button.click();
    expect(button.getAttribute("aria-expanded")).toBe("true");
    expect(h.get("#language-auto").getAttribute("aria-selected")).toBe("true");
    key("End");
    expect(button.getAttribute("aria-activedescendant")).toBe("language-ru");
    expect(h.preferences.getSnapshot().language).toBe("auto");
    key("Escape");
    expect(h.get("#language-list").hidden).toBe(true);
    expect(document.activeElement).toBe(button);
    key("ArrowDown");
    key("Home");
    key("ArrowDown");
    key("Enter");
    expect(document.documentElement.lang).toBe("zh-CN");
    expect(button.value).toBe("zh-CN");
    key("E");
    key(" ");
    expect(button.value).toBe("en");
    button.click();
    key("ArrowUp");
    key("Tab");
    expect(button.getAttribute("aria-expanded")).toBe("false");
    expect(button.value).toBe("en");
    button.click();
    document.body.dispatchEvent(
      new PointerEvent("pointerdown", { bubbles: true }),
    );
    expect(h.get("#language-list").hidden).toBe(true);
    h.app.dispose();
    button.click();
    expect(h.get("#language-list").hidden).toBe(true);
  });
  it("shows the resolved automatic flag independently of the manual choice", async () => {
    const h = setup({ browserLanguage: "ja-JP", stored: { language: "ru" } });
    await h.app.ready;
    const symbol = () => h.get("#language-symbol").innerHTML;
    const option = (key: string) => h.get(`#language-${key} .flag`).outerHTML;
    expect(symbol()).toBe(option("ru"));
    expect(option("auto")).toBe(option("ja"));
    expect(h.root.querySelectorAll("#language-list .flag")).toHaveLength(7);
    h.get("#language").click();
    h.get("#language-auto").click();
    expect(h.preferences.getSnapshot().language).toBe("auto");
    expect(symbol()).toBe(option("ja"));
    expect(document.documentElement.lang).toBe("ja");
  });
  it("keeps one outlined day and night symbol across renders", async () => {
    const h = setup();
    await h.app.ready;
    const disc = h.get("#theme-symbol .disc");
    expect(h.get("#theme-symbol .rays")).toBeTruthy();
    h.get("#theme").click();
    await h.preferences.setLanguage("ru");
    expect(h.get("#theme-symbol .disc")).toBe(disc);
    expect(document.documentElement.dataset.theme).toBe("dark");
  });
  it("links swap and face hover but keeps a stationary replacement clear", async () => {
    const h = setup();
    await h.app.ready;
    await h.choose();
    const move = (target: string, pointerType: string) =>
      h
        .get(target)
        .dispatchEvent(
          new PointerEvent("pointermove", { bubbles: true, pointerType }),
        );
    const shown = () => h.get("#preview").classList.contains("show-cue");
    move(".swap", "touch");
    expect(shown()).toBe(false);
    move(".swap", "mouse");
    expect(shown()).toBe(true);
    h.get("#preview").dispatchEvent(new PointerEvent("pointerleave"));
    expect(shown()).toBe(true);
    h.get("#replace").dispatchEvent(new PointerEvent("pointercancel"));
    expect(shown()).toBe(false);
    move("#preview", "mouse");
    expect(shown()).toBe(true);
    const picker = vi.spyOn(h.get<HTMLInputElement>("#skin-file"), "click");
    h.get(".swap").click();
    expect(picker).toHaveBeenCalledOnce();
    await h.choose();
    expect(shown()).toBe(false);
  });
  it("uses the Taiwan flag for automatic Hant and keeps the manual value independent", async () => {
    const h = setup({
      browserLanguage: "zh_Hant_HK",
      stored: { language: "auto" },
    });
    await h.app.ready;
    const flag = (selector: string) => h.get(`${selector} .flag`).outerHTML;
    expect(flag("#language-symbol")).toBe(flag("#language-zh-TW"));
    expect(h.get("#language-zh-TW").textContent).toContain("繁體中文");
    h.get("#language").click();
    h.get("#language-zh-CN").click();
    expect(flag("#language-symbol")).toBe(flag("#language-zh-CN"));
    expect(flag("#language-auto")).toBe(flag("#language-zh-TW"));
  });
  it("pairs the Skindex wordmark with a localized, accessible full name", async () => {
    const h = setup({ browserLanguage: "zh-CN" });
    await h.app.ready;
    expect(h.get("h1 .wordmark").getAttribute("aria-hidden")).toBe("true");
    expect(h.root.querySelectorAll("header img")).toHaveLength(1);
    expect(h.get("header img").classList.contains("wordmark")).toBe(true);
    expect(h.get("h1 span").textContent).toBe("头像绘制助手");
    expect(h.get("h1").getAttribute("aria-label")).toBe("Skindex 头像绘制助手");
    await h.preferences.setLanguage("en");
    expect(document.title).toBe("Skindex Avatar Drawer");
    expect(h.get("h1").getAttribute("aria-label")).toBe(document.title);
    await h.preferences.setLanguage("ru");
    expect(document.title).toBe("Редактор аватаров Skindex");
  });
  it("keeps the preview through cancellation and live appearance changes", async () => {
    const h = setup();
    await h.app.ready;
    expect(h.get("h2").textContent).toBe("Draw a Skindex avatar");
    expect(h.root.querySelectorAll(".trio svg")).toHaveLength(3);
    expect(h.root.querySelectorAll('[role="option"]').length).toBe(7);
    expect(h.get("button#theme").getAttribute("aria-label")).toBe(
      translate("en", "theme.switchTo.dark"),
    );
    await h.choose();
    const input = h.get<HTMLInputElement>("#skin-file");
    const picker = vi.spyOn(input, "click");
    h.get<HTMLCanvasElement>("#avatar-preview").click();
    expect(picker).toHaveBeenCalledOnce();
    input.files = new DataTransfer().files;
    input.dispatchEvent(new Event("change"));
    await h.preferences.setLanguage("ru");
    await h.preferences.setTheme("dark");
    expect(h.get("#draw").textContent).toContain("На холст");
    expect(h.get("#preview").hidden).toBe(false);
    expect(h.rasterWrites).toHaveLength(1);
    expect(h.convert).toHaveBeenCalledOnce();
  });
  it("clears old pixels and presents actual dimensions in the preview slot", async () => {
    const h = setup();
    await h.app.ready;
    await h.choose();
    h.convert.mockResolvedValueOnce({
      ok: false,
      error: "invalid-dimensions",
      dimensions: { width: 64, height: 32 },
    });
    await h.choose();
    expect(h.get("#dimensions").textContent).toContain("64 × 32");
    expect(h.get("#error").textContent).toContain("64 × 64");
    expect(h.get("#draw").hidden).toBe(true);
    expect(h.get("#replace").hidden).toBe(false);
    h.get<HTMLButtonElement>("#draw").click();
    expect(h.editor.draw).not.toHaveBeenCalled();
  });
  it.each([
    ["applied", 2000],
    ["rollback-failed", 3000],
    ["draw-failed-rolled-back", 3000],
  ] as const)(
    "restores the same Draw button after %s at exactly %dms",
    async (status, delay) => {
      const h = setup();
      await h.app.ready;
      await h.choose();
      vi.useFakeTimers();
      const button = h.get<HTMLButtonElement>("#draw");
      h.editor.draw.mockResolvedValueOnce({ ok: true, value: { status } });
      button.click();
      await vi.advanceTimersByTimeAsync(delay - 1);
      expect(button.hidden).toBe(false);
      expect(button.getAttribute("aria-disabled")).toBe("true");
      expect(button.textContent).not.toContain("Draw on canvas");
      button.click();
      expect(h.editor.draw).toHaveBeenCalledOnce();
      await vi.advanceTimersByTimeAsync(1);
      expect(h.root.dataset.state).toBe("ready");
      expect(h.get("#draw")).toBe(button);
      expect(button.textContent).toContain("Draw on canvas");
      button.click();
      expect(h.editor.draw).toHaveBeenCalledTimes(2);
      h.app.dispose();
      expect(vi.getTimerCount()).toBe(0);
    },
  );
  it("checks eligibility before offering any file workflow and keeps unavailable settings usable", async () => {
    const h = setup({ target: false });
    expect(h.root.dataset.state).toBe("checking-page");
    expect(h.get("#workbench").inert).toBe(true);
    expect(h.get("#target-address").hidden).toBe(true);
    await h.app.ready;
    expect(h.root.dataset.state).toBe("unavailable");
    expect(document.activeElement).toBe(h.get("#page-heading"));
    expect(h.get("#target-address").tabIndex).toBe(0);
    expect(h.get("#workbench").inert).toBe(false);
    expect(h.get("#preview").hidden).toBe(true);
    expect(h.get("#draw").hidden).toBe(true);
    expect(h.get<HTMLButtonElement>("#language").disabled).toBe(false);
    expect(h.get<HTMLAnchorElement>("#target-address").href).toBe(TARGET_URL);
    const click = new MouseEvent("click", { bubbles: true, cancelable: true });
    h.get("#target-address").dispatchEvent(click);
    expect(click.defaultPrevented).toBe(true);
    expect(h.openEditor).not.toHaveBeenCalled();
    expect(h.get("#workbench").hidden).toBe(false);
    const data = new DataTransfer();
    data.items.add(file());
    h.get("#workbench").dispatchEvent(dropEvent(data, "dragenter"));
    expect(h.get("#drop-overlay").hidden).toBe(true);
    h.get("#workbench").dispatchEvent(dropEvent(data));
    expect(h.convert).not.toHaveBeenCalled();
    expect(h.get<HTMLInputElement>("#skin-file").disabled).toBe(true);
    expect(h.get("#page-note").hidden).toBe(true);
    expect(h.editor.checkTarget).toHaveBeenCalledOnce();
    expect(h.openEditor).not.toHaveBeenCalled();
    expect(h.get("#status").getAttribute("aria-live")).toBe("polite");
  });
  it("keeps focus on settings used while checking the target", async () => {
    const pending = deferred<EditorOperation<boolean>>();
    const h = setup();
    h.editor.checkTarget.mockReturnValue(pending.promise);
    await vi.waitFor(() => expect(h.editor.checkTarget).toHaveBeenCalledOnce());
    const language = h.get("#language");
    language.focus();
    pending.resolve({ ok: true, value: false });
    await h.app.ready;
    expect(h.root.dataset.state).toBe("unavailable");
    expect(document.activeElement).toBe(language);
  });
  it("treats a failed target lookup as unavailable with a localized reason", async () => {
    const h = setup();
    h.editor.checkTarget.mockResolvedValue({
      ok: false,
      error: "tab-unavailable",
    });
    await h.app.ready;
    expect(h.root.dataset.state).toBe("unavailable");
    expect(document.activeElement).toBe(h.get("#page-heading"));
    expect(h.get("#error").textContent).toContain(
      translate("en", "error.tab-unavailable"),
    );
  });
  it("decodes a chosen file, shows an inline accessible preview, and waits for explicit Draw", async () => {
    const h = setup();
    await h.app.ready;
    await h.choose();
    expect(h.root.dataset.state).toBe("ready");
    expect(
      h.root.querySelector("#file-name, #preview-title, #settings, #retry"),
    ).toBeNull();
    expect(h.get("#preview").hidden).toBe(false);
    expect(h.get<HTMLCanvasElement>("#avatar-preview").width).toBe(8);
    expect(h.get<HTMLCanvasElement>("#avatar-preview").height).toBe(8);
    expect(h.get("#avatar-preview").getAttribute("aria-label")).toBe(
      translate("en", "a11y.preview"),
    );
    expect(h.get("#replace").getAttribute("aria-label")).toBe(
      translate("en", "file.reselect"),
    );
    expect(h.editor.draw).not.toHaveBeenCalled();
    h.get<HTMLButtonElement>("#draw").click();
    await vi.waitFor(() => expect(h.root.dataset.state).toBe("applied"));
    expect(h.editor.draw).toHaveBeenCalledExactlyOnceWith(matrix, {
      language: "en",
      save: "Click Save to save your avatar.",
      canvas: "Drawn. Save your avatar on the webpage.",
    });
    expect(h.get("#status").textContent).toContain(
      translate("en", "applied.manualSave"),
    );
    expect(document.activeElement).toBe(h.get("#draw"));
    expect(h.root.isConnected).toBe(true);
  });
  it("clears the file input so selecting the same file again starts a new decode", async () => {
    const h = setup();
    await h.app.ready;
    const skin = file();
    await h.choose(skin);
    expect(h.get<HTMLInputElement>("#skin-file").value).toBe("");
    await h.choose(skin);
    expect(h.convert).toHaveBeenCalledTimes(2);
    expect(h.editor.draw).not.toHaveBeenCalled();
  });
  it("shows a file drop overlay only while the popup can accept files", async () => {
    const h = setup();
    await h.app.ready;
    const overlay = h.get("#drop-overlay");
    const files = new DataTransfer();
    files.items.add(file());
    const text = new DataTransfer();
    text.setData("text/plain", "no skin");
    const enter = (data: DataTransfer) =>
      h.root.dispatchEvent(dropEvent(data, "dragenter"));
    enter(text);
    expect(overlay.hidden).toBe(true);
    enter(files);
    expect(overlay.hidden).toBe(false);
    expect(overlay.textContent).toContain("Drop a skin here");
    expect(h.convert).not.toHaveBeenCalled();
    h.get("#choose").dispatchEvent(dropEvent(files, "dragenter"));
    h.root.dispatchEvent(dropEvent(files, "dragleave"));
    expect(overlay.hidden).toBe(false);
    h.get("#choose").dispatchEvent(dropEvent(files, "dragleave"));
    expect(overlay.hidden).toBe(true);
    // Before the operating system releases a file, only the types are public.
    const protectedData = new DataTransfer();
    Object.defineProperty(protectedData, "types", { value: ["Files"] });
    const over = dropEvent(protectedData, "dragover");
    h.get("header").dispatchEvent(over);
    expect(over.defaultPrevented).toBe(true);
    expect(protectedData.files).toHaveLength(0);
    expect(protectedData.dropEffect).toBe("copy");
    expect(overlay.hidden).toBe(false);
    window.dispatchEvent(new Event("blur"));
    expect(overlay.hidden).toBe(true);
    enter(files);
    document.dispatchEvent(new KeyboardEvent("keydown", { key: "Escape" }));
    expect(overlay.hidden).toBe(true);
    enter(files);
    h.root.dispatchEvent(dropEvent(files));
    expect(overlay.hidden).toBe(true);
    enter(files);
    expect(overlay.hidden).toBe(true);
    await vi.waitFor(() => expect(h.root.dataset.state).toBe("ready"));
    enter(files);
    expect(overlay.hidden).toBe(false);
    document.dispatchEvent(new Event("dragend"));
    expect(overlay.hidden).toBe(true);
    expect(h.convert).toHaveBeenCalledOnce();
    expect(h.editor.draw).not.toHaveBeenCalled();
  });
  it("uses the native picker button for keyboard activation and accepts a single file drop", async () => {
    const h = setup();
    await h.app.ready;
    const input = h.get<HTMLInputElement>("#skin-file");
    const picker = vi.spyOn(input, "click");
    h.get<HTMLButtonElement>("#choose").click();
    expect(picker).toHaveBeenCalledOnce();
    expect(h.get("#choose").tagName).toBe("BUTTON");
    expect(h.get("#choose").getAttribute("aria-describedby")).toContain(
      "requirements",
    );
    const data = new DataTransfer();
    data.items.add(file());
    const drop = dropEvent(data);
    h.get("#choose").dispatchEvent(drop);
    expect(drop.defaultPrevented).toBe(true);
    await vi.waitFor(() => expect(h.root.dataset.state).toBe("ready"));
    expect(h.convert).toHaveBeenCalledOnce();
    const drag = new DragEvent("dragover", { bubbles: true, cancelable: true });
    document.body.dispatchEvent(drag);
    expect(drag.defaultPrevented).toBe(true);
  });
  it("rejects multiple dropped files without decoding and clears the obsolete preview", async () => {
    const h = setup();
    await h.app.ready;
    await h.choose();
    const data = new DataTransfer();
    data.items.add(file());
    data.items.add(file());
    h.get("#choose").dispatchEvent(dropEvent(data));
    expect(h.root.dataset.state).toBe("error");
    expect(h.get("#error").textContent).toContain(
      translate("en", "file.multiple"),
    );
    expect(h.get("#preview").hidden).toBe(true);
    expect(h.convert).toHaveBeenCalledOnce();
  });
  it.each([
    ["en", "Processed locally. No image is uploaded."],
    ["zh-CN", "图片仅在本地处理，不会上传"],
    ["ja", "画像は端末内で処理され、アップロードされません"],
    ["ko", "이미지는 기기에서만 처리되며 업로드되지 않습니다"],
    ["ru", "Обработка на устройстве, без отправки файла"],
  ] as const)(
    "keeps the %s privacy notice separate from the spoken Save reminder",
    async (language, notice) => {
      const h = setup({ stored: { language } });
      await h.app.ready;
      const footer = h.get("footer #privacy");
      expect(footer.textContent).toBe(translate(language, "privacy.local"));
      expect(h.get("footer svg").getAttribute("aria-hidden")).toBe("true");
      await h.choose();
      expect(footer.textContent).toBe(notice);
      h.get<HTMLButtonElement>("#draw").click();
      expect(h.root.dataset.state).toBe("drawing");
      expect(footer.textContent).toBe(notice);
      await vi.waitFor(() => expect(h.root.dataset.state).toBe("applied"));
      expect(footer.textContent).toBe(notice);
      expect(h.get("[role=status]#status").textContent).toBe(
        translate(language, "applied.manualSave"),
      );
    },
  );
  it.each([
    ["applied", "success"],
    ["draw-failed-rolled-back", "failure"],
  ] as const)(
    "transitions to %s without duplicating the label or replaying on settings changes",
    async (status, mode) => {
      const h = setup();
      await h.app.ready;
      await h.choose();
      const button = h.get<HTMLButtonElement>("#draw");
      h.editor.draw.mockResolvedValueOnce({ ok: true, value: { status } });
      const initial = button.textContent.trim();
      button.click();
      expect(button.dataset.feedback).toBe("pending");
      expect(h.get(".draw-previous").dataset.caption).toBe(initial);
      await vi.waitFor(() => expect(button.dataset.feedback).toBe(mode));
      const old = h.get(".draw-previous");
      expect(old.getAttribute("aria-hidden")).toBe("true");
      expect(button.textContent.trim()).toBe(h.get("#draw-label").textContent);
      expect(document.activeElement).toBe(button);
      await h.preferences.setLanguage("ja");
      expect(h.get(".draw-previous")).toBe(old);
      expect(old.hasAttribute("aria-label")).toBe(false);
      expect(h.editor.draw).toHaveBeenCalledOnce();
      expect(!!button.querySelector(".confetti")).toBe(status === "applied");
      old.dispatchEvent(new Event("animationend", { bubbles: true }));
      expect(button.dataset.feedback).toBe(mode);
      button.dispatchEvent(new Event("animationend"));
      expect(button.dataset.feedback).toBeUndefined();
      expect(button.querySelector(".draw-previous")).toBeNull();
    },
  );
  it("clears button motion during an outstanding draw and respects reduced motion", async () => {
    const media = window.matchMedia("(prefers-reduced-motion: reduce)");
    vi.spyOn(window, "matchMedia").mockReturnValue(media);
    const h = setup();
    await h.app.ready;
    await h.choose();
    const pending = deferred<EditorOperation<EditorDrawResult>>();
    h.editor.draw.mockReturnValue(pending.promise);
    const button = h.get<HTMLButtonElement>("#draw");
    button.click();
    expect(button.dataset.feedback).toBe("pending");
    Object.defineProperty(media, "matches", { value: true });
    media.dispatchEvent(new Event("change"));
    expect(button.dataset.feedback).toBeUndefined();
    pending.resolve({ ok: true, value: { status: "applied" } });
    await vi.waitFor(() => expect(h.root.dataset.state).toBe("applied"));
    expect(button.querySelector(".draw-previous, .confetti")).toBeNull();
    expect(button.dataset.feedback).toBeUndefined();
  });
  it("plays confetti once per verified draw and clears it on reselection and disposal", async () => {
    const h = setup();
    await h.app.ready;
    await h.choose();
    const button = h.get<HTMLButtonElement>("#draw");
    const burst = () => button.querySelector(".confetti");
    button.click();
    expect(burst()).toBeNull();
    await vi.waitFor(() => expect(h.root.dataset.state).toBe("applied"));
    const first = h.get(".confetti");
    expect(first.getAttribute("aria-hidden")).toBe("true");
    expect(first).toBeInstanceOf(HTMLCanvasElement);
    expect(first.getAttribute("width")).toBe("640");
    expect(first.getAttribute("height")).toBe("560");
    button.click();
    await h.preferences.setLanguage("ja");
    expect(burst()).toBe(first);
    expect(h.editor.draw).toHaveBeenCalledOnce();
    await h.choose();
    expect(burst()).toBeNull();
    button.click();
    await vi.waitFor(() => expect(h.root.dataset.state).toBe("applied"));
    expect(burst()).not.toBeNull();
    h.app.dispose();
    expect(burst()).toBeNull();
    expect(button.querySelector(".draw-previous")).toBeNull();
    expect(button.dataset.feedback).toBeUndefined();
  });
  it("disables duplicate decode and draw interactions and exposes aria-busy", async () => {
    const h = setup();
    await h.app.ready;
    const pending = deferred<ConversionResult<AvatarMatrix>>();
    h.convert.mockReturnValue(pending.promise);
    const choose = h.choose();
    expect(h.root.dataset.state).toBe("decoding");
    expect(h.root.getAttribute("aria-busy")).toBe("true");
    expect(h.get<HTMLButtonElement>("#choose").disabled).toBe(true);
    const data = new DataTransfer();
    data.items.add(file());
    h.get("#choose").dispatchEvent(dropEvent(data));
    expect(h.convert).toHaveBeenCalledOnce();
    pending.resolve({ ok: true, value: matrix });
    await choose;
    const drawing = deferred<EditorOperation<EditorDrawResult>>();
    h.editor.draw.mockReturnValue(drawing.promise);
    h.get<HTMLButtonElement>("#draw").click();
    h.get<HTMLButtonElement>("#draw").click();
    h.get("#draw").dispatchEvent(new Event("click"));
    expect(h.root.dataset.state).toBe("drawing");
    h.root.dispatchEvent(dropEvent(data, "dragover"));
    expect(h.get("#drop-overlay").hidden).toBe(true);
    h.root.dispatchEvent(dropEvent(data));
    expect(h.convert).toHaveBeenCalledOnce();
    expect(h.get<HTMLButtonElement>("#draw").disabled).toBe(true);
    expect(h.editor.draw).toHaveBeenCalledOnce();
    drawing.resolve({ ok: true, value: { status: "applied" } });
    await vi.waitFor(() =>
      expect(h.root.getAttribute("aria-busy")).toBe("false"),
    );
  });
  it.each([
    "invalid-file-type",
    "file-too-large",
    "invalid-png-signature",
    "decode-failed",
    "invalid-dimensions",
    "invalid-pixel",
    "invalid-matrix",
  ] as const)(
    "localizes conversion %s, focuses Choose again and associates the reason",
    async (error) => {
      const h = setup();
      await h.app.ready;
      h.convert.mockResolvedValueOnce({ ok: false, error });
      await h.choose();
      expect(h.root.dataset.state).toBe("error");
      expect(h.get("#error").textContent).toBe(
        translate("en", `error.${error}`),
      );
      expect(document.activeElement).toBe(h.get("#choose"));
      expect(h.get("#choose").getAttribute("aria-describedby")).toContain(
        "dimensions",
      );
      expect(h.get("#error").getAttribute("role")).toBe("alert");
      expect(h.get("#draw").hidden).toBe(true);
      await h.choose();
      expect(h.get("#error").hidden).toBe(true);
      expect(h.editor.draw).not.toHaveBeenCalled();
    },
  );
  it.each([
    "tab-unavailable",
    "script-failed",
    "contract-mismatch",
    "draw-failed-rolled-back",
    "rollback-failed",
  ] as const)(
    "localizes draw %s and requires an explicit retry",
    async (error) => {
      const h = setup();
      await h.app.ready;
      await h.choose();
      h.editor.draw.mockResolvedValueOnce(
        error === "tab-unavailable" || error === "script-failed"
          ? { ok: false, error }
          : { ok: true, value: { status: error } },
      );
      h.get<HTMLButtonElement>("#draw").click();
      await vi.waitFor(() => expect(h.root.dataset.state).toBe("error"));
      expect(h.get("#error").textContent).toBe(
        translate("en", `error.${error}`),
      );
      expect(h.get("#workbench").hidden).toBe(false);
      expect(h.get("#preview").hidden).toBe(false);
      expect(h.get("#draw").textContent).toContain(
        translate(
          "en",
          error === "rollback-failed" || error === "script-failed"
            ? "action.uncertain"
            : "action.failed",
        ),
      );
      expect(h.get("#target-address").hidden).toBe(true);
      expect(h.editor.draw).toHaveBeenCalledOnce();
      expect(h.get("#privacy").textContent).toBe(
        translate(
          "en",
          error === "rollback-failed" || error === "script-failed"
            ? "error.rollback-failed"
            : "privacy.local",
        ),
      );
      expect(h.get("#draw").getAttribute("aria-describedby")).toBe("error");
      expect(h.root.querySelector(".confetti")).toBeNull();
      h.get<HTMLButtonElement>("#draw").click();
      expect(h.editor.draw).toHaveBeenCalledOnce();
    },
  );
  it.each(["fresh target check", "transaction status", "transport error"])(
    "clears the workflow and becomes unavailable after unsupported Draw from %s",
    async (source) => {
      const query = vi
        .fn<EditorBrowser["tabs"]["query"]>()
        .mockResolvedValue([{ id: 42, url: TARGET_URL }]);
      const executeScript = vi
        .fn<EditorBrowser["scripting"]["executeScript"]>()
        .mockResolvedValue([
          { frameId: 0, result: { status: "unsupported-page" } },
        ]);
      const adapter = createEditorAdapter({
        tabs: { query },
        scripting: { executeScript },
      });
      const h = setup();
      h.editor.checkTarget.mockImplementation(adapter.checkTarget);
      h.editor.draw.mockImplementation(adapter.draw);
      await h.app.ready;
      await h.choose();
      if (source === "fresh target check")
        query.mockResolvedValue([{ id: 42, url: "https://example.test/" }]);
      if (source === "transport error")
        h.editor.draw.mockResolvedValueOnce({
          ok: false,
          error: "unsupported-page",
        });

      h.get<HTMLButtonElement>("#draw").click();
      await vi.waitFor(() => expect(h.root.dataset.state).toBe("unavailable"));
      expect(h.root.getAttribute("aria-busy")).toBe("false");
      expect(h.get("#workbench").inert).toBe(false);
      expect(h.get("#preview").hidden).toBe(true);
      expect(h.get("#draw").hidden).toBe(true);
      expect(h.get<HTMLInputElement>("#skin-file").value).toBe("");
      expect(h.get("#choose-text").textContent).toBe(
        translate("en", "file.choose"),
      );
      expect(h.get("#target-address").hidden).toBe(false);
      expect(h.get("#requirements").textContent).toContain(
        translate("en", "page.reopen"),
      );
      expect(h.get<HTMLAnchorElement>("#target-address").href).toBe(TARGET_URL);
      expect(h.get<HTMLInputElement>("#skin-file").disabled).toBe(true);
      expect(document.activeElement).toBe(h.get("#target-address"));
      if (source === "fresh target check") {
        expect(query).toHaveBeenCalledTimes(2);
        expect(executeScript).not.toHaveBeenCalled();
      }

      const language = h.get<HTMLButtonElement>("#language");
      const theme = h.get<HTMLButtonElement>("#theme");
      expect(language.disabled).toBe(false);
      expect(theme.disabled).toBe(false);
      language.click();
      h.get("#language-zh-CN").click();
      theme.click();
      expect(document.documentElement.lang).toBe("zh-CN");
      expect(document.documentElement.dataset.theme).toBe("dark");
      expect(h.get("#requirements").textContent).toContain(
        translate("zh-CN", "page.reopen"),
      );

      // The hidden workflow cannot reuse the old matrix or file.
      h.get<HTMLButtonElement>("#draw").click();
      expect(h.editor.draw).toHaveBeenCalledOnce();
      expect(h.convert).toHaveBeenCalledOnce();
      expect(h.root.dataset.state).toBe("unavailable");
      expect(h.get("#preview").hidden).toBe(true);
      expect(h.get("#draw").hidden).toBe(true);
      expect(h.get("#error").hidden).toBe(true);
    },
  );
  it("reselection clears applied and failed draw state", async () => {
    const h = setup();
    await h.app.ready;
    await h.choose();
    h.get<HTMLButtonElement>("#draw").click();
    await vi.waitFor(() => expect(h.root.dataset.state).toBe("applied"));
    await h.choose(new File(["PNG"], "other.png", { type: "image/png" }));
    expect(h.root.dataset.state).toBe("ready");
    expect(h.get("#draw").textContent).toContain("Draw on canvas");
    expect(h.convert).toHaveBeenCalledTimes(2);
  });
  it.each(["en", "zh-CN", "zh-TW", "ja", "ko", "ru"] as const)(
    "resolves %s and applies settings live without replacing focused controls",
    async (language) => {
      const h = setup({ browserLanguage: language, stored: { theme: "dark" } });
      await h.app.ready;
      expect(document.documentElement.lang).toBe(language);
      expect(document.documentElement.dataset.theme).toBe("dark");
      const select = h.get<HTMLButtonElement>("#language");
      select.focus();
      select.click();
      h.get(language === "en" ? "#language-zh-CN" : "#language-en").click();
      expect(document.documentElement.lang).toBe(select.value);
      expect(document.activeElement).toBe(select);
      const theme = h.get<HTMLButtonElement>("#theme");
      theme.click();
      expect(document.documentElement.dataset.theme).toBe("light");
      expect(h.get("#status").textContent).toContain(
        translate(select.value as "en" | "zh-CN", "state.empty"),
      );
    },
  );
  it.each(["storage-read-failed", "storage-write-failed"] as const)(
    "keeps %s nonblocking and session settings active",
    async (error: AppErrorCode) => {
      const h = setup({
        readFails: error === "storage-read-failed",
        writeFails: error === "storage-write-failed",
      });
      await h.app.ready;
      if (error === "storage-write-failed") {
        const language = h.get<HTMLButtonElement>("#language");
        language.click();
        h.get("#language-zh-CN").click();
      }
      await vi.waitFor(() => expect(h.get("#warning").hidden).toBe(false));
      expect(h.get("#warning").textContent).toContain(
        translate(
          error === "storage-write-failed" ? "zh-CN" : "en",
          `error.${error}`,
        ),
      );
      expect(h.root.dataset.state).toBe("empty");
      await h.choose();
      expect(h.root.dataset.state).toBe("ready");
      expect(h.root.textContent).not.toContain("private error");
    },
  );
  it("labels the theme button and tooltip with only the next action", async () => {
    const h = setup({ browserLanguage: "zh-CN", stored: { theme: "light" } });
    await h.app.ready;
    const button = h.get<HTMLButtonElement>("button#theme");
    expect(button.title).toBe("切换到深色");
    expect(button.getAttribute("aria-label")).toBe(button.title);
    button.click();
    expect(button.title).toBe("切换到浅色");
    expect(button.getAttribute("aria-label")).toBe(button.title);
    await h.preferences.setLanguage("en");
    expect(button.title).toBe("Switch to light mode");
  });
  it("shows the current theme, switches in one click and stops on teardown", async () => {
    const h = setup({ stored: { theme: "auto" } });
    await h.app.ready;
    const button = h.get<HTMLButtonElement>("button#theme");
    expect(h.root.querySelector("select#theme")).toBeNull();
    expect(h.get("#theme-symbol .disc")).toBeTruthy();
    h.media.matches = true;
    await h.preferences.setLanguage("zh-CN");
    expect(document.documentElement.dataset.theme).toBe("light");
    expect(h.matchMedia).toHaveBeenCalledOnce();
    button.click();
    expect(document.documentElement.dataset.theme).toBe("dark");
    expect(h.get("#theme-symbol").classList.contains("changing")).toBe(true);
    expect(button.getAttribute("aria-label")).toBe(
      translate("zh-CN", "theme.switchTo.light"),
    );
    h.app.dispose();
    await h.preferences.setTheme("light");
    expect(document.documentElement.dataset.theme).toBe("dark");
    const drag = new DragEvent("dragover", { cancelable: true });
    document.dispatchEvent(drag);
    expect(drag.defaultPrevented).toBe(false);
  });
  it("ignores empty picker cancellation after a fresh page check", async () => {
    const h = setup();
    await h.app.ready;
    h.get("#skin-file").dispatchEvent(new Event("change"));
    expect(h.root.dataset.state).toBe("empty");
    expect(h.get("#workbench").inert).toBe(false);
    expect(h.openEditor).not.toHaveBeenCalled();
    expect(h.convert).not.toHaveBeenCalled();
  });
  it("does not register listeners or render after the popup closes during startup", async () => {
    const loading = deferred<Record<string, unknown>>();
    const h = setup({ loadResult: loading.promise });
    expect(h.get<HTMLButtonElement>("#language").disabled).toBe(true);
    window.dispatchEvent(new Event("pagehide"));
    loading.resolve({ language: "zh-CN", theme: "dark" });
    await h.app.ready;
    expect(h.root.dataset.state).toBe("checking-page");
    expect(h.matchMedia).not.toHaveBeenCalled();
    expect(h.editor.checkTarget).not.toHaveBeenCalled();
  });
  it("ignores decode completion after teardown instead of showing a stale preview", async () => {
    const h = setup();
    await h.app.ready;
    const pending = deferred<ConversionResult<AvatarMatrix>>();
    h.convert.mockReturnValue(pending.promise);
    const data = new DataTransfer();
    data.items.add(file());
    h.get("#choose").dispatchEvent(dropEvent(data));
    expect(h.root.dataset.state).toBe("decoding");
    h.app.dispose();
    pending.resolve({ ok: true, value: matrix });
    await pending.promise;
    expect(h.root.dataset.state).toBe("decoding");
    expect(h.get("#preview").hidden).toBe(true);
    expect(h.editor.draw).not.toHaveBeenCalled();
  });
  it.each(["missing", "throws"])(
    "does not offer Draw when the preview context %s",
    async (failure) => {
      const h = setup();
      await h.app.ready;
      vi.spyOn(HTMLCanvasElement.prototype, "getContext").mockImplementation(
        () => {
          if (failure === "throws") throw new Error("private canvas error");
          return null;
        },
      );
      await h.choose();
      expect(h.root.dataset.state).toBe("error");
      expect(h.get("#error").textContent).toBe(
        translate("en", "error.decode-failed"),
      );
      expect(h.get("#preview").hidden).toBe(true);
      expect(h.get("#draw").hidden).toBe(true);
      expect(h.root.textContent).not.toContain("private canvas error");
    },
  );
  it("writes the matrix once as raw row-major bytes to a requested float16 sRGB preview", async () => {
    const h = setup();
    await h.app.ready;
    const pixels = Array.from({ length: 8 }, () => Array(8).fill("#01FF8001"));
    pixels[0] = ["#01FF8001", "#12345678", ...Array(6).fill("#01FF8001")];
    pixels[7] = [...Array(7).fill("#01FF8001"), "#00000000"];
    h.convert.mockResolvedValue({
      ok: true,
      value: pixels as unknown as AvatarMatrix,
    });
    await h.choose();
    expect(h.root.dataset.state).toBe("ready");
    expect(h.canvasBoundary).toHaveBeenCalledExactlyOnceWith("2d", {
      colorType: "float16",
      colorSpace: "srgb",
      willReadFrequently: true,
    });
    expect(h.rasterWrites).toHaveLength(1);
    expect(h.rasterWrites[0]).toMatchObject({
      width: 8,
      height: 8,
      x: 0,
      y: 0,
    });
    const expected = Array.from({ length: 64 }, () => [1, 255, 128, 1]).flat();
    expected.splice(4, 4, 18, 52, 86, 120);
    expected.splice(252, 4, 0, 0, 0, 0);
    expect(h.rasterWrites[0]?.bytes).toEqual(expected);
    expect(h.editor.draw).not.toHaveBeenCalled();
  });
  it.each([
    [
      "unorm8 backing",
      {
        getContextAttributes: () => ({
          colorType: "unorm8",
          colorSpace: "srgb",
        }),
      },
    ],
    [
      "different color space",
      {
        getContextAttributes: () => ({
          colorType: "float16",
          colorSpace: "display-p3",
        }),
      },
    ],
    ["missing attributes method", { getContextAttributes: undefined }],
    [
      "missing colorType",
      { getContextAttributes: () => ({ colorSpace: "srgb" }) },
    ],
    ["null attributes", { getContextAttributes: () => null }],
    [
      "throwing attributes",
      {
        getContextAttributes: () => {
          throw new Error("private canvas error");
        },
      },
    ],
    ["missing ImageData factory", { createImageData: undefined }],
    [
      "throwing ImageData factory",
      {
        createImageData: () => {
          throw new Error("private canvas error");
        },
      },
    ],
    [
      "short byte buffer",
      {
        createImageData: () => ({
          width: 8,
          height: 8,
          data: new Uint8ClampedArray(4),
          colorSpace: "srgb",
        }),
      },
    ],
    [
      "non-byte ImageData",
      {
        createImageData: () => ({
          width: 8,
          height: 8,
          data: new Float32Array(256),
          colorSpace: "srgb",
        }),
      },
    ],
    [
      "wrong ImageData dimensions",
      {
        createImageData: () => ({
          width: 4,
          height: 16,
          data: new Uint8ClampedArray(256),
          colorSpace: "srgb",
        }),
      },
    ],
    [
      "wrong ImageData color space",
      {
        createImageData: () => ({
          width: 8,
          height: 8,
          data: new Uint8ClampedArray(256),
          colorSpace: "display-p3",
        }),
      },
    ],
    ["missing putImageData", { putImageData: undefined }],
    [
      "throwing putImageData",
      {
        putImageData: () => {
          throw new Error("private canvas error");
        },
      },
    ],
  ])(
    "fails closed for %s and recovers through an explicit retry",
    async (_name, overrides) => {
      const h = setup();
      await h.app.ready;
      h.canvasBoundary.mockReturnValue({
        ...h.nativeContext,
        ...overrides,
      } as unknown as CanvasRenderingContext2D);
      await h.choose();
      expect(h.root.dataset.state).toBe("error");
      expect(h.get("#error").textContent).toBe(
        translate("en", "error.decode-failed"),
      );
      expect(h.get("#preview").hidden).toBe(true);
      expect(h.get("#draw").hidden).toBe(true);
      expect(h.root.textContent).not.toContain("private canvas error");
      expect(h.rasterWrites).toHaveLength(0);
      expect(h.editor.draw).not.toHaveBeenCalled();
      h.canvasBoundary.mockReturnValue(
        h.nativeContext as unknown as CanvasRenderingContext2D,
      );
      await h.choose();
      expect(h.get("#error").hidden).toBe(true);
      expect(h.rasterWrites).toHaveLength(1);
      expect(h.editor.draw).not.toHaveBeenCalled();
    },
  );
});
