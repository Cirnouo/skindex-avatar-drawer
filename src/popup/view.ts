import { type MessageKey, translate } from "../i18n/catalogs.ts";
import {
  APP_VERSION,
  AVATAR_EXPORT,
  AVATAR_SIZE,
  LOCALES,
  TARGET_URL,
} from "../shared/constants.ts";
import type { AvatarMatrix, ResolvedLocale } from "../shared/types.ts";

import { artwork, flag, icon } from "./artwork.ts";
import { avatarPixels } from "./avatar-png.ts";
import { celebrate } from "./confetti.ts";
import { drawFeedback } from "./draw-feedback.ts";
import { firefoxPreview } from "./firefox-preview.ts";
import wordmark from "./skindex_logo.svg?inline";

const languageNames: Record<ResolvedLocale, string> = {
  "zh-CN": "简体中文",
  "zh-TW": "繁體中文",
  en: "English",
  ja: "日本語",
  ko: "한국어",
  ru: "Русский",
};

// Only fixed catalog keys enter markup. File names and all runtime data use textContent.
const text = (key: MessageKey) => `<span data-text="${key}"></span>`;
const label = (key: MessageKey) => `data-label="${key}"`;

export function createView(root: HTMLElement, automatic: ResolvedLocale) {
  const attributes = `id="avatar-preview" width="${AVATAR_SIZE}" height="${AVATAR_SIZE}" role="img" ${label("a11y.preview")}`;
  let generation = 0;
  let stopBurst: (() => void) | undefined;
  root.innerHTML = `
    <header>
      <h1 id="heading">
        <img class="wordmark" alt="" aria-hidden="true" src="${wordmark}">
        ${text("app.title")}
        <small class="version">v${APP_VERSION}</small>
      </h1>
      <button type="button" id="theme" class="control" disabled>
        <span id="theme-symbol" aria-hidden="true">${icon("theme")}</span>
      </button>
      <div class="language-picker">
        <button id="language" type="button" role="combobox" class="control" aria-haspopup="listbox" aria-controls="language-list" aria-expanded="false" aria-describedby="language-value" ${label("language.label")} disabled>
          <span id="language-symbol" aria-hidden="true"></span>
          <span id="language-value" class="sr-only"></span>
        </button>
        <div id="language-list" role="listbox" ${label("language.label")} hidden>
          <div role="option" id="language-auto">${flag(automatic)}${text("language.auto")}</div>
          ${LOCALES.map((locale) => `<div role="option" id="language-${locale}" lang="${locale}">${flag(locale)}${languageNames[locale]}</div>`).join("")}
        </div>
      </div>
    </header>
    <p id="status" class="sr-only" role="status" aria-live="polite" aria-atomic="true" tabindex="-1" ${label("a11y.status")}></p>
    <div id="drop-overlay" role="status" hidden>
      ${icon("drop")}${text("file.dropHere")}
    </div>
    <section id="unavailable" hidden aria-labelledby="page-heading">
      <div class="prompt">
        ${icon("globe")}
        <h3 id="page-heading" tabindex="-1"></h3>
        <p>${text("page.explanation")}</p>
        <a id="target-address" href="${TARGET_URL}" rel="noopener noreferrer" target="_blank" ${label("page.addressLabel")} aria-describedby="page-hint"><span>${TARGET_URL.replace("https://", "")}</span>${icon("link")}</a>
        <p id="page-hint">${text("page.hint")}</p>
        <p id="page-note" role="status" hidden></p>
      </div>
    </section>
    <div id="workbench" hidden>
      <input id="skin-file" type="file" accept="image/png" hidden ${label("a11y.fileInput")}>
      <div class="stage">
        <div id="intro">
          ${artwork}
          <h2>${text("app.subtitle")}</h2>
          <p id="drop-hint">${text("file.dropHint")}</p>
        </div>
        <div id="loading" hidden>${icon("spinner")}${text("state.decoding")}</div>
        <button type="button" id="replace" ${label("file.reselect")} hidden>
          <span id="preview" hidden>
            ${import.meta.env.FIREFOX ? `<img ${attributes} draggable="false" alt="">` : `<canvas ${attributes}></canvas>`}
            <span class="reselect-cue" aria-hidden="true">${icon("folder")}</span>
          </span>
          <span id="issue" hidden>
            ${icon("error")}
            <strong id="issue-title"></strong>
            <span id="dimensions"></span>
            <span id="reason"></span>
          </span>
          <span class="swap">${icon("swap")}</span>
        </button>
        <button id="download" type="button" aria-haspopup="dialog" aria-controls="download-dialog" ${label("download.title")} hidden>${icon("drop")}</button>
      </div>
      <button id="choose" type="button" class="primary" aria-describedby="requirements drop-hint">
        ${icon("folder")}<span id="choose-text"></span>
      </button>
      <button id="draw" type="button" class="primary" hidden>
        <span class="draw-current"><span id="draw-symbol" aria-hidden="true"></span><span id="draw-label"></span></span>
      </button>
      <p id="requirements"></p>
      <footer>${icon("shield")}<span id="privacy"></span></footer>
    </div>
    <dialog id="download-dialog" aria-labelledby="download-title">
      <div class="download-heading">
        <span id="download-thumbnail" aria-hidden="true"></span>
        <h2 id="download-title">${text("download.title")}</h2>
        <span id="download-name" dir="auto"></span>
      </div>
      <div class="download-summary">
        ${text("download.label")}
        <span id="download-dimensions" aria-live="polite"></span>
      </div>
      <fieldset id="download-options">
        <div class="download-presets">
          ${AVATAR_EXPORT.presets.map((n) => `<button type="button" data-size="${n}" aria-label="${n} × ${n} px">${n} × ${n}</button>`).join("")}
          <div class="stepper" id="download-stepper">
            <label for="download-size" id="download-custom">${text("download.size")}</label>
            <button id="download-down" type="button" ${label("download.down")}>${icon("minus")}</button>
            <input type="number" id="download-size" inputmode="numeric" required min="${AVATAR_SIZE}" step="${AVATAR_SIZE}" max="${AVATAR_EXPORT.maxSize}" aria-describedby="download-hint">
            <button id="download-up" type="button" ${label("download.up")}>${icon("plus")}</button>
          </div>
        </div>
        <span id="download-hint">${text("download.hint")}</span>
        <div class="download-actions">
          <button id="download-cancel" type="button">${text("download.cancel")}</button>
          <button id="download-confirm" class="primary" type="button">${icon("drop")}${text("download.save")}</button>
        </div>
      </fieldset>
      <div id="download-error" role="alert" hidden>${text("download.failed")}</div>
    </dialog>
    <p id="error" class="sr-only" role="alert" aria-live="assertive" aria-atomic="true" tabindex="-1" hidden></p>
    <p id="warning" role="status" aria-live="polite" ${label("a11y.warning")} hidden></p>`;

  function get<T extends HTMLElement = HTMLElement>(id: string): T {
    const element = root.querySelector<T>(`#${id}`);
    if (!element) throw new Error(`Missing popup element: ${id}`);
    return element;
  }
  const feedback = drawFeedback(
    get("draw"),
    get("draw-symbol"),
    get("draw-label"),
  );
  return {
    get,
    appearance(language: ResolvedLocale) {
      const symbol = get("language-symbol");
      if (symbol.dataset.locale === language) return;
      symbol.dataset.locale = language;
      symbol.innerHTML = flag(language);
    },
    drawLabel: feedback.show,
    celebrate() {
      stopBurst?.();
      stopBurst = celebrate(get("draw"));
    },
    stopFeedback() {
      feedback.stop();
      stopBurst?.();
      stopBurst = undefined;
    },
    clear() {
      // Reset the raster as well as hiding it, so an unavailable page retains
      // neither the selected file metadata nor the previous preview pixels.
      generation++;
      if (import.meta.env.FIREFOX) get("avatar-preview").removeAttribute("src");
      else get<HTMLCanvasElement>("avatar-preview").width = AVATAR_SIZE;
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
    async paint(matrix: AvatarMatrix) {
      try {
        const rgba = avatarPixels(matrix);
        if (import.meta.env.FIREFOX) {
          const ticket = generation;
          const image = get<HTMLImageElement>("avatar-preview");
          const source = await firefoxPreview(rgba);
          if (ticket !== generation) return false;
          image.src = source;
          await image.decode();
          return (
            ticket === generation &&
            image.naturalWidth === AVATAR_SIZE &&
            image.naturalHeight === AVATAR_SIZE
          );
        }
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
        image.data.set(rgba);
        context.imageSmoothingEnabled = false;
        context.putImageData(image, 0, 0);
        return true;
      } catch {
        return false;
      }
    },
  };
}
