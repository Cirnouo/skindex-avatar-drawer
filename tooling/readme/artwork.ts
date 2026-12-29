import { readFileSync } from "node:fs";
import { TARGET_HOSTNAME, TARGET_URL } from "../../src/shared/constants.ts";
import type { Theme } from "./assets.ts";
import type { Capture } from "./capture.ts";

function svg(width: number, height: number, body: string) {
  return {
    width,
    height,
    source: `<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}" viewBox="0 0 ${width} ${height}">${body}</svg>`,
  };
}

function backdrop(theme: Theme, span: number) {
  const dark = theme === "dark";
  return `<defs>
    <linearGradient id="ground" x1="0" y1="0" x2="0.97" y2="0.42">
      <stop stop-color="${dark ? "#414957" : "#e7edf2"}"/><stop offset=".52" stop-color="${dark ? "#20232b" : "#bec9d4"}"/><stop offset="1" stop-color="${dark ? "#101216" : "#e2e7ec"}"/>
    </linearGradient>
    <radialGradient id="light" cx="${dark ? ".86" : ".82"}" cy="${dark ? "1.12" : "-.12"}" r=".72">
      <stop stop-color="${dark ? "#ef8645" : "#ffffff"}"/><stop offset="1" stop-color="${dark ? "#9c4726" : "#ffffff"}" stop-opacity="0"/>
    </radialGradient>
    <filter id="diffuse" x="-50%" y="-50%" width="200%" height="220%"><feGaussianBlur stdDeviation="44"/></filter>
    <filter id="near" x="-50%" y="-50%" width="200%" height="220%"><feGaussianBlur stdDeviation="10"/></filter>
  </defs>
  <rect width="${span}" height="756" fill="url(#ground)"/>
  <rect width="${span}" height="756" fill="url(#light)"/>`;
}

export function hero(
  theme: Theme,
  day: Capture,
  night: Capture,
  span: 1800 | 1160 = 1800,
) {
  const dark = theme === "dark";
  const width = Math.min(
    528,
    (565 * 396) / Math.max(day.ready.height, night.ready.height),
  );
  function panel(capture: Capture, front: boolean) {
    const h = (width * capture.ready.height) / 396;
    const x = span / 2 - width * (front ? 0.04 : 0.96);
    const y = front ? 756 - h - 66 : 51;
    const id = `clip-${capture.theme}`;
    const box = `width="${width}" height="${h}" rx="32"`;
    return `<g transform="translate(${x} ${y}) rotate(${front ? 2.3 : -2.6} ${width / 2} ${h / 2})">
      <clipPath id="${id}"><rect ${box}/></clipPath>
      <rect ${box} y="30" fill="${dark ? "#050608" : "#26354c"}" opacity="${dark ? ".68" : ".28"}" filter="url(#diffuse)"/>
      <rect ${box} y="6" fill="#101520" opacity=".24" filter="url(#near)"/>
      <image href="${capture.ready.src}" width="${width}" height="${h}" clip-path="url(#${id})"/>
      <rect ${box} fill="none" stroke="${dark && front ? "#ffd6ad" : "white"}" stroke-opacity="${front ? ".28" : ".8"}" stroke-width="2"/>
    </g>`;
  }
  return svg(
    span,
    756,
    `${backdrop(theme, span)}${panel(day, false)}${panel(night, true)}`,
  );
}

function strip(width: number, height: number, content: string) {
  return svg(
    width * 2,
    height * 2,
    `<g transform="scale(2)"><clipPath id="frame"><rect width="${width}" height="${height}" rx="12"/></clipPath><g clip-path="url(#frame)">${content}</g></g>`,
  );
}

function popupImage(shot: Capture["ready"]) {
  return `<image href="${shot.src}" width="${shot.width}" height="${shot.height}"/>`;
}

export function detail(shot: Capture["ready"]) {
  return strip(shot.width, shot.height, popupImage(shot));
}

