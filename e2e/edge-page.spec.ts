import { createHash } from "node:crypto";
import { deflateSync } from "node:zlib";
import { expect, type Page, test } from "@playwright/test";
import { LOCALES, PNG_SIGNATURE } from "../src/shared/constants.ts";
import { updateGallery } from "../tooling/edge-page.ts";
import { storeSteps } from "../tooling/readme/assets.ts";
import { chunk } from "./fixtures/png.ts";

test.use({
  offline: true,
  serviceWorkers: "block",
  screenshot: "off",
  trace: "off",
  video: "off",
});
const productId = "8be0b838-519e-4ff6-b751-d0557ffec781";
const url = `https://partner.microsoft.com/dashboard/microsoftedge/extensions/${productId}/overview`;
const names = [
  "Chinese (Simplified)",
  "Chinese (Traditional)",
  "English",
  "Japanese",
  "Korean",
  "Russian",
];
const digest = (bytes: Buffer) =>
  createHash("sha256").update(bytes).digest("hex");
const uri = (bytes: Buffer) =>
  `data:image/png;base64,${bytes.toString("base64")}`;
function picture(color: number) {
  const header = Buffer.alloc(13);
  header.writeUInt32BE(1280);
  header.writeUInt32BE(800, 4);
  header[8] = 8;
  header[9] = 2;
  const row = Buffer.alloc(1280 * 3 + 1, color);
  row[0] = 0;
  return Buffer.concat([
    Buffer.from(PNG_SIGNATURE),
    chunk("IHDR", header),
    chunk("IDAT", deflateSync(Buffer.concat(Array(800).fill(row)))),
    chunk("IEND", Buffer.alloc(0)),
  ]);
}
const previous = picture(220);
const gallery = LOCALES.flatMap((locale, language) =>
  storeSteps.map((step, index) => {
    const bytes = picture(language * 4 + index + 1);
    return {
      locale,
      slot: index + 1,
      path: `${locale}/${index + 1}-${step}.png`,
      bytes,
      sha256: digest(bytes),
      adoptedSha256: digest(previous),
      status: index === 1 ? "changed" : "unchanged",
    };
  }),
);

async function setup(page: Page, mode = "") {
  const progress: string[] = [];
  const unexpected: string[] = [];
  page.on("filechooser", () => unexpected.push("chooser"));
  page.on("popup", () => unexpected.push("popup"));
  page.on("dialog", (dialog) => {
    unexpected.push("dialog");
    void dialog.dismiss();
  });
  const html = `<!doctype html><main>
    <h1>Skindex Avatar Drawer</h1>
    <p>Publisher: Test studio</p><p>Package version: 1.2.3</p><p>Status: ${mode === "closed" ? "In review" : "Draft"}</p>
    <label>Listing description<textarea>Keep this text</textarea></label>
    <div role="tablist">${names.map((name) => `<button type="button" role="tab">${name}</button>`).join("")}</div>
    <section role="tabpanel"><fieldset><legend>Screenshots</legend><ol></ol></fieldset></section>
    <button id="save" disabled>Save changes</button>
    <button onclick="localStorage.event='publish'">Publish</button>
    <p role="status"></p>
    <script>
      const mode = ${JSON.stringify(mode)};
      const initial = ${JSON.stringify(gallery.map((f) => (mode === "fresh" ? uri(previous) : f.status === "changed" ? "https://assets.example.test/original.png?token=synthetic" : uri(f.bytes))))};
      const tabs = [...document.querySelectorAll('[role=tab]')];
      const save = document.querySelector('#save');
      let language, images;
      function select(i) {
        language = i;
        tabs.forEach((tab, n) => tab.setAttribute('aria-selected', String(i === n)));
        document.querySelector('[role=tabpanel]').setAttribute('aria-label', tabs[i].textContent);
        images = JSON.parse(localStorage.getItem(i)) || initial.slice(i*4,i*4+4);
        const list = document.querySelector('ol');
        list.replaceChildren();
        images.forEach((src, index) => {
          const item = document.createElement('li');
          const number = mode === 'order' && index === 1 ? 3 : index + 1;
          item.innerHTML = '<img width="80" alt="Screenshot ' + number + '"><input type=file accept="image/png" aria-label="Replace screenshot ' + number + '">';
          const image = item.querySelector('img');
          image.src = src;
          const input = item.querySelector('input');
          if (mode === 'missing' && i === 4) input.remove();
          input.onchange = () => {
            const file = input.files[0];
            localStorage.log = (localStorage.log || '') + ' ' + i + '/' + file.name;
            const reader = new FileReader();
            reader.onload = () => {
              images[index] = image.src = reader.result;
              save.disabled = false;
              if (mode === 'concurrent') item.nextElementSibling.querySelector('img').src = images[0];
              if (mode === 'description') document.querySelector('textarea').value = "External edit";
            };
            reader.readAsDataURL(file);
          };
          list.append(item);
        });
      }
      tabs.forEach((tab, i) => { tab.onclick = () => select(i); });
      save.onclick = () => {
        localStorage.saves = Number(localStorage.saves || 0) + 1;
        if (mode !== 'lost') localStorage.setItem(language, JSON.stringify(images));
        save.disabled = true;
        document.querySelector('[role=status]').textContent = 'Changes saved';
      };
      select(0);
    </script></main>`;
  await page.context().route("**/*", (route) =>
    route.request().url() ===
    "https://assets.example.test/original.png?token=synthetic"
      ? route.fulfill({
          contentType: "image/png",
          body: mode === "transcoded" ? picture(221) : previous,
        })
      : route.request().isNavigationRequest()
        ? route.fulfill({ contentType: "text/html", body: html })
        : route.abort(),
  );
  await page.goto(url);
  const options = {
    productId,
    publisher: "Test studio",
    version: "1.2.3",
    files: gallery,
    apply: true,
    reviewed: false,
    recheck: async () => {},
    onProgress: (locale: string, state: string) => {
      progress.push(`${locale}/${state}`);
    },
  };
  const observed = () =>
    page.evaluate(() => ({
      saves: Number(localStorage.saves || 0),
      writes: localStorage.log || "",
      event: localStorage.event || "",
    }));
  return { options, progress, unexpected, observed };
}

