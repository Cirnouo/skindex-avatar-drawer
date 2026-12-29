import { createHash } from "node:crypto";
import { deflateSync } from "node:zlib";
import { expect, type Page, test } from "@playwright/test";
import { LOCALES, PNG_SIGNATURE } from "../src/shared/constants.ts";
import { description } from "../tooling/edge-listing.ts";
import { updateGallery } from "../tooling/edge-page.ts";
import { click } from "../tooling/edge-portal.ts";
import { guardDashboard } from "../tooling/edge-session.ts";
import { product } from "../tooling/edge-update.ts";
import { storeSteps } from "../tooling/readme/assets.ts";
import { chunk } from "./fixtures/png.ts";

test.use({
  offline: true,
  serviceWorkers: "block",
  screenshot: "off",
  trace: "off",
  video: "off",
});

test("a blocked iframe leaves the Edge dashboard open", async ({ page }) => {
  const dashboard = `https://partner.microsoft.com/dashboard/microsoftedge/${product}/packages/dashboard`;
  const other = "https://frame.example.test/status";
  await page.route(dashboard, (route) =>
    route.fulfill({
      contentType: "text/html",
      body: "<main>Test studio</main>",
    }),
  );
  await page.goto(dashboard);
  await guardDashboard(page.context(), page, "Test studio", async () => {
    const blocked = page.waitForEvent(
      "requestfailed",
      (r) => r.url() === other,
    );
    await page.evaluate((src) => {
      const child = document.createElement("iframe");
      child.src = src;
      document.body.append(child);
    }, other);
    expect((await blocked).failure()?.errorText).toBe("net::ERR_FAILED");
    await expect(page.getByRole("main")).toHaveText("Test studio");
    await expect(page).toHaveURL(dashboard);
  });
});

test("an extra tab interrupts the review without closing either page", async ({
  page,
  context,
}) => {
  const dashboard = `https://partner.microsoft.com/dashboard/microsoftedge/${product}/packages/dashboard`;
  await page.route(dashboard, (route) =>
    route.fulfill({ contentType: "text/html", body: "<main>Studio</main>" }),
  );
  await page.goto(dashboard);
  const other = "https://frame.example.test/status";
  let blocked = false;
  await expect(
    guardDashboard(context, page, "Test studio", async () => {
      const second = await context.newPage();
      const request = second.waitForEvent(
        "requestfailed",
        (r) => r.url() === other,
      );
      await second.setContent(`<iframe src="${other}"></iframe>`);
      blocked = (await request).failure()?.errorText === "net::ERR_FAILED";
    }),
  ).rejects.toThrow("AUTH_REQUIRED");
  expect(blocked).toBe(true);
  expect(context.pages()).toHaveLength(2);
  await expect(page.getByRole("main")).toHaveText("Studio");
});

