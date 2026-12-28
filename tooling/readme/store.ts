import { readFileSync } from "node:fs";
import { chromium, type Page } from "@playwright/test";
import { APP_VERSION, LOCALES } from "../../src/shared/constants.ts";
import { publish, storeSteps } from "./assets.ts";
import { readBaseline, renderReport } from "./store-manifest.ts";

import { verifyStorePng } from "./store-png.ts";

const captions = {
  en: [
    [
      "From skin to avatar",
      "See your Minecraft skin on the Skindex canvas in one click.",
    ],
    [
      "Drop in a skin",
      "Choose a 64 × 64 PNG up to 5 MiB. Your image stays on your device.",
    ],
    [
      "Preview every pixel",
      "See the face and outer layer together before you draw.",
    ],
    [
      "Save when ready",
      "Keep editing or undo your changes. You choose when to click Save.",
    ],
  ],
  "zh-CN": [
    [
      "把皮肤画成头像",
      "轻点一下，把 Minecraft 皮肤的头像绘制到 Skindex 画布上。",
    ],
    [
      "拖入一张皮肤",
      "选择 64 × 64 的 PNG 图片，最大 5 MiB。图片仅在本地处理。",
    ],
    ["先看看每个像素", "头部与外层会合成一张 8 × 8 头像，确认效果后再绘制。"],
    ["满意后再保存", "你可以继续编辑或撤销，最后在网页上点击 Save。"],
  ],
  "zh-TW": [
    [
      "將造型畫成頭像",
      "按一下就能把 Minecraft 造型的頭像繪製到 Skindex 畫布上。",
    ],
    ["拖入造型", "選擇 64 × 64 的 PNG 圖片，最大 5 MiB。圖片僅在本機處理。"],
    ["預覽每個像素", "先確認頭部與外層合成的 8 × 8 頭像，再繪製到畫布。"],
    ["滿意後再儲存", "你可以繼續編輯或復原。完成後，在網頁上按一下 Save。"],
  ],
  ja: [
    [
      "スキンをアバターに",
      "Minecraft のスキンから、ワンクリックで Skindex のキャンバスに描画。",
    ],
    [
      "スキンをドロップ",
      "64 × 64 の PNG を選択。最大 5 MiB まで、画像は端末内で処理します。",
    ],
    [
      "描く前にプレビュー",
      "顔と外側のレイヤーを重ねた 8 × 8 のアバターを確認できます。",
    ],
    [
      "保存はお好みのタイミングで",
      "描画後も編集や取り消しができます。完成したらページの Save をクリック。",
    ],
  ],
  ko: [
    [
      "스킨을 아바타로",
      "한 번의 클릭으로 Minecraft 스킨을 Skindex 캔버스에 그려 보세요.",
    ],
    [
      "스킨을 끌어 놓으세요",
      "최대 5 MiB의 64 × 64 PNG를 선택하세요. 이미지는 기기에서만 처리됩니다.",
    ],
    [
      "그리기 전에 미리 보기",
      "얼굴과 겉 레이어를 합친 8 × 8 아바타를 확인하세요.",
    ],
    [
      "원할 때 저장하세요",
      "계속 편집하거나 실행을 취소할 수 있어요. 완성되면 웹페이지에서 Save를 누르세요.",
    ],
  ],
  ru: [
    [
      "Из скина в аватар",
      "Перенесите лицо со скина Minecraft на холст Skindex одним нажатием.",
    ],
    [
      "Перетащите скин",
      "Выберите PNG 64 × 64 до 5 МиБ. Изображение обрабатывается только на вашем устройстве.",
    ],
    [
      "Проверьте детали",
      "Посмотрите, как сочетаются лицо и внешний слой, прежде чем рисовать.",
    ],
    [
      "Сохраните результат",
      "Продолжайте править или отмените действие. Когда всё готово, нажмите Save на сайте.",
    ],
  ],
} as const;

const downloadCaptions = {
  en: [
    "Download your avatar",
    "Save a crisp PNG for your profile. Pick a preset or set a custom size up to 2048\u00a0×\u00a02048 pixels.",
  ],
  "zh-CN": [
    "下载你的头像",
    "挑选预设或自定义边长，最大可达 2048\u00a0×\u00a02048 像素。保存为 PNG，换上你的社交头像。",
  ],
  "zh-TW": [
    "下載你的頭像",
    "選擇預設尺寸或自訂邊長，最大可達 2048\u00a0×\u00a02048 像素。儲存為 PNG，換上你的社群頭像。",
  ],
  ja: [
    "アバターを保存",
    "プリセットから選ぶか、最大 2048\u00a0×\u00a02048 ピクセルまでサイズを指定。PNG で保存してプロフィール画像に使えます。",
  ],
  ko: [
    "아바타 다운로드",
    "기본 크기를 고르거나 최대 2048\u00a0×\u00a02048 픽셀까지 직접 지정하세요. PNG로 저장해 프로필 사진으로 쓸 수 있어요.",
  ],
  ru: [
    "Скачайте аватар",
    "Выберите готовый размер или задайте свой до 2048\u00a0×\u00a02048 пикселей. Сохраните PNG для профиля.",
  ],
} as const;

