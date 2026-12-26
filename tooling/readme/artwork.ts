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
