import { createHash } from "node:crypto";
import { readFileSync } from "node:fs";
import { expect, type Page, test } from "@playwright/test";
import { LOCALES } from "../src/shared/constants.ts";
import { description } from "../tooling/edge-listing.ts";
import { updateGallery } from "../tooling/edge-page.ts";
import { storeSteps } from "../tooling/readme/assets.ts";
import { partnerFixture } from "./fixtures/partner.ts";

test.use({
  offline: true,
  serviceWorkers: "block",
  trace: "off",
  screenshot: "off",
  video: "off",
});
const productId = "8be0b838-519e-4ff6-b751-d0557ffec781";
const address =
  "https://partner.microsoft.com/zh-cn/dashboard/microsoftedge/" +
  productId +
  "/packages/dashboard";
const files = LOCALES.flatMap((locale) =>
  storeSteps.map((step, i) => {
    const path = `${locale}/${i + 1}-${step}.png`,
      bytes = Buffer.from(path);
    return {
      locale,
      path,
      slot: i + 1,
      bytes,
      sha256: createHash("sha256").update(bytes).digest("hex"),
      status: "unverified",
    };
  }),
);
async function portal(page: Page, mode = "", progressFile?: string) {
  const traffic: string[] = [];
  await page.route("**/*", (r) => {
    const url = r.request().url();
    if (url === address)
      return r.fulfill({
        contentType: "text/html",
        body: partnerFixture(mode),
      });
    if (url.startsWith("https://image.example.test/"))
      return r.fulfill({
        contentType: "image/svg+xml",
        body: '<svg xmlns="http://www.w3.org/2000/svg" width="350" height="218"><rect width="100%" height="100%"/></svg>',
      });
    traffic.push("unexpected");
    return r.abort();
  });
  page.on("filechooser", () => traffic.push("filechooser"));
  page.on("popup", () => traffic.push("popup"));
  await page.goto(address);
  const progress: string[] = [];
  let digest = "";
  const options = {
    tileBytes: (() => {
      const png = Buffer.alloc(32);
      png.set([137, 80, 78, 71, 13, 10, 26, 10]);
      png.writeUInt32BE(440, 16);
      png.writeUInt32BE(280, 20);
      return png;
    })(),
    progressFile,
    productId,
    version: "2.3.4",
    publisher: "Test studio",
    files,
    apply: false,
    reviewed: false,
    recheck: async () => {},
    onProgress: (locale: string, state: string) => {
      progress.push(`${locale} ${state}`);
    },
    listing: {
      initialize: false,
      source: {
        edge: 3,
        artwork: 4,
        tagSha: "a".repeat(40),
        operationId: "example",
        report: "b".repeat(64),
      },
      preview: (_state: string, d: string) => {
        digest = d;
      },
    },
  };
  return {
    traffic,
    options,
    progress,
    inspect: () => updateGallery(page, options),
    token: () => digest,
  };
}
for (const mode of ["legacy", "current"])
  test(`saves four images from a ${mode} gallery without touching Publish`, async ({
    page,
  }) => {
    test.setTimeout(90000);
    const s = await portal(page, mode);
    await s.inspect();
    await updateGallery(page, {
      ...s.options,
      apply: true,
      reviewed: true,
      listing: { ...s.options.listing, reviewedDraft: s.token() },
    });
    expect(
      await page.evaluate(() => [
        localStorage.saved,
        localStorage.add,
        localStorage.remove,
        localStorage.forbidden,
      ]),
    ).toEqual(["6", "24", mode === "legacy" ? "30" : "24", undefined]);
    const rows = await page.evaluate(
      (languages) =>
        languages.map((l) =>
          JSON.parse(localStorage[l]).map(
            (item: { name: string }) => item.name,
          ),
        ),
      LOCALES,
    );
    expect(rows).toEqual(
      LOCALES.map(() => storeSteps.map((step, i) => `${i + 1}-${step}.png`)),
    );
    expect(s.traffic).toEqual([]);
  });