const styles = readFileSync(new URL("./store.css", import.meta.url), "utf8");
function image(path: string, format: "svg+xml" | "webp") {
  return `data:image/${format};base64,${readFileSync(path).toString("base64")}`;
}
const fox = image("public/icons/icon.svg", "svg+xml");

async function layout(page: Page, markup: string) {
  await page.setContent(
    `<!doctype html><meta charset="utf-8"><style>${styles}</style>${markup}`,
  );
  await page.evaluate(async () => {
    await document.fonts.ready;
    await Promise.all(Array.from(document.images, (img) => img.decode()));
  });
}

async function render(page: Page) {
  const images = new Map<string, Buffer>();
  const extra = new Map<string, Buffer>();
  for (const locale of LOCALES) {
    for (const [index, step] of [...storeSteps, "download-dark"].entries()) {
      const [heading, description] =
        step === "download-dark"
          ? downloadCaptions[locale]
          : (captions[locale][index] ?? []);
      if (!heading || !description)
        throw new Error(`Missing caption for ${locale}/${step}`);
      const src = image(`.reports/readme/${locale}/${step}.webp`, "webp");
      const wide = step === "draw-light" || step === "save-dark";
      await layout(
        page,
        `<body lang="${locale}" class="${step.endsWith("-dark") ? "dark" : ""} ${wide ? "wide" : ""}">
        <div class="bg"></div>
        <header><img src="${fox}" alt="">Skindex Avatar Drawer</header>
        <section><h1></h1><p></p></section>
        <main><img src="${src}" alt=""></main>
        <footer>${step === "download-dark" ? "" : storeSteps.map((_, i) => `<i class="${i === index ? "on" : ""}"></i>`).join("")}</footer>
      </body>`,
      );
      await page.evaluate(
        async ([title, body]) => {
          const box = document.querySelector("section");
          const h = box?.querySelector("h1");
          const p = box?.querySelector("p");
          if (!box || !h || !p) throw new Error("Missing store caption");
          h.textContent = title;
          p.textContent = body;
          await document.fonts.ready;
          while (
            (box.getBoundingClientRect().height > 480 ||
              h.scrollWidth > box.clientWidth) &&
            Number.parseInt(getComputedStyle(h).fontSize, 10) > 40
          )
            h.style.fontSize = `${Number.parseInt(getComputedStyle(h).fontSize, 10) - 2}px`;
          const bounds = box.getBoundingClientRect();
          if (
            bounds.top <= 120 ||
            bounds.bottom >= 700 ||
            box.scrollWidth > box.clientWidth
          )
            throw new Error(`Caption overflow: ${title}`);
        },
        [heading, description] as const,
      );
      const path = `${locale}/${index + 1}-${step}.png`;
      const bytes = await page.screenshot();
      if (step === "download-dark") {
        verifyStorePng(bytes, { path, width: 1280, height: 800 });
        extra.set(path, bytes);
      } else images.set(path, bytes);
    }
    console.log(`Rendered ${locale} store screenshots`);
  }
  await page.setViewportSize({ width: 440, height: 280 });
  const stars = [
    [66, 54, 27],
    [358, 167, 28],
    [94, 186, 13],
    [323, 38, 14],
  ];
  await layout(
    page,
    `<div class="tile"><div><img src="${fox}" alt=""></div>${stars.map(([x, y, w]) => `<span style="left:${x}px;top:${y}px;width:${w}px;height:${w}px"></span>`).join("")}</div>`,
  );
  images.set("tile-440x280.png", await page.screenshot());
  return { images, extra };
}

const browser = await chromium.launch({ channel: "chromium" });
try {
  const page = await browser.newPage({
    viewport: { width: 1280, height: 800 },
    offline: true,
  });
  const { images, extra } = await render(page);
  const added = publish(process.cwd(), ".reports/store-extra", extra);
  console.log(
    `Checked ${extra.size} optional download posters in .reports/store-extra, changed ${added}.`,
  );
  const updated = publish(process.cwd(), ".reports/store", images);
  console.log(renderReport(process.cwd(), images, readBaseline()));
  console.log(
    `Checked ${images.size} store images for v${APP_VERSION} in .reports/store, changed ${updated}.`,
  );
} finally {
  await browser.close();
}