test("a challenge cancels a pending click and returns control to the maintainer", async ({
  page,
  context,
}) => {
  const dashboard = `https://partner.microsoft.com/dashboard/microsoftedge/${product}/packages/dashboard`;
  await page.route(dashboard, (route) =>
    route.fulfill({
      contentType: "text/html",
      body: '<button onclick="this.textContent=\'Saved\'">Save</button><div style="position:fixed;inset:0"></div>',
    }),
  );
  await page.goto(dashboard);
  const button = page.getByRole("button");
  const overlay = page.locator("div");
  // Trigger the challenge during Playwright's click actionability check.
  await page.addLocatorHandler(
    overlay,
    async () => {
      await page.evaluate(() => window.alert("synthetic challenge"));
      await overlay.evaluate((el) => el.remove());
    },
    { times: 1 },
  );
  let cancelled = false;
  await expect(
    guardDashboard(context, page, "Test studio", async (_, __, signal) => {
      await click(button, signal).catch(() => {
        cancelled = true;
      });
    }),
  ).rejects.toThrow("AUTH_REQUIRED");
  expect(cancelled).toBe(true);
  await expect(overlay).toHaveCount(0);
  await expect(button).toHaveText("Save");
  await button.click();
  await expect(button).toHaveText("Saved");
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
    const bytes = picture(language * storeSteps.length + index + 1);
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
  // Color 2 is the intended replacement for slot 2 in the first language.
  const retired = picture(mode === "legacy-target" ? 2 : 221);
  const progress: string[] = [];
  const unexpected: string[] = [];
  page.on("filechooser", () => unexpected.push("chooser"));
  page.on("popup", () => unexpected.push("popup"));
  page.on("dialog", (dialog) => {
    unexpected.push("dialog");
    void dialog.dismiss();
  });
  const separator = mode === "wrapped" ? "<br>" : " ";
  const html = `<!doctype html><meta charset="utf-8"><main>
    <h1>Skindex Avatar Drawer</h1>
    <p>Publisher:${separator}Test studio</p><p>Package version:${separator}1.2.3</p>
    <p>Status: <span ${mode === "hidden-draft" ? "hidden" : ""}>${mode === "closed" ? "In review" : "Draft"}</span></p>
    <label>Listing description<textarea>Keep this text</textarea></label>
    <div role="tablist">${names.map((name) => `<button type="button" role="tab">${name}</button>`).join("")}</div>
    <button id="create" type="button" hidden>Add Chinese (Traditional)</button>
    <section role="tabpanel"><div id="detail"></div><fieldset><legend>Screenshots</legend><ol></ol></fieldset></section>
    ${mode === "extra-panel" ? '<section role="tabpanel" hidden><textarea>Other</textarea></section>' : ""}
    <button id="save" disabled>Save changes</button>
    <button onclick="localStorage.event='publish'">Publish</button>
    <p role="status"></p>
    <script>
      const mode = ${JSON.stringify(mode)};
      const initial = ${JSON.stringify(gallery.map((f) => (mode === "fresh" ? uri(previous) : mode !== "legacy-only" && f.status === "changed" ? "https://assets.example.test/original.png?token=synthetic" : uri(f.bytes))))};
      const tabs = [...document.querySelectorAll('[role=tab]')];
      const create=document.querySelector("#create");
      const tw=${LOCALES.indexOf("zh-TW")};
      const translated=${JSON.stringify(description)};
      const initializing=mode.startsWith('tw-');
      if((mode==='tw-absent'||mode==='tw-unknown')&&!localStorage.created){
        tabs[tw].remove();
        create.hidden=mode==='tw-unknown';
      }
      create.onclick=()=>{
        localStorage.added=Number(localStorage.added||0)+1;
        tabs[tw-1].after(tabs[tw]);
        create.hidden=true;
        select(tw);
        save.disabled=false;
      };
      const save = document.querySelector('#save');
      if(mode==="hidden-save"){
        save.setAttribute("aria-label","Save");
        save.innerHTML="Sa<span hidden>ve</span>";
      }
      if(mode==="wrapped")save.innerHTML="Save changes<span hidden> to draft</span>";
      let language, images;
      function select(i) {
        language = i;
        tabs.forEach((tab, n) => tab.setAttribute('aria-selected', String(i === n)));
        document.querySelector('[role=tabpanel]').setAttribute('aria-label', tabs[i].textContent);
        images = JSON.parse(localStorage.getItem(i)) || initial.slice(i*${storeSteps.length},(i+1)*${storeSteps.length});
        if(mode.startsWith("legacy")&&!localStorage.getItem(i))
          images.push(mode==="legacy-duplicate" ? images[0] : "${uri(retired)}");
        if(mode==="legacy-only"&&images.length===4)images.push("");
        if(mode==="short")images.pop();
        const detail=document.querySelector("#detail");
        detail.replaceChildren();
        if(i===tw&&mode!=="no-description"){
          const field=document.createElement("textarea");
          field.name="description";
          field.setAttribute("aria-label","Description");
          field.value=!initializing?translated:localStorage.desc||(mode==="tw-conflict"?"Different text":mode==="tw-partial"?translated:"");
          field.oninput=()=>{save.disabled=false;};
          detail.append(field);
          if(initializing&&!localStorage.getItem(i)) images=images.map((src,n)=>mode==="tw-partial"&&n%2===0?src:"");
        }else if(i!==tw){
          const field=document.createElement("textarea");
          field.name="description";
          field.value="Listing for "+tabs[i].textContent;
          detail.append(field);
        }
        const list = document.querySelector('ol');
        list.replaceChildren();
        images.forEach((src, index) => {
          const item = document.createElement('li');
          const number = mode === 'order' && index === 1 ? 3 : index + 1;
          item.innerHTML = '<img width="80" alt="Screenshot ' + number + '"><input type=file accept="image/png" aria-label="Replace screenshot ' + number + '">';
          const image = item.querySelector('img');
          image.src = src;
          const input = item.querySelector('input');
          if(!src){
            image.remove();
            input.setAttribute("aria-label","Add screenshot "+number);
            if(mode==="legacy-only"&&number===5)input.remove();
          }
          if (mode === 'missing' && i === 4) input.remove();
          if(number===5&&src&&!(mode==='legacy-absent'&&i===5)){
            const remove=document.createElement("button");
            remove.type="button";
            remove.textContent="Delete screenshot 5";
            if(mode==="legacy-misleading"){
              remove.setAttribute("aria-label",remove.textContent);
              remove.textContent="Publish";
            }
            remove.onclick=()=>{
              localStorage.removed=Number(localStorage.removed||0)+1;
              images.pop();
              if(mode==="legacy-only"){
                image.remove();
                remove.remove();
                input.setAttribute("aria-label","Add screenshot 5");
                input.disabled=true;
              }else item.remove();
              save.disabled=false;
            };
            item.append(remove);
          }
          input.onchange = () => {
            const file = input.files[0];
            localStorage.log = (localStorage.log || '') + ' ' + i + '/' + file.name;
            const reader = new FileReader();
            reader.onload = () => {
              if(!src){
                item.prepend(image);
                input.setAttribute("aria-label","Replace screenshot "+number);
              }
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
        if(initializing && language===tw){
         localStorage.desc=document.querySelector("#detail textarea").value;
         localStorage.created="1";
        }
        save.disabled = true;
        if(mode==="tw-timeout")return;
        document.querySelector('[role=status]').textContent = 'Changes saved';
      };
      select(mode==="tw-absent"?2:0);
    </script></main>`;
  await page.context().route("**/*", (route) =>
    route.request().url() ===
    "https://assets.example.test/original.png?token=synthetic"
      ? route.fulfill({
          contentType: "image/png",
          body: mode === "transcoded" ? picture(221) : previous,
        })
      : route.request().isNavigationRequest()
        ? route.fulfill({ contentType: "text/html; charset=utf-8", body: html })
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
      writes: localStorage.getItem("log") ?? "",
      event: localStorage.getItem("event") ?? "",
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

test("reads publisher and version on separate lines and ignores hidden Save notes", async ({
  page,
}) => {
  const h = await setup(page, "wrapped");
  await updateGallery(page, { ...h.options, apply: false });
  expect(h.progress).toEqual(LOCALES.map((l) => `${l}/CHANGE_REQUIRED`));
  expect(await h.observed()).toEqual({ saves: 0, writes: "", event: "" });
  expect(h.unexpected).toEqual([]);
});

for (const mode of ["hidden-draft", "hidden-save"]) {
  test(`rejects ${mode} text before uploading or saving`, async ({ page }) => {
    const h = await setup(page, mode);
    await expect(updateGallery(page, h.options)).rejects.toThrow(
      "CHECK_REQUIRED",
    );
    expect(await h.observed()).toEqual({ saves: 0, writes: "", event: "" });
    expect(h.progress).toEqual([]);
    expect(h.unexpected).toEqual([]);
  });
}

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
  "short",
  "lost",
  "concurrent",
  "description",
  "closed",
  "transcoded",
  "no-description",
  "extra-panel",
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

for (const mode of ["tw-conflict", "tw-unknown", "tw-timeout"]) {
  test(`stops without publishing or retrying on ${mode}`, async ({ page }) => {
    const h = await setup(page, mode);
    let token = "";
    const listing = {
      source,
      initialize: false,
      preview: (_state: string, value: string) => {
        token = value;
      },
    };
    const options = { ...h.options, reviewed: true, listing };
    if (mode === "tw-timeout")
      await updateGallery(page, { ...options, apply: false });
    await expect(
      updateGallery(page, {
        ...options,
        listing: { ...listing, initialize: true, reviewedDraft: token },
      }),
    ).rejects.toThrow("CHECK_REQUIRED");
    const after = await h.observed();
    expect(after.saves).toBe(mode === "tw-timeout" ? 1 : 0);
    if (mode !== "tw-timeout") expect(after.writes).toBe("");
    expect(after.event).toBe("");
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

test("requires initial review before assigning all 24 slots in order", async ({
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

const source = {
  edge: 91,
  artwork: 92,
  tagSha: "c".repeat(40),
  report: "d".repeat(64),
  operationId: "upload-1",
};
for (const mode of [
  "legacy",
  "legacy-only",
  "legacy-absent",
  "legacy-duplicate",
  "legacy-target",
  "legacy-misleading",
])
  test(`checks the fifth numbered image before removing it in all languages: ${mode}`, async ({
    page,
  }) => {
    const h = await setup(page, mode);
    let token = "";
    const listing = {
      source,
      initialize: false,
      preview: (state: string, digest: string) => {
        expect(state).toBe("EXISTING");
        token = digest;
      },
    };
    const preview = () =>
      updateGallery(page, { ...h.options, listing, apply: false });
    if (mode !== "legacy" && mode !== "legacy-only") {
      await expect(preview()).rejects.toThrow("CHECK_REQUIRED");
      expect(await h.observed()).toEqual({ saves: 0, writes: "", event: "" });
      expect(await page.evaluate(() => localStorage.removed)).toBeUndefined();
      return;
    }
    await preview();
    expect(token).toMatch(/^[a-f0-9]{64}$/);
    expect(h.progress).toEqual(LOCALES.map((l) => `${l}/REVIEW_REQUIRED`));
    const edit = {
      ...h.options,
      listing: { ...listing, reviewedDraft: token },
      reviewed: true,
    };
    await updateGallery(page, edit);
    const first = await h.observed();
    expect(first.saves).toBe(6);
    expect(first.writes).toBe(
      mode === "legacy-only"
        ? ""
        : names.map((_, i) => ` ${i}/2-choose-dark.png`).join(""),
    );
    expect(first.event).toBe("");
    expect(await page.evaluate(() => localStorage.removed)).toBe("6");
    await preview();
    expect(h.progress.slice(-6)).toEqual(LOCALES.map((l) => `${l}/VERIFIED`));
    expect(await h.observed()).toEqual(first);
    expect(h.unexpected).toEqual([]);
  });

for (const [mode, state] of [
  ["tw-absent", "MISSING"],
  ["tw-empty", "EMPTY"],
  ["tw-partial", "PARTIAL"],
] as const) {
  test(`reviews and safely initializes ${state} Traditional Chinese details`, async ({
    page,
  }) => {
    const h = await setup(page, mode);
    let token = "";
    const listing = {
      source,
      initialize: false,
      preview: (observed: string, sha: string) => {
        expect(observed).toBe(state);
        token = sha;
      },
    };
    const options = { ...h.options, reviewed: true, listing };
    await updateGallery(page, { ...options, apply: false });
    const approved = token;
    expect(approved).toMatch(/^[0-9a-f]{64}$/);
    await expect(updateGallery(page, options)).rejects.toThrow(
      "CHECK_REQUIRED",
    );
    const consent = { ...listing, initialize: true, reviewedDraft: approved };
    await expect(
      updateGallery(page, {
        ...options,
        listing: { ...consent, source: { ...source, edge: 93 } },
      }),
    ).rejects.toThrow("CHECK_REQUIRED");
    expect(await h.observed()).toEqual({ saves: 0, writes: "", event: "" });
    expect(await page.evaluate(() => localStorage.added)).toBeUndefined();
    await updateGallery(page, { ...options, listing: consent });
    expect(await page.evaluate(() => localStorage.desc)).toBe(description);
    expect(await page.evaluate(() => Number(localStorage.added || 0))).toBe(
      state === "MISSING" ? 1 : 0,
    );
    const after = await h.observed();
    expect(after.saves).toBe(LOCALES.length);
    expect(
      after.writes.split(" ").filter((item) => item.startsWith("1/")),
    ).toEqual(
      storeSteps.flatMap((step, index) =>
        state === "PARTIAL" && index % 2 === 0
          ? []
          : [`1/${index + 1}-${step}.png`],
      ),
    );
    expect(after.event).toBe("");
    h.progress.length = 0;
    await updateGallery(page, { ...options, listing: consent });
    expect(h.progress).toEqual(LOCALES.map((l) => `${l}/VERIFIED`));
    expect(await h.observed()).toEqual(after);
    expect(h.unexpected).toEqual([]);
  });
}
