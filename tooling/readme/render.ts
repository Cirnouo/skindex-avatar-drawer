import { readFileSync } from "node:fs";
import { chromium, type Page } from "@playwright/test";
import { LOCALES } from "../../src/shared/constants.ts";
import { badge, detail, hero, skinDrag } from "./artwork.ts";
import { outputRoot, pair, publish, themes } from "./assets.ts";
import { capture } from "./capture.ts";
import { browsers, installBadge } from "./install.ts";

async function encode(page: Page, name: string, art: ReturnType<typeof hero>) {
  const vector = Buffer.from(art.source);
  const src = `data:image/svg+xml;base64,${vector.toString("base64")}`;
  const format = name.endsWith(".webp") ? "image/webp" : "image/png";
  const encoded = await page.evaluate(
    async ({ src, width, height, format, dual }) => {
      async function decode(uri: string) {
        const img = new Image();
        img.src = uri;
        await img.decode();
        if (img.naturalWidth !== width || img.naturalHeight !== height)
          throw new Error("Invalid artwork dimensions");
        return img;
      }
      const canvas = document.createElement("canvas");
      canvas.width = width;
      canvas.height = height;
      const ctx = canvas.getContext("2d");
      if (!ctx) throw new Error("Missing canvas context");
      ctx.drawImage(await decode(src), 0, 0);
      const uri = canvas.toDataURL(format, 0.96);
      if (!uri.startsWith(`data:${format};base64,`))
        throw new Error("Unexpected output format");
      ctx.drawImage(await decode(uri), 0, 0);
      // Posters and controls have an orange action on both sides of the center.
      if (dual) {
        for (const x of [0, width / 2]) {
          const data = ctx.getImageData(x, 0, width / 2, height).data;
          let orange = 0;
          for (let i = 0; i < data.length; i += 4) {
            if (
              (data[i] ?? 0) > 230 &&
              (data[i + 1] ?? 0) > 110 &&
              (data[i + 2] ?? 255) < 135
            )
              orange++;
          }
          if (orange < 1000)
            throw new Error("Missing action in rendered image");
        }
      }
      return uri.slice(uri.indexOf(",") + 1);
    },
    {
      src,
      width: art.width,
      height: art.height,
      format,
      dual: /\/(hero|choose|preview)-/.test(name),
    },
  );
  return name.endsWith(".svg") ? vector : Buffer.from(encoded, "base64");
}

const output = outputRoot(process.argv.slice(2));
const images = new Map<string, Buffer>();
const browser = await chromium.launch({ channel: "chromium" });
try {
  const page = await browser.newPage({ offline: true });
  const add = async (name: string, art: ReturnType<typeof hero>) => {
    images.set(name, await encode(page, name, art));
  };
  for (const locale of LOCALES) {
    console.log(`Capturing ${locale}`);
    for (const browser of browsers)
      await add(
        `${locale}/install-${browser}.svg`,
        installBadge(browser, locale),
      );
    const shots = pair(
      locale,
      await capture(locale, "light"),
      await capture(locale, "dark"),
    );
    for (const theme of themes) {
      await add(`${locale}/hero-${theme}.webp`, hero(theme, ...shots));
      await add(
        `${locale}/hero-narrow-${theme}.webp`,
        hero(theme, ...shots, 1160),
      );
    }
    for (const shot of shots) {
      const suffix = `${shot.theme}.webp`;
      await add(`${locale}/link-${suffix}`, detail(shot.link));
      await add(`${locale}/choose-${suffix}`, skinDrag(shot, "choose"));
      await add(`${locale}/drop-${suffix}`, skinDrag(shot, "drop"));
      await add(`${locale}/preview-${suffix}`, detail(shot.ready));
      await add(`${locale}/draw-${suffix}`, detail(shot.drawn));
      if (locale === "en") {
        await add(`open-${suffix}`, detail(shot.open));
        await add(`save-${suffix}`, detail(shot.save));
      }
    }
  }
  const pkg = JSON.parse(readFileSync("package.json", "utf8"));
  const version = JSON.parse(
    readFileSync(".output/e2e/chrome-mv3/manifest.json", "utf8"),
  ).manifest_version;
  const { latest, downloads } = JSON.parse(
    readFileSync(new URL("./releases.json", import.meta.url), "utf8"),
  );
  if (
    !Number.isSafeInteger(downloads) ||
    downloads < 0 ||
    (latest !== null && typeof latest !== "string")
  )
    throw new Error("Invalid release snapshot");
  const release = latest ?? "Unreleased";
  await add(
    "chrome.svg",
    badge("WebExtension", `MV${version}`, 102, 38, "#a6491d"),
  );
  await add(
    "release.svg",
    badge(
      "Release",
      release,
      54,
      Math.max(55, release.length * 7 + 10),
      "#4f6279",
    ),
  );
  await add(
    "downloads.svg",
    badge(
      "Downloads",
      String(downloads),
      73,
      Math.max(23, String(downloads).length * 8 + 12),
      "#30648a",
    ),
  );
  await add("node.svg", badge("Node.js", pkg.engines.node, 56, 64, "#3b7244"));
  await add(
    "pnpm.svg",
    badge("pnpm", pkg.packageManager.split("@")[1], 45, 63, "#935d10"),
  );
  await add(
    "wxt.svg",
    badge("WXT", pkg.devDependencies.wxt, 40, 58, "#247362"),
  );
  await add("license.svg", badge("License", "MIT", 53, 32, "#655783"));
} finally {
  await browser.close();
}
const updated = publish(process.cwd(), output, images);
console.log(`Checked ${images.size} assets in ${output}, changed ${updated}.`);
