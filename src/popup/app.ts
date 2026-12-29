import { type MessageKey, translate } from "../i18n/catalogs.ts";
import { resolveLocale } from "../i18n/locale.ts";
import type { PreferenceStore, StorageWarning } from "../preferences/store.ts";
import type { MatchMedia } from "../preferences/theme.ts";
import { DRAW_FEEDBACK_MS, REOPEN_HINT_MS } from "../shared/constants.ts";
import type { AvatarMatrix, PopupState } from "../shared/types.ts";
import type { convertSkinFile } from "../skin-conversion/decode.ts";
import type { createEditorAdapter } from "../skindex-editor/adapter.ts";
import { languagePicker } from "./language-picker.ts";
import { themeReveal } from "./theme-reveal.ts";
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
  const automatic = resolveLocale("auto", getBrowserLanguage);
  const view = createView(root, automatic);
  const { get } = view;
  const picker = languagePicker(
    get<HTMLButtonElement>("language"),
    get("language-list"),
    events.signal,
    (language) => {
      void saveChoice(preferences.setLanguage(language));
    },
  );
  let state: PopupState = "checking-page";
  let locale = automatic;
  let dimensions:
    | { readonly width: number; readonly height: number }
    | undefined;
  let feedback: ReturnType<typeof setTimeout> | undefined;
  let matrix: AvatarMatrix | undefined;
  let error: MessageKey | undefined;
  let warning: StorageWarning | null = null;
  let initialized = false;
  let disposed = false;
  let opening = false;
  let noticeTimer: ReturnType<typeof setTimeout> | undefined;
  let settingGeneration = 0;
  const subscriptions: (() => void)[] = [];

  const busy = () =>
    state === "checking-page" || state === "decoding" || state === "drawing";
  const t = (key: MessageKey) => translate(locale, key);
  const nextTheme = () =>
    preferences.getSnapshot().theme === "light" ? "dark" : "light";
  function render() {
    if (disposed) return;
    root.dataset.state = state;
    root.setAttribute("aria-busy", String(busy()));
    document.documentElement.lang = locale;
    const title = t("app.title");
    document.title = locale === "ru" ? `${title} Skindex` : `Skindex ${title}`;
    get("heading").setAttribute("aria-label", document.title);
    const snapshot = preferences.getSnapshot();
    document.documentElement.dataset.theme = snapshot.theme;
    view.localize(locale);
    const unavailable = state === "unavailable";
    const checking = state === "checking-page";
    const locked = unavailable || checking;
    const failed = state === "error" && !!matrix;
    const issue = state === "error" && !matrix;
    const progress = state === "decoding";
    const drawing = state === "drawing";
    const done = state === "applied";
    get("workbench").hidden = false;
    get("workbench").inert = checking;
    const message = locked && error ? t(error) : "";
    get("page-note").hidden = !message;
    get("page-note").textContent = message;
    const link = get("target-address");
    link.hidden = !unavailable;
    link.setAttribute("aria-disabled", String(opening));
    link.tabIndex = !unavailable || opening ? -1 : 0;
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
    if (unavailable) renderEntryHint();
    else
      get("status").textContent = t(
        done ? "applied.manualSave" : `state.${state}`,
      );

    get("choose").hidden = !!matrix || progress || locked;
    get<HTMLButtonElement>("choose").disabled = busy() || locked;
    get("choose-text").textContent = t(issue ? "file.again" : "file.choose");
    get("choose").setAttribute(
      "aria-describedby",
      issue ? "dimensions error requirements" : "requirements drop-hint",
    );
    get<HTMLInputElement>("skin-file").disabled = busy() || locked;
    get("requirements").textContent = t(
      checking
        ? "state.checking-page"
        : unavailable
          ? "page.reopen"
          : matrix
            ? "file.replaceHint"
            : "file.requirements",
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
    picker.update(snapshot.language, initialized);
    const action = t(`theme.switchTo.${nextTheme()}`);
    const theme = get<HTMLButtonElement>("theme");
    theme.title = action;
    theme.setAttribute("aria-label", action);
    view.appearance(locale);
    theme.disabled = !initialized;
  }
  function transition(next: PopupState) {
    state = next;
    render();
    if (next === "error" && !matrix) get("choose").focus();
  }
  const dropOverlay = get("drop-overlay");
  let dragDepth = 0;
  function renderEntryHint() {
    const show = !!root.dataset.fileDrag;
    get("web-notice").hidden = !show;
    const hint = get("requirements");
    if (show) hint.setAttribute("aria-hidden", "true");
    else hint.removeAttribute("aria-hidden");
    get("target-address").setAttribute(
      "aria-describedby",
      show ? "web-notice" : "requirements",
    );
    get("status").textContent = t(show ? "page.dropHint" : "state.unavailable");
  }
  function hideDrop() {
    dragDepth = 0;
    dropOverlay.hidden = true;
    clearTimeout(noticeTimer);
    if (root.dataset.fileDrag) {
      delete root.dataset.fileDrag;
      renderEntryHint();
    }
  }
  const preview = get("preview");
  const hideCue = () => preview.classList.remove("show-cue");
  function clearWorkflow() {
    view.stopFeedback();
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
    clearWorkflow();
    transition("checking-page");
    const result = await editor.checkTarget();
    if (disposed) return;
    if (!result.ok) error = `error.${result.error}`;
    const available = result.ok && result.value;
    transition(available ? "empty" : "unavailable");
    if (!available && document.activeElement === document.body)
      get("page-heading").focus();
  }
  async function decode(file: File) {
    transition("decoding");
    const result = await convert(file);
    if (disposed) return;
    const painted = result.ok && (await view.paint(result.value));
    if (disposed) return;
    if (result.ok && painted) {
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
    const result = await editor.draw(matrix, {
      language: locale,
      save: t("reminder.save"),
      canvas: t("reminder.canvas"),
    });
    if (disposed) return;
    const code = result.ok ? result.value.status : result.error;
    if (code === "unsupported-page") {
      clearWorkflow();
      transition("unavailable");
      get("target-address").focus();
      return;
    }
    if (code !== "applied") error = `error.${code}`;
    transition(code === "applied" ? "applied" : "error");
    if (code === "applied") view.celebrate();
    get("draw").focus();
    feedback = setTimeout(
      () => {
        // Keep a failed draw description available until the next user action.
        view.stopFeedback();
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
  listen(get("replace"), "pointermove", (event) => {
    if ((event as PointerEvent).pointerType === "mouse" && matrix && !busy())
      preview.classList.add("show-cue");
  });
  listen(get("replace"), "pointerleave", hideCue);
  listen(get("replace"), "pointercancel", hideCue);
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
  function hasFiles(data: DataTransfer) {
    // The file contents are protected during a drag. Inspect only its types.
    return (
      data.types.includes("Files") ||
      Array.from(data.items).some((item) => item.kind === "file")
    );
  }
  function showDrop(event: Event) {
    event.preventDefault();
    const data = (event as DragEvent).dataTransfer;
    if (busy() || !data || !hasFiles(data)) return;
    if (event.type === "dragenter") dragDepth++;
    if (state === "unavailable") {
      if (root.dataset.fileDrag !== "over") {
        clearTimeout(noticeTimer);
        root.dataset.fileDrag = "over";
        renderEntryHint();
      }
      return;
    }
    data.dropEffect = "copy";
    if (dropOverlay.hidden) {
      hideCue();
      dropOverlay.hidden = false;
    }
  }
  listen(document, "dragenter", showDrop);
  listen(document, "dragover", showDrop);
  listen(document, "dragleave", () => {
    // Entering a descendant fires its dragenter before its parent's dragleave.
    if (root.dataset.fileDrag !== "released" && --dragDepth <= 0) hideDrop();
  });
  listen(document, "dragend", () => {
    if (root.dataset.fileDrag !== "released") hideDrop();
  });
  listen(document, "keydown", (event) => {
    if ((event as KeyboardEvent).key === "Escape") hideDrop();
  });
  if (document.defaultView) listen(document.defaultView, "blur", hideDrop);
  listen(document, "drop", (event) => {
    event.preventDefault();
    const data = (event as DragEvent).dataTransfer;
    if (state === "unavailable" && data && hasFiles(data)) {
      dragDepth = 0;
      clearTimeout(noticeTimer);
      root.dataset.fileDrag = "released";
      renderEntryHint();
      noticeTimer = setTimeout(hideDrop, REOPEN_HINT_MS);
      return;
    }
    hideDrop();
    if (state !== "unavailable" && !busy() && data)
      select(Array.from(data.files));
  });
  listen(get("draw"), "click", () => {
    void draw();
  });
  // A direct pointer or keyboard activation is the sole navigation exception.
  listen(get("target-address"), "click", async (event) => {
    event.preventDefault();
    if (!event.isTrusted || state !== "unavailable" || opening || disposed)
      return;
    hideDrop();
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
  const reveal = themeReveal(root, events.signal);
  listen(get("theme"), "click", () => {
    reveal();
    get("theme-symbol").classList.add("changing");
    void saveChoice(preferences.setTheme(nextTheme()));
  });
  function dispose() {
    if (disposed) return;
    disposed = true;
    events.abort();
    for (const unsubscribe of subscriptions) unsubscribe();
    clearWorkflow();
  }
  if (document.defaultView) listen(document.defaultView, "pagehide", dispose);
  render();
  const ready = (async () => {
    const loaded = await preferences.load(dependencies.matchMedia);
    if (disposed) return;
    warning = loaded.warning;
    subscriptions.push(
      preferences.subscribe((snapshot) => {
        locale = snapshot.language === "auto" ? automatic : snapshot.language;
        render();
      }),
    );
    const { language } = preferences.getSnapshot();
    locale = language === "auto" ? automatic : language;
    initialized = true;
    await checkPage();
  })();
  return { ready, dispose };
}
