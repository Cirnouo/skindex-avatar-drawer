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
