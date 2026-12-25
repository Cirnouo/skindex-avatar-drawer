import { type MessageKey, translate } from "../i18n/catalogs.ts";
import { resolveLocale } from "../i18n/locale.ts";
import type { PreferenceStore, StorageWarning } from "../preferences/store.ts";
import {
  createThemeController,
  type MatchMedia,
  type ThemeController,
} from "../preferences/theme.ts";
import { SKIN_SIZE } from "../shared/constants.ts";
import type {
  AvatarMatrix,
  LanguagePreference,
  PopupState,
  ThemePreference,
} from "../shared/types.ts";
import type { convertSkinFile } from "../skin-conversion/decode.ts";
import type { createEditorAdapter } from "../skindex-editor/adapter.ts";
import { createView } from "./view.ts";

export interface PopupDependencies {
  preferences: PreferenceStore;
  editor: ReturnType<typeof createEditorAdapter>;
  convert: typeof convertSkinFile;
  getBrowserLanguage: () => unknown;
  matchMedia?: MatchMedia;
}

export function mountPopup(root: HTMLElement, dependencies: PopupDependencies) {
  const { preferences, editor, convert, getBrowserLanguage } = dependencies;
  const document = root.ownerDocument;
  const events = new AbortController();
  const view = createView(root);
  const { get } = view;
  let state: PopupState = "checking-page";
  let locale = resolveLocale(
    preferences.getSnapshot().language,
    getBrowserLanguage,
  );
  let selected: File | undefined;
  let matrix: AvatarMatrix | undefined;
  let error: MessageKey | undefined;
  let warning: StorageWarning | null = null;
  let retry: "decode" | "draw" | undefined;
  let theme: ThemeController | undefined;
  let initialized = false;
  let disposed = false;
  let settingGeneration = 0;
  const subscriptions: (() => void)[] = [];

  const busy = () =>
    state === "checking-page" || state === "decoding" || state === "drawing";
  const t = (key: MessageKey) => translate(locale, key);
  function render() {
    if (disposed) return;
    root.dataset.state = state;
    root.setAttribute("aria-busy", String(busy()));
    document.documentElement.lang = locale;
    document.title = t("app.title");
    document.documentElement.dataset.theme = theme?.getTheme() ?? "light";
    view.localize(locale);
    get("workbench").hidden =
      state === "unavailable" || state === "checking-page";
    get("unavailable").hidden = state !== "unavailable";
    get("preview").hidden = !matrix;
    get("drop-hint").hidden = Boolean(matrix);
    get("draw").hidden = !matrix || state === "error" || state === "applied";
    get<HTMLButtonElement>("draw").disabled = busy();
    get<HTMLButtonElement>("choose").disabled = busy();
    get<HTMLInputElement>("skin-file").disabled = busy();
    get<HTMLButtonElement>("check-again").disabled = busy();
    get("choose-text").textContent = t(
      selected ? "file.reselect" : "file.choose",
    );
    get("status-text").textContent = t(
      state === "applied" ? "applied.title" : `state.${state}`,
    );
    get("status-icon").textContent =
      state === "applied"
        ? "✓"
        : state === "error" || state === "unavailable"
          ? "!"
          : busy()
            ? "◌"
            : "◇";
    get("save-instruction").hidden = state !== "applied";
    get("error").hidden = !error;
    get("error").textContent = error ? t(error) : "";
    get("retry").hidden = state !== "error" || !retry;
    get("warning").hidden = !warning;
    get("warning").textContent = warning ? t(`error.${warning}`) : "";
    const snapshot = preferences.getSnapshot();
    get<HTMLSelectElement>("language").value = snapshot.language;
    get<HTMLSelectElement>("theme").value = snapshot.theme;
    get<HTMLSelectElement>("language").disabled = !initialized;
    get<HTMLSelectElement>("theme").disabled = !initialized;
    if (selected) {
      get("file-name").textContent = selected.name;
      get("file-size").textContent = new Intl.NumberFormat(locale, {
        style: "unit",
        unit: "byte",
        unitDisplay: "short",
      }).format(selected.size);
      get("file-dimensions").textContent = `${SKIN_SIZE} × ${SKIN_SIZE}`;
    } else {
      get("file-name").textContent = "";
      get("file-size").textContent = "";
      get("file-dimensions").textContent = "";
    }
  }
  function transition(next: PopupState) {
    state = next;
    render();
    if (next === "applied" || next === "unavailable") get("status").focus();
    if (next === "error") get("error").focus();
  }
  function clearWorkflow() {
    matrix = undefined;
    selected = undefined;
    retry = undefined;
    get<HTMLInputElement>("skin-file").value = "";
    view.clear();
  }
  async function checkPage() {
    if (disposed) return;
    error = undefined;
    clearWorkflow();
    transition("checking-page");
    const result = await editor.checkTarget();
    if (disposed) return;
    if (!result.ok) error = `error.${result.error}`;
    transition(result.ok && result.value ? "empty" : "unavailable");
  }
  async function decode(file: File) {
    selected = file;
    matrix = undefined;
    error = undefined;
    retry = "decode";
    transition("decoding");
    const result = await convert(file);
    if (disposed) return;
    if (result.ok && view.paint(result.value)) {
      matrix = result.value;
      transition("ready");
    } else {
      error = result.ok ? "error.decode-failed" : `error.${result.error}`;
      transition("error");
    }
  }
  function select(files: File[]) {
    if (busy() || disposed || state === "unavailable" || files.length === 0)
      return;
    if (files.length !== 1) {
      selected = undefined;
      matrix = undefined;
      retry = undefined;
      error = "file.multiple";
      transition("error");
      return;
    }
    const file = files[0];
    if (file) void decode(file);
  }
  async function draw() {
    if (
      busy() ||
      disposed ||
      !matrix ||
      (state !== "ready" && state !== "error")
    )
      return;
    error = undefined;
    retry = "draw";
    transition("drawing");
    const result = await editor.draw(matrix);
    if (disposed) return;
    if (result.ok && result.value.status === "applied") transition("applied");
    else {
      const code = result.ok ? result.value.status : result.error;
      if (code === "unsupported-page") {
        clearWorkflow();
        transition("unavailable");
      } else {
        error = `error.${code}` as MessageKey;
        transition("error");
      }
    }
  }
  async function saveChoice(
    operation: Promise<{ warning: StorageWarning | null }>,
  ) {
    const generation = ++settingGeneration;
    const result = await operation;
    if (disposed || generation !== settingGeneration) return;
    warning = result.warning;
    render();
  }
  const listen = (
    element: EventTarget,
    type: string,
    listener: EventListener,
  ) => element.addEventListener(type, listener, { signal: events.signal });
  listen(get("choose"), "click", () =>
    get<HTMLInputElement>("skin-file").click(),
  );
  listen(get("skin-file"), "change", () => {
    const input = get<HTMLInputElement>("skin-file");
    const files = Array.from(input.files ?? []);
    input.value = "";
    select(files);
  });
  listen(document, "dragover", (event) => event.preventDefault());
  listen(document, "drop", (event) => event.preventDefault());
  listen(get("choose"), "drop", (event) => {
    event.preventDefault();
    select(Array.from((event as DragEvent).dataTransfer?.files ?? []));
  });
  listen(get("draw"), "click", () => {
    void draw();
  });
  listen(get("retry"), "click", () => {
    if (busy() || disposed) return;
    if (retry === "draw") void draw();
    else if (retry === "decode" && selected) void decode(selected);
  });
  listen(get("check-again"), "click", () => {
    if (!busy()) void checkPage();
  });
  // An address users can inspect/copy, never a popup-triggered navigation.
  listen(get("target-address"), "click", (event) => event.preventDefault());
  listen(get("target-address"), "auxclick", (event) => event.preventDefault());
  listen(get("language"), "change", () => {
    void saveChoice(
      preferences.setLanguage(
        get<HTMLSelectElement>("language").value as LanguagePreference,
      ),
    );
  });
  listen(get("theme"), "change", () => {
    void saveChoice(
      preferences.setTheme(
        get<HTMLSelectElement>("theme").value as ThemePreference,
      ),
    );
  });
  function dispose() {
    if (disposed) return;
    disposed = true;
    events.abort();
    for (const unsubscribe of subscriptions) unsubscribe();
    theme?.dispose();
    selected = undefined;
    matrix = undefined;
  }
  if (document.defaultView) listen(document.defaultView, "pagehide", dispose);
  render();
  const ready = (async () => {
    const loaded = await preferences.load();
    if (disposed) return;
    warning = loaded.warning;
    theme = createThemeController(
      preferences.getSnapshot().theme,
      dependencies.matchMedia,
    );
    subscriptions.push(theme.subscribe(() => render()));
    subscriptions.push(
      preferences.subscribe((snapshot) => {
        locale = resolveLocale(snapshot.language, getBrowserLanguage);
        theme?.setPreference(snapshot.theme);
        render();
      }),
    );
    locale = resolveLocale(
      preferences.getSnapshot().language,
      getBrowserLanguage,
    );
    initialized = true;
    await checkPage();
  })();
  return { ready, dispose };
}
