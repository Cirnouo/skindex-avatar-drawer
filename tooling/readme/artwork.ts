import type { Theme } from "./assets.ts";
import type { Capture } from "./capture.ts";

function svg(width: number, height: number, body: string) {
  return {
    width,
    height,
    source: `<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}" viewBox="0 0 ${width} ${height}">${body}</svg>`,
  };
}

export function badge(
  label: string,
  value: string,
  left: number,
  right: number,
  accent: string,
) {
  if (!/^[a-zA-Z0-9.+ -]+$/.test(value)) throw new Error("Invalid badge text");
  const width = left + right;
  return svg(
    width,
    20,
    `<title>${label} ${value}</title>
  <rect width="${left}" height="20" fill="#505050"/><rect x="${left}" width="${right}" height="20" fill="${accent}"/>
  <g font-family="Verdana,Arial,sans-serif" font-size="11" fill="white" text-anchor="middle">
    <text x="${left / 2}" y="14">${label}</text><text x="${left + right / 2}" y="14">${value}</text>
  </g>`,
  );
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

export function detail(shot: Capture["ready"]) {
  return strip(
    shot.width,
    shot.height,
    `<image href="${shot.src}" width="${shot.width}" height="${shot.height}"/>`,
  );
}

/** A captured popup plus the file thumbnail and pointer that browser screenshots omit. */
export function skinDrag(
  capture: Pick<Capture, "theme" | "texture" | "choose" | "drop">,
  phase: "choose" | "drop",
) {
  const floating = phase === "choose";
  const { src, width, height } = capture[phase];
  const dark = capture.theme === "dark";
  const frame = floating ? 12 : 0;
  // Use 4 or 3 output pixels per skin texel and leave the drop label clear.
  const scale = floating ? 1 : 0.75;
  const x = floating ? width - 66 : width / 2 - 72 * scale;
  const y = floating ? 66 : height - 146;
  const pointer = floating ? "412 182" : `${x + 86} ${y + 65}`;
  const surface = capture.choose.background;
  const line = dark ? "#ffa15f" : "#a64b11";
  return strip(
    width + (floating ? 92 : 0),
    height + frame * 2,
    `
 <defs>
 <pattern id="squares" width="16" height="16" patternUnits="userSpaceOnUse">
 <rect width="16" height="16" fill="${dark ? "#737981" : "#a4afbb"}"/>
 <path d="M0 0h8v8H0zM8 8h8v8H8z" fill="white" opacity=".22"/>
 </pattern>
 <filter id="shadow" x="-50%" y="-50%" width="200%" height="200%"><feDropShadow dx="0" dy="5" stdDeviation="6" flood-color="#091222" flood-opacity=".34"/></filter>
 <clipPath id="popup"><rect x="${frame}" y="${frame}" width="${width}" height="${height}" rx="10"/></clipPath>
 </defs>
 <rect width="100%" height="100%" fill="${surface}"/>
 <image href="${src}" x="${frame}" y="${frame}" width="${width}" height="${height}" clip-path="url(#popup)"/>
 ${
   floating
     ? `<g fill="none" stroke="${line}" stroke-width="4" stroke-linecap="round" stroke-linejoin="round">
 <path d="M437 230Q433 285 315 298" stroke-dasharray="5 9"/>
 <path d="M327 284 310 298l21 9"/></g>`
     : ""
 }
 <g transform="translate(${x} ${y}) scale(${scale})">
 <rect width="144" height="144" rx="12" fill="${dark ? "#343a43" : "white"}" stroke="${dark ? "#656e7b" : "#d0d6dd"}" filter="url(#shadow)"/>
 <rect x="8" y="8" width="128" height="128" rx="4" fill="url(#squares)"/>
 <image href="${capture.texture}" x="8" y="8" width="128" height="128" style="image-rendering:pixelated"/>
 </g>
 <g transform="translate(${pointer})">
 <path d="M0 0 3 34 11 26 19 41 26 37 18 22 30 21Z" fill="#17202c" stroke="white" stroke-width="2.4" stroke-linejoin="round"/>
 <circle cx="30" cy="30" r="9.5" fill="#288146" stroke="white" stroke-width="2"/>
 <path d="M25 30h10M30 25v10" stroke="white" stroke-width="2.4"/>
 </g>`,
  );
}
