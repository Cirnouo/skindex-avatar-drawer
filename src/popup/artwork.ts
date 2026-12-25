const symbols = {
  globe:
    '<circle cx="12" cy="12" r="9.6"/><ellipse cx="12" cy="12" rx="4.1" ry="9.6"/><path d="M2.4 12h19.2M4.4 6.4Q12 9 19.6 6.4M4.4 17.6Q12 15 19.6 17.6"/>',
  sun: '<circle cx="12" cy="12" r="4"/><path d="M12 2v2m0 16v2M2 12h2m16 0h2M4.9 4.9l1.4 1.4m11.4 11.4 1.4 1.4M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4"/>',
  moon: '<path d="M21.4 13.2a9.6 9.6 0 1 1-10.6-10.6 7.5 7.5 0 0 0 10.6 10.6z"/>',
  folder:
    '<path d="M2.5 18V6A2 2 0 0 1 4.5 4H10l2.5 3H19a2 2 0 0 1 2 2v2M3 19l2.6-8h16.2l-2.2 7a2.7 2.7 0 0 1-2.6 2H4.5a2 2 0 0 1-2-2"/>',
  drop: '<path d="M12 2v13m-5-5 5 5 5-5M3 14v5a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2v-5"/>',
  shield:
    '<path d="M12 2c3 2 5 3 8 3v6q0 7.5-8 11-8-3.5-8-11V5c3 0 5-1 8-3z"/><path d="m8.5 11.5 2.5 2.6 4.6-4.6"/>',
  pen: '<path d="M14 6 18 10M4 16 17 3a1.4 1.4 0 0 1 2 0l2 2a1.4 1.4 0 0 1 0 2L8 20l-5 1zM4 16l4 4"/>',
  tick: '<path d="m5 12 4.3 4.5L20 6"/>',
  close: '<path d="M6 6l12 12M6 18 18 6"/>',
  swap: '<path d="M4 7h16l-4-4M20 17H4l4 4"/>',
  link: '<path d="M11 5H5a2 2 0 0 0-2 2v12a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2v-6M14 3h7v7M21 3 10 14"/>',
  return: '<path d="M3 4v6h6M3 10a9 9 0 1 1 .6 6"/>',
  error:
    '<rect x="3" y="3" width="18" height="18" rx="4"/><path d="m3 17 6-6 4 4 3-3 5 5M8 7h1v1H8z"/>',
  spinner: '<path d="M21 12a9 9 0 1 1-9-9"/>',
};
export function icon(name: keyof typeof symbols) {
  return `<svg class="icon" aria-hidden="true" viewBox="0 0 24 24">${symbols[name]}</svg>`;
}

export const sky = `<svg class="sky" viewBox="0 0 396 52" preserveAspectRatio="none" shape-rendering="crispEdges" aria-hidden="true">
  <path fill="#4dccef" d="M0 0H396V35h-12v4h-12v6h-12v-6h-8v-5h-12v-5h-12v6h-12v5h-8v-5h-16v6h-8v6h-12v-5h-8v-6h-16v4h-20v-9h-12v5h-8v4h-12v5h-12v-5h-20v-6h-8v5h-8v5h-12v-5h-8v-6h-16v7h-8v4H92v-7H80v-6H68v5H56v7H44v-5H32v-6H20v4H8v5H0Z"/>
  <path fill="#93dcf3" d="M0 0H396V19H384v5h-8v6h-12v-6h-12v-4h-12v6h-16v-5h-12v-5h-8v6h-12v7h-12v-5h-8v-4h-24v6h-12v-5h-16v-6h-12v6h-8v5h-20v-5h-16v7h-8v4h-12v-6h-12v-5h-12v5h-16v-5H92v-4H80v5H64v7H48v-5H36v-4H20v6H8v-4H0Z"/>
  <path fill="#d1f6ff" d="M0 0H396V8h-16v4h-20V8h-12V4h-20v5h-8v4h-16V8h-8v5h-16V9h-28V5h-12v5h-8v4h-20V9h-16V5h-24v4h-16v5h-20V9h-12V5H96v4H80v4H64V9H52V5H36v4H24V5H0Z"/>
</svg>`;

