const symbols = {
  globe:
    '<circle cx="12" cy="12" r="9.6"/><ellipse cx="12" cy="12" rx="4.1" ry="9.6"/><path d="M2.4 12h19.2M4.4 6.4Q12 9 19.6 6.4M4.4 17.6Q12 15 19.6 17.6"/>',
  theme:
    '<path class="rays" d="M12 2v2m0 16v2M2 12h2m16 0h2M4.9 4.9l1.4 1.4m11.4 11.4 1.4 1.4M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4"/><path class="disc" d="M12 7.5C9.515 7.5 7.5 9.515 7.5 12C7.5 14.485 9.515 16.5 12 16.5C14.485 16.5 16.5 14.485 16.5 12C16.5 10.807 16.026 9.662 15.182 8.818C14.338 7.974 13.193 7.5 12 7.5Z"/>',
  folder:
    '<path d="M2.5 18V6A2 2 0 0 1 4.5 4H10l2.5 3H19a2 2 0 0 1 2 2v2M3 19l2.6-8h16.2l-2.2 7a2.7 2.7 0 0 1-2.6 2H4.5a2 2 0 0 1-2-2"/>',
  minus: '<path d="M5 12h14"/>',
  plus: '<path d="M5 12h14M12 5v14"/>',
  drop: '<path d="M12 2v13m-5-5 5 5 5-5"/><path d="M3 14v5a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2v-5"/>',
  shield:
    '<path d="M12 2c3 2 5 3 8 3v6q0 7.5-8 11-8-3.5-8-11V5c3 0 5-1 8-3z"/><path d="m8.5 11.5 2.5 2.6 4.6-4.6"/>',
  pen: '<path d="M14 6 18 10M4 16 17 3a1.4 1.4 0 0 1 2 0l2 2a1.4 1.4 0 0 1 0 2L8 20l-5 1zM4 16l4 4"/>',
  tick: '<path d="m5 12 4.3 4.5L20 6"/>',
  close: '<path d="M6 6l12 12M6 18 18 6"/>',
  swap: '<path d="M4 7h16l-4-4M20 17H4l4 4"/>',
  link: '<path d="M11 5H5a2 2 0 0 0-2 2v12a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2v-6M14 3h7v7M21 3 10 14"/>',
  error:
    '<rect x="3" y="3" width="18" height="18" rx="4"/><path d="m3 17 6-6 4 4 3-3 5 5M8 7h1v1H8z"/>',
  spinner: '<path d="M21 12a9 9 0 1 1-9-9"/>',
};
export function icon(name: keyof typeof symbols) {
  return `<svg class="icon" aria-hidden="true" viewBox="0 0 24 24">${symbols[name]}</svg>`;
}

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
  "zh-TW":
    '<rect width="30" height="30" fill="#e60012"/><path fill="#002b7f" d="M0 0h17v16H0z"/><g fill="white" transform="translate(9 9)"><path transform="rotate(0)" d="M0-6 .75-3.3h-1.5Z"/><path transform="rotate(30)" d="M0-6 .75-3.3h-1.5Z"/><path transform="rotate(60)" d="M0-6 .75-3.3h-1.5Z"/><path transform="rotate(90)" d="M0-6 .75-3.3h-1.5Z"/><path transform="rotate(120)" d="M0-6 .75-3.3h-1.5Z"/><path transform="rotate(150)" d="M0-6 .75-3.3h-1.5Z"/><path transform="rotate(180)" d="M0-6 .75-3.3h-1.5Z"/><path transform="rotate(210)" d="M0-6 .75-3.3h-1.5Z"/><path transform="rotate(240)" d="M0-6 .75-3.3h-1.5Z"/><path transform="rotate(270)" d="M0-6 .75-3.3h-1.5Z"/><path transform="rotate(300)" d="M0-6 .75-3.3h-1.5Z"/><path transform="rotate(330)" d="M0-6 .75-3.3h-1.5Z"/><circle r="2.8"/></g>',
  en: `<rect width="30" height="30" fill="#fff"/><path stroke="#bc2541" stroke-width="2.3" d="M0 1h30M0 5.7h30M0 10.4h30M0 15h30M0 19.6h30M0 24.2h30M0 28.8h30"/><path fill="#294b88" d="M0 0h16v16H0z"/><path stroke="white" stroke-width="1.5" stroke-dasharray="1.2 2.1" d="M1 2h15M2 5h14M1 8h15M2 11h14M1 14h15"/>`,
  ja: '<rect width="30" height="30" fill="#fff"/><circle cx="15" cy="15" r="8" fill="#bc002d"/>',
  ko: '<rect width="30" height="30" fill="#fff"/><g transform="rotate(32 15 15)"><circle cx="15" cy="15" r="7" fill="#0047a0"/><path d="M8 15a7 7 0 0 1 14 0a3.5 3.5 0 0 0-7 0a3.5 3.5 0 0 1-7 0" fill="#cd2e3a"/><path stroke="#121418" d="M3 11v8M5 11v8M7 11v8M23 11v3m0 2v3M25 11v3m0 2v3M27 11v3m0 2v3"/></g><path transform="rotate(-32 15 15)" stroke="#121418" d="M3 11v8M5 11v3m0 2v3M7 11v8M23 11v3m0 2v3M25 11v8M27 11v3m0 2v3"/>',
  ru: '<path fill="#fff" d="M0 0h30v10H0z"/><path fill="#1648a4" d="M0 10h30v10H0z"/><path fill="#dc322f" d="M0 20h30v10H0z"/>',
};
export function flag(locale: keyof typeof flags) {
  return `<svg aria-hidden="true" class="flag" viewBox="0 0 30 30">${flags[locale]}</svg>`;
}