test("preflights all six galleries, saves only the changed slots and resumes without writing", async ({
  page,
}) => {
  const h = await setup(page);
  await updateGallery(page, { ...h.options, apply: false });
  expect(await h.observed()).toEqual({ saves: 0, writes: "", event: "" });
  expect(h.progress).toEqual(LOCALES.map((l) => `${l}/CHANGE_REQUIRED`));
  h.progress.length = 0;
  await updateGallery(page, h.options);
  expect(h.progress).toEqual(LOCALES.map((l) => `${l}/SAVED`));
  const after = await h.observed();
  expect(after).toEqual({
    saves: LOCALES.length,
    writes: names.map((_, i) => ` ${i}/2-choose-dark.png`).join(""),
    event: "",
  });
  h.progress.length = 0;
  await updateGallery(page, h.options);
  expect(h.progress).toEqual(LOCALES.map((l) => `${l}/VERIFIED`));
  expect(await h.observed()).toEqual(after);
  expect(h.unexpected).toEqual([]);
});

test("stops before writing on wrong origin, product, publisher, version, approval or missing review", async ({
  page,
}) => {
  const h = await setup(page);
  for (const override of [
    { productId: "8be0b838-519e-4ff6-b751-d0557ffec782" },
    { publisher: "Other studio" },
    { version: "1.2.4" },
    { files: gallery.slice(1) },
    {
      files: gallery.map((f) => ({
        ...f,
        status: "unverified",
        adoptedSha256: undefined,
      })),
    },
    {
      recheck: async () => {
        throw new Error("private details");
      },
    },
  ])
    await expect(
      updateGallery(page, { ...h.options, ...override }),
    ).rejects.toThrow("CHECK_REQUIRED");
  expect(await h.observed()).toEqual({ saves: 0, writes: "", event: "" });
  await page.goto(
    url.replace("partner.microsoft.com", "partner.microsoft.com.example.test"),
  );
  await expect(updateGallery(page, h.options)).rejects.toThrow(
    "CHECK_REQUIRED",
  );
  await page.goto("https://login.microsoftonline.com/common/login");
  await expect(updateGallery(page, h.options)).rejects.toThrow("AUTH_REQUIRED");
  expect(h.unexpected).toEqual([]);
});

for (const mode of [
  "order",
  "missing",
  "lost",
  "concurrent",
  "description",
  "closed",
  "transcoded",
]) {
  test(`stops without blind retries on ${mode} gallery evidence`, async ({
    page,
  }) => {
    const h = await setup(page, mode);
    await expect(updateGallery(page, h.options)).rejects.toThrow(
      "CHECK_REQUIRED",
    );
    expect((await h.observed()).saves).toBe(mode === "lost" ? 1 : 0);
    expect(h.progress).toEqual([]);
    expect(h.unexpected).toEqual([]);
  });
}

test("rechecks pending approval before saving and reports only confirmed locales", async ({
  page,
}) => {
  const h = await setup(page);
  h.options.recheck = async () => {
    if ((await h.observed()).writes.includes("1/"))
      throw new Error("approval changed");
  };
  await expect(updateGallery(page, h.options)).rejects.toThrow(
    "CHECK_REQUIRED",
  );
  expect((await h.observed()).saves).toBe(1);
  expect(h.progress).toEqual([`${LOCALES[0]}/SAVED`]);
  expect(h.unexpected).toEqual([]);
  await page.reload();
  await updateGallery(page, { ...h.options, recheck: async () => {} });
  expect((await h.observed()).saves).toBe(LOCALES.length);
  expect(h.progress.slice(1)).toEqual(
    LOCALES.map((locale, i) => `${locale}/${i === 0 ? "VERIFIED" : "SAVED"}`),
  );
});

test("requires initial review before assigning all twenty-four slots in order", async ({
  page,
}) => {
  const h = await setup(page, "fresh");
  const files = gallery.map((f) => ({
    ...f,
    adoptedSha256: undefined,
    status: "unverified",
  }));
  await updateGallery(page, { ...h.options, files, apply: false });
  expect(h.progress).toEqual(LOCALES.map((l) => `${l}/REVIEW_REQUIRED`));
  await updateGallery(page, { ...h.options, files, reviewed: true });
  expect(await h.observed()).toEqual({
    saves: LOCALES.length,
    writes: files
      .map((f) => ` ${LOCALES.indexOf(f.locale)}/${f.path.split("/")[1]}`)
      .join(""),
    event: "",
  });
  expect(h.unexpected).toEqual([]);
});