// Local vector rendition of the site wordmark from the supplied reference.
export const wordmark = `<svg class="wordmark" aria-hidden="true" viewBox="0 0 250 60">
  <path fill="none" stroke="#e94e1b" stroke-width="1.8" d="M0 5.5h10M5 5v14m9-14v14m0-7.5h8M22 5v14m14-13.5h-8v13h8m-8-7h7"/>
  <path fill="#e94e1b" fill-rule="evenodd" d="M22 30l-3 5q-4-3-8-3-4 0-4 3c0 6 17 2 17 14q0 11-13 11-6 0-11-4l3-5q4 3 9 3t5-4C17 44 1 49 1 36q0-10 11-10 6 0 10 4ZM30 27h6v14l12-14h8L43 42l13 17h-8L39 46l-3 4v9h-6ZM60 27h7v32h-7ZM74 27h6l13 21V27h6v32h-6L80 38v21h-6ZM106 27h13q11 0 11 12v8q0 12-11 12h-13Zm6 5.5v21h6q6 0 6-7v-7q0-7-6-7ZM136 27h22v5.5h-15.5V40H156v5.5h-13.5V54H158v5h-22ZM161 27h7l6 11 6-11h7l-9.5 16L187 59h-7l-6-11-6 11h-7l9.5-16Z"/>
  <path fill="#f6921e" d="M208 4l4-4q9 5 12 13c18-2 26 8 26 23 0 14-11 24-27 24-19 0-29-9-29-25q0-16 21-20-1-6-7-11Z"/>
  <path fill="#db761f" d="M238 15q12 5 12 21 0 21-25 24 21-7 13-45Z"/>
  <path fill="white" d="M199 40l16 6c-7 9-14 6-16-6Zm23 6 14-5c-2 12-9 13-14 5Z"/>
  <path fill="#469a32" d="M205 42l5 2q-1 6-4 3Zm20 3 5-2-1 4q-3 2-4-2Z"/>
</svg>`;

// The three illustrations are decorative. They cannot be selected as skins.
export const artwork = `<div class="trio" aria-hidden="true">
<span><svg viewBox="0 0 8 8" shape-rendering="crispEdges">
<path fill="#202338" d="M1 4h1v1h-1ZM6 4h1v1h-1Z"/>
<path fill="#596691" d="M1 0h1v1h-1ZM6 0h1v1h-1ZM0 1h1v1h-1ZM2 1h1v1h-1ZM5 1h1v1h-1ZM7 1h1v1h-1ZM0 2h1v1h-1ZM3 2h1v1h-1ZM4 2h1v1h-1ZM7 2h1v1h-1ZM2 3h1v1h-1ZM5 3h1v1h-1Z"/>
<path fill="#93b7d1" d="M1 2h1v1h-1ZM2 2h1v1h-1ZM5 2h1v1h-1ZM6 2h1v1h-1ZM0 3h1v1h-1ZM1 3h1v1h-1ZM3 3h1v1h-1ZM4 3h1v1h-1ZM6 3h1v1h-1ZM7 3h1v1h-1ZM0 4h1v1h-1ZM2 4h1v1h-1ZM5 4h1v1h-1ZM7 4h1v1h-1Z"/>
<path fill="#fffbf1" d="M3 4h1v1h-1ZM4 4h1v1h-1ZM2 5h1v1h-1ZM5 5h1v1h-1ZM1 6h1v1h-1ZM2 6h1v1h-1ZM3 6h1v1h-1ZM4 6h1v1h-1ZM5 6h1v1h-1ZM6 6h1v1h-1ZM2 7h1v1h-1ZM5 7h1v1h-1Z"/>
<path fill="#f6938e" d="M1 1h1v1h-1ZM6 1h1v1h-1ZM0 5h1v1h-1ZM3 5h1v1h-1ZM4 5h1v1h-1ZM7 5h1v1h-1Z"/>
<path fill="#c5deeb" d="M1 5h1v1h-1ZM6 5h1v1h-1ZM3 7h1v1h-1ZM4 7h1v1h-1Z"/>
</svg></span>
<span><svg viewBox="0 0 8 8" shape-rendering="crispEdges">
<path fill="#2e2132" d="M0 0h1v1h-1ZM7 0h1v1h-1ZM1 4h1v1h-1ZM6 4h1v1h-1ZM3 6h1v1h-1ZM4 6h1v1h-1Z"/>
<path fill="#be452c" d="M0 1h1v1h-1ZM7 1h1v1h-1ZM0 2h1v1h-1ZM7 2h1v1h-1Z"/>
<path fill="#ef6b2c" d="M1 1h1v1h-1ZM6 1h1v1h-1ZM2 2h1v1h-1ZM3 2h1v1h-1ZM4 2h1v1h-1ZM5 2h1v1h-1ZM0 3h1v1h-1ZM1 3h1v1h-1ZM2 3h1v1h-1ZM5 3h1v1h-1ZM6 3h1v1h-1ZM7 3h1v1h-1ZM2 4h1v1h-1ZM5 4h1v1h-1ZM2 5h1v1h-1ZM5 5h1v1h-1Z"/>
<path fill="#ff9944" d="M3 3h1v1h-1ZM4 3h1v1h-1ZM0 4h1v1h-1ZM3 4h1v1h-1ZM4 4h1v1h-1ZM7 4h1v1h-1ZM3 5h1v1h-1ZM4 5h1v1h-1Z"/>
<path fill="#fff6de" d="M1 2h1v1h-1ZM6 2h1v1h-1ZM0 5h1v1h-1ZM1 5h1v1h-1ZM6 5h1v1h-1ZM7 5h1v1h-1ZM1 6h1v1h-1ZM2 6h1v1h-1ZM5 6h1v1h-1ZM6 6h1v1h-1ZM2 7h1v1h-1ZM5 7h1v1h-1Z"/>
<path fill="#ffd19a" d="M3 7h1v1h-1ZM4 7h1v1h-1Z"/>
</svg></span>
<span><svg viewBox="0 0 8 8" shape-rendering="crispEdges">
<path fill="#23503b" d="M1 0h1v1h-1ZM2 0h1v1h-1ZM5 0h1v1h-1ZM6 0h1v1h-1ZM0 1h1v1h-1ZM7 1h1v1h-1ZM2 4h1v1h-1ZM3 4h1v1h-1ZM4 4h1v1h-1ZM5 4h1v1h-1ZM0 6h1v1h-1ZM7 6h1v1h-1ZM1 7h1v1h-1ZM2 7h1v1h-1ZM3 7h1v1h-1ZM4 7h1v1h-1ZM5 7h1v1h-1ZM6 7h1v1h-1Z"/>
<path fill="#82c97b" d="M0 2h1v1h-1ZM2 2h1v1h-1ZM5 2h1v1h-1ZM7 2h1v1h-1ZM0 3h1v1h-1ZM1 3h1v1h-1ZM2 3h1v1h-1ZM5 3h1v1h-1ZM6 3h1v1h-1ZM7 3h1v1h-1ZM0 4h1v1h-1ZM1 4h1v1h-1ZM6 4h1v1h-1ZM7 4h1v1h-1Z"/>
<path fill="#c8e685" d="M1 1h1v1h-1ZM2 1h1v1h-1ZM3 1h1v1h-1ZM4 1h1v1h-1ZM5 1h1v1h-1ZM6 1h1v1h-1ZM3 3h1v1h-1ZM4 3h1v1h-1ZM1 6h1v1h-1ZM2 6h1v1h-1ZM3 6h1v1h-1ZM4 6h1v1h-1ZM5 6h1v1h-1ZM6 6h1v1h-1Z"/>
<path fill="#ffedb4" d="M3 2h1v1h-1ZM4 2h1v1h-1ZM0 5h1v1h-1ZM1 5h1v1h-1ZM2 5h1v1h-1ZM3 5h1v1h-1ZM4 5h1v1h-1ZM5 5h1v1h-1ZM6 5h1v1h-1ZM7 5h1v1h-1Z"/>
<path fill="#222a32" d="M1 2h1v1h-1ZM6 2h1v1h-1Z"/>
</svg></span>
</div>`;