test("refuses a stale draft before touching any gallery", async ({ page }) => {
  const s = await portal(page);
  await expect(
    updateGallery(page, {
      ...s.options,
      apply: true,
      reviewed: true,
      listing: { ...s.options.listing, reviewedDraft: "c".repeat(64) },
    }),
  ).rejects.toThrow("CHECK_REQUIRED");
  expect(await page.evaluate(() => localStorage.length)).toBe(0);
});
test("resumes after an interrupted save and never replaces a verified language twice", async ({
  page,
}, info) => {
  test.setTimeout(120000);
  const progressFile = info.outputPath("progress.json");
  const s = await portal(page, "legacy", progressFile);
  const apply = async () => {
    await s.inspect();
    await updateGallery(page, {
      ...s.options,
      apply: true,
      reviewed: true,
      listing: { ...s.options.listing, reviewedDraft: s.token() },
    });
  };
  let stopped = false;
  const progress = s.options.onProgress;
  s.options.onProgress = (locale, state) => {
    progress(locale, state);
    if (state === "SAVED" && !stopped) {
      stopped = true;
      throw Error("interrupted");
    }
  };
  await expect(apply()).rejects.toThrow("CHECK_REQUIRED");
  expect(await page.evaluate(() => localStorage.saved)).toBe("1");
  await page.goto(address);
  await apply();
  await apply();
  expect(s.progress.slice(-6).every((item) => item.endsWith("VERIFIED"))).toBe(
    true,
  );
  expect(
    await page.evaluate(() => [
      localStorage.saved,
      localStorage.add,
      localStorage.remove,
    ]),
  ).toEqual(["6", "24", "30"]);
  const log = readFileSync(progressFile, "utf8");
  expect(log).not.toMatch(/https:|Test studio|Preserve|token=test/);
  await page.evaluate((l) => {
    const rows = JSON.parse(localStorage[l]);
    rows[0].id = "conflict";
    localStorage[l] = JSON.stringify(rows);
  }, LOCALES[0]);
  await expect(s.inspect()).rejects.toThrow("CHECK_REQUIRED");
  expect(s.traffic).toEqual([]);
});
test("adds a missing zh-TW listing only after separate review and reopens the saved artwork", async ({
  page,
}, info) => {
  test.setTimeout(120000);
  const s = await portal(page, "missing", info.outputPath("progress.json"));
  await s.inspect();
  const edit = {
    ...s.options,
    apply: true,
    reviewed: true,
    listing: { ...s.options.listing, reviewedDraft: s.token() },
  };
  await expect(updateGallery(page, edit)).rejects.toThrow("CHECK_REQUIRED");
  expect(await page.evaluate(() => localStorage.length)).toBe(0);
  await updateGallery(page, {
    ...edit,
    listing: { ...edit.listing, initialize: true },
  });
  await s.inspect();
  expect(s.progress.slice(-6).every((x) => x.endsWith("VERIFIED"))).toBe(true);
  expect(
    await page.evaluate(() => [
      localStorage.created,
      localStorage.assets,
      localStorage.saved,
      localStorage.add,
      localStorage.remove,
      localStorage["desczh-TW"],
      localStorage.forbidden,
    ]),
  ).toEqual(["1", "2", "6", "24", "20", description, undefined]);
  expect(description).toHaveLength(285);
  expect(s.traffic).toEqual([]);
});
test("rejects hidden image dimensions without editing a partial draft", async ({
  page,
}) => {
  const s = await portal(page, "hidden-dimension");
  await s.inspect();
  expect(s.progress).toContain("zh-TW PARTIAL");
  await expect(
    updateGallery(page, {
      ...s.options,
      apply: true,
      reviewed: true,
      listing: {
        ...s.options.listing,
        initialize: true,
        reviewedDraft: s.token(),
      },
    }),
  ).rejects.toThrow("CHECK_REQUIRED");
  await expect(page.locator("app-language-details textarea")).toHaveValue(
    description,
  );
  expect(await page.evaluate(() => localStorage.length)).toBe(0);
  expect(s.traffic).toEqual([]);
});
test("reviews six localized detail pages without touching the draft", async ({
  page,
}) => {
  const s = await portal(page);
  await s.inspect();
  expect(s.progress).toHaveLength(6);
  expect(s.token()).toMatch(/^[a-f0-9]{64}$/);
  expect(s.traffic).toEqual([]);
  expect(await page.evaluate(() => localStorage.length)).toBe(0);
});
for (const mode of ["padded", "validated", "delayed", "busy-close"]) {
  test(`reads localized Partner Center controls: ${mode}`, async ({ page }) => {
    page.setDefaultTimeout(4000);
    const s = await portal(page, mode);
    await s.inspect();
    expect(s.progress).toHaveLength(6);
    expect(s.token()).toMatch(/^[a-f0-9]{64}$/);
    expect(await page.evaluate(() => localStorage.length)).toBe(0);
    expect(s.traffic).toEqual([]);
  });
}
for (const reason of [
  "warning",
  "late-warning",
  "misleading-owner",
  "misplaced-alert",
  "duplicate-edit",
  "other-account",
  "pending",
  "foreign-package",
  "wrong-language",
  "hidden-language",
  "hidden-status",
  "hidden-caption",
  "caption",
  "extra",
  "unexpected",
  "reordered",
]) {
  test(`refuses a changed Partner Center page: ${reason}`, async ({ page }) => {
    const s = await portal(page, reason);
    await expect(s.inspect()).rejects.toThrow("CHECK_REQUIRED");
    expect(s.token()).toBe("");
    expect(await page.evaluate(() => localStorage.length)).toBe(0);
    expect(s.traffic).toEqual([]);
  });
}
