import { createHash } from "node:crypto";
import { expect, type Page, test } from "@playwright/test";
import { LOCALES } from "../src/shared/constants.ts";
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
    const path = locale + "/" + (i + 1) + "-" + step + ".png",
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
async function portal(page: Page, mode = "") {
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
    productId,
    version: "2.3.4",
    publisher: "Test studio",
    files,
    apply: false,
    reviewed: false,
    recheck: async () => {},
    onProgress: (locale: string, state: string) =>
      progress.push(locale + " " + state),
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
test("replaces one at a time despite identical names, never using Publish", async ({
  page,
}) => {
  test.setTimeout(90000);
  const s = await portal(page);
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
  ).toEqual(["6", "24", "24", undefined]);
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
for (const reason of [
  "other-account",
  "pending",
  "foreign-package",
  "wrong-language",
  "caption",
  "extra",
]) {
  test("refuses a changed Partner Center page: " + reason, async ({ page }) => {
    const s = await portal(page, reason);
    await expect(s.inspect()).rejects.toThrow("CHECK_REQUIRED");
    expect(await page.evaluate(() => localStorage.length)).toBe(0);
  });
}