const flags = {
  "zh-CN": `<rect width="30" height="30" fill="#e32c26"/><g fill="#ffde00">${[
    [9, 11, 4.4, 0],
    [15.6, 4.7, 1.46, 29],
    [18.6, 8.3, 1.46, 16],
    [18.6, 12.9, 1.46, 45],
    [15.6, 16.5, 1.46, 31],
  ]
    .map(
      ([x, y, scale, angle]) =>
        `<path transform="translate(${x} ${y})rotate(${angle})scale(${scale})" d="M0-1 .225-.31 .951-.309 .363.118 .588.809 0 .382-.588.809-.363.118-.951-.309-.225-.31Z"/>`,
    )
    .join("")}</g>`,
  en: `<rect width="30" height="30" fill="#fff"/><path stroke="#bc2541" stroke-width="2.3" d="M0 1h30M0 5.7h30M0 10.4h30M0 15h30M0 19.6h30M0 24.2h30M0 28.8h30"/><path fill="#294b88" d="M0 0h16v16H0z"/><path stroke="white" stroke-width="1.5" stroke-dasharray="1.2 2.1" d="M1 2h15M2 5h14M1 8h15M2 11h14M1 14h15"/>`,
  ja: '<rect width="30" height="30" fill="#fff"/><circle cx="15" cy="15" r="8" fill="#bc002d"/>',
  ko: '<rect width="30" height="30" fill="#fff"/><g transform="rotate(32 15 15)"><circle cx="15" cy="15" r="7" fill="#0047a0"/><path d="M8 15a7 7 0 0 1 14 0a3.5 3.5 0 0 0-7 0a3.5 3.5 0 0 1-7 0" fill="#cd2e3a"/><path stroke="#121418" d="M3 11v8M5 11v8M7 11v8M23 11v3m0 2v3M25 11v3m0 2v3M27 11v3m0 2v3"/></g><path transform="rotate(-32 15 15)" stroke="#121418" d="M3 11v8M5 11v3m0 2v3M7 11v8M23 11v3m0 2v3M25 11v8M27 11v3m0 2v3"/>',
  ru: '<path fill="#fff" d="M0 0h30v10H0z"/><path fill="#1648a4" d="M0 10h30v10H0z"/><path fill="#dc322f" d="M0 20h30v10H0z"/>',
};
export function flag(locale: keyof typeof flags) {
  return `<svg aria-hidden="true" class="flag" viewBox="0 0 30 30">${flags[locale]}</svg>`;
}
