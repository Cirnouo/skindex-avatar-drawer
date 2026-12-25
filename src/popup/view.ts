import { type MessageKey, translate } from "../i18n/catalogs.ts";
import { AVATAR_SIZE, TARGET_URL } from "../shared/constants.ts";
import type { AvatarMatrix, ResolvedLocale } from "../shared/types.ts";

// Only fixed catalog keys enter markup. File names and all runtime data use textContent.
const text = (key: MessageKey) => `<span data-text="${key}"></span>`;
const label = (key: MessageKey) => `data-label="${key}"`;

export function createView(root: HTMLElement) {
  root.innerHTML = `
    <header class="masthead">
      <img class="app-mark" src="/icons/icon.svg" alt="" width="32" height="32">
      <div><h1>${text("app.title")}</h1><p class="subtitle">${text("app.subtitle")}</p></div>
    </header>
    <div id="status" class="status" role="status" aria-live="polite" aria-atomic="true" tabindex="-1" ${label("a11y.status")}>
      <span id="status-icon" class="status-icon" aria-hidden="true"></span>
      <div><p id="status-text"></p><p id="save-instruction" hidden>${text("applied.manualSave")}</p></div>
    </div>
    <section id="unavailable" class="unavailable" hidden>
      <p>${text("page.explanation")}</p>
      <p class="eyebrow">${text("page.addressLabel")}</p>
      <a id="target-address" href="${TARGET_URL}">${TARGET_URL}</a>
      <button id="check-again" type="button" class="secondary">${text("action.checkAgain")}</button>
    </section>
    <div id="workbench" hidden>
      <input id="skin-file" type="file" accept="image/png" hidden ${label("a11y.fileInput")}>
      <button id="choose" type="button" class="file-zone" aria-describedby="requirements drop-hint" ${label("a11y.dropZone")}>
        <span class="file-symbol" aria-hidden="true">＋</span>
        <span id="choose-text"></span><span id="requirements">${text("file.requirements")}</span>
      </button>
      <p id="drop-hint" class="hint">${text("file.dropHint")}</p>
      <section id="preview" class="preview" aria-labelledby="preview-title" hidden>
        <div class="preview-heading"><h2 id="preview-title">${text("preview.title")}</h2><span class="eyebrow">${text("preview.dimensions")}</span></div>
        <div class="preview-stage"><canvas id="avatar-preview" width="${AVATAR_SIZE}" height="${AVATAR_SIZE}" role="img" ${label("a11y.preview")} aria-describedby="preview-description"></canvas></div>
        <p id="preview-description" class="hint">${text("preview.transparency")}</p>
        <dl class="file-metadata"><div><dt>${text("file.name")}</dt><dd id="file-name"></dd></div><div><dt>${text("file.size")}</dt><dd id="file-size"></dd></div><div><dt>${text("file.dimensions")}</dt><dd id="file-dimensions"></dd></div></dl>
      </section>
      <button id="draw" class="primary" type="button" ${label("a11y.draw")} hidden><span aria-hidden="true">↗</span>${text("action.draw")}</button>
    </div>
    <p id="error" class="error" role="alert" aria-live="assertive" aria-atomic="true" tabindex="-1" ${label("a11y.error")} hidden></p>
    <button id="retry" type="button" class="secondary" hidden>${text("action.retry")}</button>
    <p id="warning" class="warning" role="status" aria-live="polite" ${label("a11y.warning")} hidden></p>
    <details id="settings" class="settings">
      <summary>${text("settings.title")}<span aria-hidden="true">＋</span></summary>
      <p class="hint">${text("settings.description")}</p>
      <div class="setting"><label for="language">${text("language.label")}</label><select id="language" aria-describedby="language-hint" disabled>
        <option value="auto" data-text="language.auto"></option><option value="en" data-text="language.en"></option><option value="zh-CN" data-text="language.zh-CN"></option>
        <option value="ja" lang="ja">日本語</option><option value="ko" lang="ko">한국어</option><option value="ru" lang="ru">Русский</option>
      </select></div><p id="language-hint" class="hint">${text("language.hint")}</p>
      <div class="setting"><label for="theme">${text("theme.label")}</label><select id="theme" aria-describedby="theme-hint" disabled>
        <option value="auto" data-text="theme.auto"></option><option value="light" data-text="theme.light"></option><option value="dark" data-text="theme.dark"></option>
      </select></div><p id="theme-hint" class="hint">${text("theme.hint")}</p>
      <p class="hint">${text("privacy.settings")}</p>
    </details>
    <footer><p class="privacy-heading"><span aria-hidden="true">◇</span>${text("privacy.title")}</p><p>${text("privacy.local")}</p><p>${text("privacy.draw")}</p></footer>`;

  function get<T extends HTMLElement = HTMLElement>(id: string): T {
    const element = root.querySelector<T>(`#${id}`);
    if (!element) throw new Error(`Missing popup element: ${id}`);
    return element;
  }
  return {
    get,
    clear() {
      // Reset the raster as well as hiding it, so an unavailable page retains
      // neither the selected file metadata nor the previous preview pixels.
      get<HTMLCanvasElement>("avatar-preview").width = AVATAR_SIZE;
    },
    localize(locale: ResolvedLocale) {
      for (const element of root.querySelectorAll<HTMLElement>("[data-text]"))
        element.textContent = translate(
          locale,
          element.dataset.text as MessageKey,
        );
      for (const element of root.querySelectorAll<HTMLElement>("[data-label]"))
        element.setAttribute(
          "aria-label",
          translate(locale, element.dataset.label as MessageKey),
        );
    },
    paint(matrix: AvatarMatrix) {
      try {
        const canvas = get<HTMLCanvasElement>("avatar-preview");
        // An 8-bit backing store loses RGB precision during premultiplication
        // at low alpha. Request and verify Chromium's float16 backing instead.
        const settings = {
          colorType: "float16" as const,
          colorSpace: "srgb" as const,
          willReadFrequently: true,
        };
        const context: unknown = canvas.getContext("2d", settings);
        if (
          !context ||
          typeof context !== "object" ||
          !("getContextAttributes" in context) ||
          typeof context.getContextAttributes !== "function" ||
          !("createImageData" in context) ||
          typeof context.createImageData !== "function" ||
          !("putImageData" in context) ||
          typeof context.putImageData !== "function" ||
          !("imageSmoothingEnabled" in context)
        )
          return false;
        // DOM declarations do not yet include colorType; inspect the runtime
        // value without assuming that the browser accepted the requested mode.
        const attributes: unknown = context.getContextAttributes();
        if (
          !attributes ||
          typeof attributes !== "object" ||
          !("colorType" in attributes) ||
          attributes.colorType !== "float16" ||
          !("colorSpace" in attributes) ||
          attributes.colorSpace !== "srgb"
        )
          return false;
        const image: unknown = context.createImageData(
          AVATAR_SIZE,
          AVATAR_SIZE,
          {
            colorSpace: "srgb",
          },
        );
        if (
          !image ||
          typeof image !== "object" ||
          !("width" in image) ||
          !("height" in image) ||
          image.width !== AVATAR_SIZE ||
          image.height !== AVATAR_SIZE ||
          !("colorSpace" in image) ||
          image.colorSpace !== "srgb" ||
          !("data" in image) ||
          !(image.data instanceof Uint8ClampedArray) ||
          image.data.length !== AVATAR_SIZE * AVATAR_SIZE * 4
        )
          return false;
        let offset = 0;
        for (const row of matrix)
          for (const pixel of row)
            for (let channel = 0; channel < 4; channel++)
              image.data[offset++] = Number.parseInt(
                pixel.slice(1 + channel * 2, 3 + channel * 2),
                16,
              );
        context.imageSmoothingEnabled = false;
        context.putImageData(image, 0, 0);
        return true;
      } catch {
        return false;
      }
    },
  };
}
