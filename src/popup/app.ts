import { type MessageKey, translate } from "../i18n/catalogs.ts";
import { resolveLocale } from "../i18n/locale.ts";
import type { PreferenceStore, StorageWarning } from "../preferences/store.ts";
import {
  createThemeController,
  type MatchMedia,
  type ThemeController,
} from "../preferences/theme.ts";
import { DRAW_FEEDBACK_MS } from "../shared/constants.ts";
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
  openEditor: () => Promise<void>;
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
  let dimensions:
    | { readonly width: number; readonly height: number }
    | undefined;
  let feedback: ReturnType<typeof setTimeout> | undefined;
  let matrix: AvatarMatrix | undefined;
  let error: MessageKey | undefined;
  let warning: StorageWarning | null = null;
  let theme: ThemeController | undefined;
  let initialized = false;
  let disposed = false;
  let opening = false;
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
    const title = t("app.title");
    document.title = locale === "ru" ? `${title} Skindex` : `Skindex ${title}`;
    get("heading").setAttribute("aria-label", document.title);
    document.documentElement.dataset.theme = theme?.getTheme() ?? "light";
    view.localize(locale);
    const locked = state === "unavailable" || state === "checking-page";
    const failed = state === "error" && !!matrix;
    const issue = state === "error" && !matrix;
    const progress = state === "decoding";
    const drawing = state === "drawing";
    const done = state === "applied";
    get("workbench").hidden = false;
    get("workbench").inert = locked;
    get("unavailable").hidden = !locked;
    get("page-heading").textContent = t(
      state === "checking-page" ? "state.checking-page" : "state.unavailable",
    );
    const message = locked && error ? t(error) : "";
    get("page-note").hidden = !message;
    get("page-note").textContent = message;
    get("target-address").setAttribute(
      "aria-disabled",
      String(busy() || opening),
    );
    get("target-address").tabIndex = busy() || opening ? -1 : 0;
    get("intro").hidden = !!matrix || issue || progress;
    get("loading").hidden = !progress;
    get("preview").hidden = !matrix;
    get("replace").hidden = !matrix && !issue;
    get<HTMLButtonElement>("replace").disabled = busy() || locked;
    get("issue").hidden = !issue;
    get("issue-title").textContent = t(
      error === "error.invalid-dimensions" ? "file.dimensions" : "file.issue",
    );
    get("dimensions").textContent = dimensions
      ? `${dimensions.width} × ${dimensions.height}`
      : "";
    get("reason").textContent = issue && error ? t(error) : "";
    get("error").hidden = !error;
    get("error").textContent = error ? t(error) : "";
    get("status").textContent = t(
      done ? "applied.manualSave" : `state.${state}`,
    );

    get("choose").hidden = !!matrix || progress;
    get<HTMLButtonElement>("choose").disabled = busy() || locked;
    get("choose-text").textContent = t(issue ? "file.again" : "file.choose");
    get("choose").setAttribute(
      "aria-describedby",
      issue ? "dimensions error requirements" : "requirements drop-hint",
    );
    get<HTMLInputElement>("skin-file").disabled = busy() || locked;
    get<HTMLButtonElement>("check-again").disabled = busy() || opening;
    get("requirements").textContent = t(
      matrix ? "file.replaceHint" : "file.requirements",
    );
    const uncertain =
      error === "error.rollback-failed" || error === "error.script-failed";
    get("privacy").textContent = t(
      uncertain && matrix
        ? "error.rollback-failed"
        : matrix && !error
          ? "privacy.draw"
          : "privacy.local",
    );
    get("replace").setAttribute(
      "aria-describedby",
      issue ? "dimensions error" : "avatar-preview",
    );

    const button = get<HTMLButtonElement>("draw");
    if (matrix && error) {
      button.setAttribute("aria-describedby", "error");
      button.title = t(error);
    } else {
      button.removeAttribute("aria-describedby");
      button.removeAttribute("title");
    }
    button.hidden = !matrix;
    button.disabled = drawing;
    button.setAttribute("aria-disabled", String(drawing || done || failed));
    if (drawing) view.drawLabel("spinner", t("action.drawing"));
    else if (done) view.drawLabel("tick", t("applied.title"));
    else if (failed) {
      view.drawLabel(
        "close",
        t(uncertain ? "action.uncertain" : "action.failed"),
      );
    } else view.drawLabel("pen", t("action.draw"));
    get("warning").hidden = !warning;
    get("warning").textContent = warning ? t(`error.${warning}`) : "";
    const snapshot = preferences.getSnapshot();
    get<HTMLSelectElement>("language").value = snapshot.language;
    get<HTMLSelectElement>("theme").value = snapshot.theme;
    view.appearance(snapshot.language, theme?.getTheme() ?? "light");
    get<HTMLSelectElement>("language").disabled = !initialized;
    get<HTMLSelectElement>("theme").disabled = !initialized;
  }
  function transition(next: PopupState) {
    state = next;
    render();
    if (next === "unavailable") get("check-again").focus();
    if (next === "error" && !matrix) get("choose").focus();
  }
  const dropOverlay = get("drop-overlay");
  let dragDepth = 0;
  function hideDrop() {
    dragDepth = 0;
    dropOverlay.hidden = true;
  }
  const preview = get("preview");
  const hideCue = () => preview.classList.remove("show-cue");
  function clearWorkflow() {
    hideDrop();
    hideCue();
    clearTimeout(feedback);
    feedback = undefined;
    dimensions = undefined;
    matrix = undefined;
    error = undefined;
    get<HTMLInputElement>("skin-file").value = "";
    view.clear();
  }
  async function checkPage() {
    if (disposed) return;
    const rechecking = state === "unavailable";
    clearWorkflow();
    transition("checking-page");
    const result = await editor.checkTarget();
    if (disposed) return;
    if (!result.ok) error = `error.${result.error}`;
    else if (!result.value && rechecking) error = "page.missing";
    transition(result.ok && result.value ? "empty" : "unavailable");
    if (rechecking && result.ok && result.value) get("choose").focus();
  }
  async function decode(file: File) {
    transition("decoding");
    const result = await convert(file);
    if (disposed) return;
    if (result.ok && view.paint(result.value)) {
      matrix = result.value;
      transition("ready");
      get("replace").focus();
    } else {
      if (!result.ok) dimensions = result.dimensions;
      error = result.ok ? "error.decode-failed" : `error.${result.error}`;
      transition("error");
    }
  }
  function select(files: File[]) {
    if (busy() || disposed || state === "unavailable" || files.length === 0)
      return;
    clearWorkflow();
    if (files.length !== 1) {
      error = "file.multiple";
      transition("error");
      return;
    }
    const file = files[0];
    if (file) void decode(file);
  }
  async function draw() {
    if (disposed || !matrix || state !== "ready") return;
    error = undefined;
    hideDrop();
    hideCue();
    transition("drawing");
    const result = await editor.draw(matrix);
    if (disposed) return;
    const code = result.ok ? result.value.status : result.error;
    if (code === "unsupported-page") {
      clearWorkflow();
      transition("unavailable");
      return;
    }
    if (code !== "applied") error = `error.${code}`;
    transition(code === "applied" ? "applied" : "error");
    get("draw").focus();
    feedback = setTimeout(
      () => {
        // Keep a failed draw description available until the next user action.
        transition("ready");
        feedback = undefined;
      },
      code === "applied" ? DRAW_FEEDBACK_MS.success : DRAW_FEEDBACK_MS.failure,
    );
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
  // A stationary pointer after the picker closes must leave the new face clear.
  listen(preview, "pointermove", (event) => {
    if ((event as PointerEvent).pointerType === "mouse" && matrix && !busy())
      preview.classList.add("show-cue");
  });
  listen(preview, "pointerleave", hideCue);
  listen(preview, "pointercancel", hideCue);
  for (const id of ["choose", "replace"])
    listen(get(id), "click", () => {
      hideCue();
      if (!busy() && state !== "unavailable")
        get<HTMLInputElement>("skin-file").click();
    });
  listen(get("skin-file"), "change", () => {
    const input = get<HTMLInputElement>("skin-file");
    const files = Array.from(input.files ?? []);
    input.value = "";
    select(files);
  });
  function showDrop(event: Event) {
    event.preventDefault();
    const data = (event as DragEvent).dataTransfer;
    if (busy() || state === "unavailable" || !data) return;
    // Drag data is protected until drop. Inspect types, never the file itself.
    if (
      !data.types.includes("Files") &&
      !Array.from(data.items).some((item) => item.kind === "file")
    )
      return;
    data.dropEffect = "copy";
    if (event.type === "dragenter") dragDepth++;
    if (dropOverlay.hidden) {
      hideCue();
      dropOverlay.hidden = false;
    }
  }
  listen(document, "dragenter", showDrop);
  listen(document, "dragover", showDrop);
  listen(document, "dragleave", () => {
    // Entering a descendant fires its dragenter before its parent's dragleave.
    if (--dragDepth <= 0) hideDrop();
  });
  listen(document, "dragend", hideDrop);
  listen(document, "keydown", (event) => {
    if ((event as KeyboardEvent).key === "Escape") hideDrop();
  });
  if (document.defaultView) listen(document.defaultView, "blur", hideDrop);
  listen(document, "drop", (event) => {
    event.preventDefault();
    hideDrop();
    select(Array.from((event as DragEvent).dataTransfer?.files ?? []));
  });
  listen(get("draw"), "click", () => {
    void draw();
  });
  listen(get("check-again"), "click", () => {
    if (state === "unavailable" && !opening) void checkPage();
  });
  // A direct pointer or keyboard activation is the sole navigation exception.
  listen(get("target-address"), "click", async (event) => {
    event.preventDefault();
    if (!event.isTrusted || state !== "unavailable" || opening || disposed)
      return;
    opening = true;
    error = undefined;
    render();
    try {
      await dependencies.openEditor();
    } catch {
      error = "page.failed";
    } finally {
      opening = false;
      render();
    }
  });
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
    clearWorkflow();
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
