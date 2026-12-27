import { readFileSync } from "node:fs";
import { expect, type Page } from "@playwright/test";
import { PAGE_CONTRACT } from "../../src/shared/constants.ts";

// Only the offline editor gets this presentation. Keep its native canvas and Save control.
const logo = readFileSync(
  new URL("../../src/popup/skindex_logo.svg", import.meta.url),
).toString("base64");
const tools = [
  "M4 15 15 4l5 5L9 20H4zM13 6l5 5",
  "M3 14 14 3l7 7-10 11H9zM7 10l7 7M9 21h12",
  "M9 13 19 3q3-1 2 2L12 16M11 15q1 7-9 6 2-2 2-5 2-4 7-1",
  "M6 21H3v-3L15 6l3 3zM12 6l6 6M15 7l4-4q3 0 2 3l-4 4",
  "M12 3 2 13l8 8 10-10L10 1M3 13h15M21 16l-2 4q2 3 4 0z",
  "M9 5 3 11l6 6M3 11h10q7 0 7 9",
  "M15 5l6 6-6 6M21 11h-10q-7 0-7 9",
]
  .map((d) => `<svg viewBox="0 0 24 24"><path d="${d}"/></svg>`)
  .join("");

const presets = [
  "#a66b40",
  "#67925b",
  "#79488b",
  "#c87d8a",
  "#4e7794",
  "#987951",
  "#a85039",
  "#56767a",
]
  .map(
    (color, i) => `<svg viewBox="0 0 8 8" shape-rendering="crispEdges">
<rect width="8" height="8" fill="${color}"/>
<path fill="#fff" opacity=".32" d="M1 2h6v5H1zM0 0h2v1H0zM6 0h2v2H6z"/>
<path fill="${color}" d="${i % 2 ? "M0 0h8v3H5V2H2v2H0z" : "M3 2h2v5H3z"}"/>
<path fill="white" d="M1 4h2v1H1zM5 4h2v1H5z"/><path fill="#29222b" d="M2 4h1v1H2zM5 4h1v1H5zM3 6h2v1H3z"/>
</svg>`,
  )
  .join("");

export async function prepareEditor(page: Page) {
  await page.setViewportSize({ width: 592, height: 392 });
  await page.addStyleTag({ path: "tooling/readme/editor.css" });
  await page.evaluate(
    ({ logo, tools, presets }) => {
      document.querySelector("h1")?.remove();
      document.body.insertAdjacentHTML(
        "afterbegin",
        `
 <header><img alt="The Skindex" src="data:image/svg+xml;base64,${logo}">Avatar Maker</header>
 <aside>${tools}</aside>
 <section><div class="color"></div><div class="hue"></div><div class="swatch">#123456</div></section>
 <section class="presets">Preset Avatars<div>${presets}</div></section>
 <span>Cancel</span>
 <img id="success" hidden alt="Drawn">
 `,
      );
    },
    { logo, tools, presets },
  );
  return editorShot(page);
}

async function editorShot(page: Page) {
  await page.evaluate(async () => {
    await document.fonts.ready;
    await Promise.all(
      [...document.images].filter((i) => !i.hidden).map((i) => i.decode()),
    );
  });
  const { width, height } = page.viewportSize() ?? { width: 0, height: 0 };
  if (!width || !height) throw new Error("Missing editor viewport");
  const png = await page.screenshot({
    clip: { x: 0, y: 0, width, height },
    animations: "disabled",
  });
  return {
    width,
    height,
    src: `data:image/png;base64,${png.toString("base64")}`,
  };
}

export async function showDrawing(
  page: Page,
  pixels: number[],
  popup: string,
  reminder: string,
) {
  const hint = page.locator(`#${PAGE_CONTRACT.reminderId}`);
  await expect(hint).toHaveText(reminder);
  await expect(hint).toBeVisible();
  // Compare the whole destination with the popup preview before showing either step.
  await page.evaluate(
    ({ pixels, contract, popup }) => {
      const canvas = document.querySelector<HTMLCanvasElement>(
        contract.canvasSelector,
      );
      const image = document.querySelector<HTMLImageElement>("#success");
      const size = contract.canvasSize;
      const data = canvas
        ?.getContext("2d")
        ?.getImageData(0, 0, size, size).data;
      if (!image || !data || pixels.length !== contract.gridSize ** 2 * 4)
        throw new Error("Missing editor or preview");
      for (let y = 0; y < size; y++) {
        for (let x = 0; x < size; x++) {
          const tile =
            Math.floor(y / contract.blockSize) * contract.gridSize +
            Math.floor(x / contract.blockSize);
          for (let c = 0; c < 4; c++)
            if (data[(y * size + x) * 4 + c] !== pixels[tile * 4 + c])
              throw new Error("Editor differs from the preview");
        }
      }
      image.src = popup;
      image.hidden = false;
    },
    { pixels, contract: PAGE_CONTRACT, popup },
  );
  const success = page.locator("#success");
  // The reminder resets all styles inline. Hide it only during the Draw capture.
  const display = await hint.evaluate((node) => {
    const original = node.style.display;
    node.style.display = "none";
    return original;
  });
  await expect(hint).toBeHidden();
  const drawn = await editorShot(page);
  await expect(success).toBeVisible();
  await expect(success).toBeInViewport({ ratio: 1 });
  await success.evaluate((node) => node.remove());
  await hint.evaluate((node, original) => {
    node.style.display = original;
  }, display);

  const button = page.locator("#native-save");
  await button.hover();
  await expect(hint).toHaveText(reminder);
  await expect(hint).toBeVisible();
  const tip = await hint.boundingBox();
  const target = await button.boundingBox();
  if (
    !tip ||
    !target ||
    tip.y + tip.height > target.y ||
    tip.x > target.x + target.width / 2 ||
    tip.x + tip.width < target.x + target.width / 2
  )
    throw new Error("The reminder must point to the Save button");
  const save = await editorShot(page);
  await expect(hint).toBeVisible();
  return { drawn, save };
}