/** Simulated Chrome frame for the first README step only. Keep the fixture at 1:1. */
export function editorWindow(shot: Capture["open"], theme: Theme) {
  if (shot.width !== 592 || shot.height !== 392)
    throw new Error("Unexpected editor size for the toolbar guide");
  const dark = theme === "dark";
  const bar = dark ? "#35363a" : "#fff";
  const ink = dark ? "#e3e3e3" : "#444746";
  const border = dark ? "#62656b" : "#abb7c9";
  const host = TARGET_HOSTNAME.replace(/^www\./, "");
  const path = new URL(TARGET_URL).pathname;
  const fox = readFileSync("public/icons/icon-128.png").toString("base64");
  const logo = readFileSync("src/popup/skindex_logo.svg").toString("base64");
  const arrow = "M337 155Q424 155 455 89M434 98 455 89 460 112";
  // A 41 px tab strip and 47 px toolbar above the original editor. Only
  // the pinned icon and click cue are enlarged for the three-column guide.
  return strip(
    594,
    482,
    `
 <rect width="594" height="482" fill="${bar}"/>
 <g id="tabs" fill="${ink}">
   <rect width="594" height="42" fill="${dark ? "#202124" : "#d3e3fd"}"/>
   <rect x="7" y="7" width="29" height="29" rx="9" fill="${dark ? "#3c4043" : "#ecf3fe"}"/>
   <path d="M18 20l3.5 3.5L25 20M295 25h12m-6-6v12" fill="none" stroke="${ink}" stroke-linecap="round" stroke-width="1.8"/>
   <path d="M34 42a9 9 0 0 0 9-9V20Q43 8 55 8h213q12 0 12 12v13a9 9 0 0 0 9 9Z" fill="${bar}"/>
   <svg x="55" y="16" width="17" height="17" viewBox="158 0 49.43 49.43">
     <image width="207.35" height="49.43" href="data:image/svg+xml;base64,${logo}"/>
   </svg>
   <text x="80" y="29.5" font-family="Segoe UI, Arial, sans-serif" font-size="13" fill="${dark ? "#f1f3f4" : "#1f1f1f"}">Avatar Maker - The Skindex</text>
   <g fill="none" stroke="${ink}">
     <path stroke-width="1.6" stroke-linecap="round" d="M257 21l8 8m0-8-8 8"/>
     <path stroke-width="1.15" d="M473 21h10M519 16.5h10v10h-10zM565 16.5l10 10m0-10-10 10"/>
   </g>
 </g>
 <g id="navigation" fill="none" stroke="${ink}" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round">
   <path d="M27 65H14l6-6m-6 6 6 6"/>
   <path d="M48 65h13l-6-6m6 6-6 6" opacity=".42"/>
   <path d="M95 62a7 7 0 1 0 .5 5M95 57.5V62h-4.5"/>
   <rect x="108" y="48" width="335" height="34" rx="17" stroke="none" fill="${dark ? "#202124" : "#edf2fa"}"/>
   <circle cx="125" cy="65" r="12" fill="${bar}" stroke="none"/>
   <g stroke-width="1.45">
     <path d="M119.5 62h2m3.5 0h5.5m-11 6h5.5m3.5 0h2"/>
     <circle cx="123" cy="62" r="1.75"/><circle cx="127" cy="68" r="1.75"/>
     <path d="M424 57l2.4 5 5.6.8-4 3.9.9 5.5-4.9-2.6-4.9 2.6.9-5.5-4-3.9 5.6-.8Z"/>
   </g>
   <text x="144" y="70" font-family="Arial, sans-serif" font-size="14.5" stroke="none" fill="${dark ? "#f1f3f4" : "#1f1f1f"}">${host}<tspan fill="${dark ? "#bdc1c6" : "#60656c"}">${path}</tspan></text>
 </g>
 <g fill="${ink}">
   <path id="extensions" d="M495 58h4a2.7 2.7 0 1 1 5.4 0h3.1q1.5 0 1.5 1.5v3.2a2.6 2.6 0 1 1 0 5.2v3.6q0 1.5-1.5 1.5h-3.3a2.65 2.65 0 1 0-5.3 0H495q-1.5 0-1.5-1.5v-3.6a2.6 2.6 0 1 0 0-5.2v-3.2q0-1.5 1.5-1.5Z"/>
   <rect x="521" y="55" width="1" height="20" opacity=".32"/>
   <g id="profile">
     <circle cx="542" cy="65" r="11.5" fill="${dark ? "#aecbfa" : "#d3e3fd"}"/>
     <circle cx="542" cy="62" r="3.7" fill="#3566b4"/>
     <path d="M534.5 72a9.9 9.9 0 0 1 15 0 10.3 10.3 0 0 1-15 0" fill="#3566b4"/>
   </g>
   <circle cx="574" cy="59" r="1.7"/><circle cx="574" cy="65" r="1.7"/><circle cx="574" cy="71" r="1.7"/>
 </g>
 <path d="M0 88.5h594" stroke="${border}"/>
 <g transform="translate(1 89)">${popupImage(shot)}</g>
 <rect x=".6" y=".6" width="592.8" height="480.8" rx="11.5" fill="none" stroke="${border}" stroke-width="1.2"/>
 <g id="fox-target" transform="translate(465 65)">
   <circle r="18.5" stroke="${dark ? "#ffa05e" : "#f5751f"}" stroke-width="3.5" fill="${dark ? "#26272a" : "#fff8ef"}"/>
   <image href="data:image/png;base64,${fox}" x="-12" y="-12" width="24" height="24"/>
 </g>
 <g id="toolbar-arrow" stroke-linecap="round" stroke-linejoin="round" fill="none">
   <path d="${arrow}" stroke="#241b11" stroke-opacity=".44" stroke-width="12"/>
   <path d="${arrow}" stroke="white" stroke-width="10"/>
   <path d="${arrow}" stroke="#f87521" stroke-width="6"/>
 </g>
 <path id="click-pointer" transform="translate(472 70)" fill="white" stroke="#171a21" stroke-width="1.9" stroke-linejoin="round" d="M0 0v25l6.8-6.1 5.3 11 5.3-2.5-5.2-11h9Z"/>`,
  );
}

