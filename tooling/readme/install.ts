import { readFileSync } from "node:fs";
import { BROWSER_TARGETS } from "../../src/shared/constants.ts";
import type { ResolvedLocale } from "../../src/shared/types.ts";

export const browsers = BROWSER_TARGETS;
type Browser = (typeof browsers)[number];

const downloadLabels = {
  en: "Download ZIP",
  "zh-CN": "下载 ZIP",
  "zh-TW": "下載 ZIP",
  ja: "ZIP をダウンロード",
  ko: "ZIP 다운로드",
  ru: "Скачать ZIP",
} as const;

const storeLabels = {
  en: "Get it from the store",
  "zh-CN": "从商店安装",
  "zh-TW": "從商店安裝",
  ja: "ストアから入手",
  ko: "스토어에서 설치",
  ru: "Установить из магазина",
} as const;

const styles = {
  chrome: ["Chrome", "#051d20", "#1c0904", "#65a3ff", "#a9dd78", "#ff926b"],
  edge: [
    "Microsoft Edge",
    "#062713",
    "#091a2e",
    "#31aaff",
    "#21c4ef",
    "#51e1a2",
  ],
  firefox: ["Firefox", "#201455", "#480e48", "#ffb833", "#ff8437", "#ff4966"],
} as const;

export function installBadge(browser: Browser, locale: ResolvedLocale) {
  const [name, top, bottom, start, middle, end] = styles[browser];
  const title =
    browser === "chrome" ? downloadLabels[locale] : storeLabels[locale];
  const logo = readFileSync(
    new URL(`browsers/${browser}.png`, import.meta.url),
  ).toString("base64");
  const width = 280;
  const height = 78;
  return {
    width,
    height,
    source: `<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}" viewBox="0 0 ${width} ${height}">
  <title>${name} · ${title}</title>
  <defs>
    <linearGradient id="bg" x2="0" y2="1"><stop stop-color="${top}"/><stop offset="1" stop-color="${bottom}"/></linearGradient>
    <linearGradient id="brand"><stop stop-color="${start}"/><stop offset=".5" stop-color="${middle}"/><stop offset="1" stop-color="${end}"/></linearGradient>
  </defs>
  <rect width="280" height="78" rx="12" fill="url(#bg)"/>
  <rect x="1.5" y="1.5" width="277" height="75" rx="10.5" fill="none" stroke="#fff" stroke-opacity=".17" stroke-width="3"/>
  <image x="15" y="12" width="54" height="54" href="data:image/png;base64,${logo}"/>
  <g font-family="Segoe UI, Arial, sans-serif">
    <text x="82" y="30" font-size="${locale === "ru" ? 16 : 18}" font-weight="500" fill="#fafaff">${title}</text>
    <text x="81" y="60" font-size="${browser === "edge" ? 25 : 29}" font-weight="bold" fill="url(#brand)">${name}</text>
  </g>
</svg>`,
  };
}