/** Give the popup a visible edge without extending its background or scaling its controls. */
export function framedPopup(
  shot: Capture["ready"],
  theme: Theme,
  overlay = "",
  floating = false,
) {
  const inset = floating ? 12 : 10;
  // Only the transparent canvas grows. Allow 66 px for the file and 2 px for its shadow.
  const extra = floating ? 68 : 0;
  const box = `width="${shot.width}" height="${shot.height}" rx="12"`;
  const dark = theme === "dark";
  return svg(
    (shot.width + inset * 2 + extra) * 2,
    (shot.height + inset * 2) * 2,
    `<defs>
 <filter id="popup-shadow" x="-10%" y="-10%" width="120%" height="120%">
 <feGaussianBlur stdDeviation="3"/>
 </filter>
 <clipPath id="popup"><rect ${box}/></clipPath>
 </defs>
 <g transform="scale(2) translate(${inset} ${inset})">
 <rect ${box} y="2" fill="#101828" opacity="${dark ? ".52" : ".24"}" filter="url(#popup-shadow)"/>
 <g clip-path="url(#popup)">${popupImage(shot)}${floating ? "" : overlay}</g>
 <rect ${box} fill="none" stroke="${dark ? "#7b8490" : "#9099a5"}" stroke-width="1.5"/>
 ${floating ? overlay : ""}
 </g>`,
  );
}

/** A captured popup plus the file thumbnail and pointer that browser screenshots omit. */
export function skinDrag(
  capture: Pick<Capture, "theme" | "texture" | "choose" | "drop">,
  phase: "choose" | "drop",
) {
  const floating = phase === "choose";
  const { width, height } = capture[phase];
  const dark = capture.theme === "dark";
  // Before drop the 144 px card straddles the right edge. Inside the popup
  // it shrinks to 108 px to clear the localized drop prompt.
  const scale = floating ? 1 : 0.75;
  const x = floating ? width - 78 : width / 2 - 72 * scale;
  const y = floating ? 54 : height - 146;
  const pointer = floating
    ? `translate(${x + 82} ${y + 116})`
    : `translate(${x + 86} ${y + 65})`;
  const line = dark ? "#ffa15f" : "#a64b11";
  return framedPopup(
    capture[phase],
    capture.theme,
    `
 <defs>
 <pattern id="squares" width="16" height="16" patternUnits="userSpaceOnUse">
 <rect width="16" height="16" fill="${dark ? "#737981" : "#a4afbb"}"/>
 <path d="M0 0h8v8H0zM8 8h8v8H8z" fill="white" opacity=".22"/>
 </pattern>
 <filter id="shadow" x="-50%" y="-50%" width="200%" height="200%"><feDropShadow dx="0" dy="5" stdDeviation="6" flood-color="#091222" flood-opacity=".34"/></filter>
 </defs>
 ${
   floating
     ? `<g fill="none" stroke="${line}" stroke-width="4" stroke-linecap="round" stroke-linejoin="round">
 <path d="M425 218Q421 273 303 286" stroke-dasharray="5 9"/>
 <path d="M315 272 298 286l21 9"/></g>`
     : ""
 }
 <g transform="translate(${x} ${y}) scale(${scale})">
 <rect width="144" height="144" rx="12" fill="${dark ? "#343a43" : "white"}" stroke="${dark ? "#656e7b" : "#d0d6dd"}" filter="url(#shadow)"/>
 <rect x="8" y="8" width="128" height="128" rx="4" fill="url(#squares)"/>
 <image href="${capture.texture}" x="8" y="8" width="128" height="128" style="image-rendering:pixelated"/>
 </g>
 <g transform="${pointer}">
 <path d="M0 0 3 34 11 26 19 41 26 37 18 22 30 21Z" fill="#17202c" stroke="white" stroke-width="2.4" stroke-linejoin="round"/>
 <circle cx="30" cy="30" r="9.5" fill="#288146" stroke="white" stroke-width="2"/>
 <path d="M25 30h10M30 25v10" stroke="white" stroke-width="2.4"/>
 </g>`,
    floating,
  );
}
