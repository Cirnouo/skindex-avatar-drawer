import { createHash } from "node:crypto";
import type { Locator, Page, Response } from "@playwright/test";
import { LOCALES, PNG_SIGNATURE } from "../src/shared/constants.ts";
import {
  description,
  draftDigest,
  type ListingReview,
  listingState,
  type TextState,
} from "./edge-listing.ts";
import { reviewPortal } from "./edge-portal.ts";
import { validateEntry } from "./edge-session.ts";
import { storeSteps } from "./readme/assets.ts";

type Locale = (typeof LOCALES)[number];
type Screenshot = {
  locale: string;
  slot: number;
  path: string;
  bytes: Buffer;
  sha256: string;
  adoptedSha256?: string;
  status: string;
};
export type Options = {
  productId: string;
  publisher: string;
  version: string;
  files: readonly Screenshot[];
  recheck: () => Promise<void>;
  signal?: AbortSignal;
  tileBytes?: Buffer;
  progressFile?: string;
  apply: boolean;
  listing?: ListingReview;
  reviewed: boolean;
  onProgress: (locale: string, state: string) => void;
};

const languages: Record<Locale, RegExp> = {
  en: /^(?:English(?: \(United States\))?|en(?:-US)?)$/i,
  "zh-TW":
    /^(?:Chinese \(Traditional\)|Traditional Chinese|Chinese \(Traditional, Taiwan\)|zh-TW)$/i,
  "zh-CN": /^(?:Chinese \(Simplified\)|Simplified Chinese|zh-CN)$/i,
  ja: /^(?:Japanese|ja(?:-JP)?)$/i,
  ko: /^(?:Korean|ko(?:-KR)?)$/i,
  ru: /^(?:Russian|ru(?:-RU)?)$/i,
};
const timeout = 5000;
const digest = (bytes: Buffer) =>
  createHash("sha256").update(bytes).digest("hex");
const saved = /^(?:changes saved|saved(?: successfully)?)[.!]?$/i;
class SignIn extends Error {}
function requireCheck(value: unknown): asserts value {
  if (!value) throw new Error("CHECK_REQUIRED");
}

function checkedFiles(files: readonly Screenshot[], locale: Locale) {
  return storeSteps.map((step, index) => {
    const slot = index + 1;
    const file = files.find((f) => f.locale === locale && f.slot === slot);
    requireCheck(
      file &&
        file.path === `${locale}/${slot}-${step}.png` &&
        digest(file.bytes) === file.sha256 &&
        ["changed", "unchanged", "unverified"].includes(file.status),
    );
    return file;
  });
}

function checkLocation(page: Page, productId: string, original: string) {
  const url = new URL(page.url());
  if (
    ["login.microsoftonline.com", "login.live.com"].includes(url.hostname) ||
    (url.hostname === "partner.microsoft.com" &&
      /\/login\/?$/i.test(url.pathname))
  )
    throw new SignIn();
  requireCheck(
    page.url() === original && validateEntry(original, productId) === original,
  );
}

// Keep listing text inside the page. Only an ephemeral equality check leaves
// the browser, so a simultaneous edit cannot be bundled into our Save.
async function otherFields(
  main: Locator,
  skipDescription: boolean | "outside" = false,
) {
  const approved =
    skipDescription === true
      ? await detail(main).elementHandle({ timeout })
      : null;
  return main.evaluate(
    async (element, { excluded, outside }) => {
      const values = Array.from(
        element.querySelectorAll(
          "input:not([type=file],[type=hidden],[type=button],[type=submit]),textarea,select,[contenteditable=true]",
        ),
        (node) => {
          // A missing translation has no panel. Compare only the common fields
          // until Add opens it, then require exactly the authorized description.
          if (
            node === excluded ||
            (outside && node.closest('[role="tabpanel"]'))
          )
            return null;
          if (node instanceof HTMLInputElement)
            return [node.name, node.value, node.checked];
          if (
            node instanceof HTMLSelectElement ||
            node instanceof HTMLTextAreaElement
          )
            return [node.name, node.value];
          return node.textContent;
        },
      ).filter((value) => value !== null);
      const data = new TextEncoder().encode(JSON.stringify(values));
      return new Uint8Array(await crypto.subtle.digest("SHA-256", data)).join(
        ",",
      );
    },
    { excluded: approved, outside: skipDescription === "outside" },
  );
}

async function checkDraft(page: Page, options: Options, original: string) {
  checkLocation(page, options.productId, original);
  if (
    await page
      .locator(
        'input[type="password"]:visible,input[autocomplete="username"]:visible',
      )
      .count()
  )
    throw new SignIn();
  const main = page.getByRole("main");
  const title = main.getByRole("heading", {
    name: "Skindex Avatar Drawer",
    exact: true,
  });
  await title.waitFor({ timeout, signal: options.signal });
  const matches = await main.evaluate(
    (element, expected) => {
      // biome-ignore lint/performance/useDomNodeTextContent: Draft fields need rendered line breaks and must exclude hidden status text (edge-page.spec.ts).
      const lines = (element as HTMLElement).innerText
        .split("\n")
        .map((s) => s.trim())
        .filter(Boolean);
      const field = (label: RegExp) => {
        const values = lines.flatMap((line, index) => {
          const prefix = line.match(label)?.[0];
          return prefix
            ? [line.slice(prefix.length).trim() || lines[index + 1]]
            : [];
        });
        return values.length === 1 ? values[0] : undefined;
      };
      return (
        field(/^Publisher(?: name)?(?:\s*:|$)/i) === expected.publisher &&
        field(/^(?:Package )?Version(?:\s*:|$)/i) === expected.version &&
        /^Draft$/i.test(field(/^(?:Submission )?Status(?:\s*:|$)/i) ?? "")
      );
    },
    { publisher: options.publisher, version: options.version },
  );
  requireCheck(matches && !(await main.getByRole("alert").count()));
  const save = main.getByRole("button", { name: /^Save(?: changes)?$/i });
  requireCheck(
    (await save.isVisible()) &&
      (await save.evaluate(
        (node) =>
          node instanceof HTMLButtonElement &&
          // biome-ignore lint/performance/useDomNodeTextContent: Hidden text must not complete the visible Save label (edge-page.spec.ts).
          /^Save(?: changes)?$/i.test(node.innerText.trim()) &&
          !node.hasAttribute("formaction"),
      )),
  );
  return { main, save };
}

// Only inspect bytes the browser obtained while rendering this page. Never
// replay private image URLs or treat a resized/re-encoded preview as evidence.
async function imageDigest(src: string, responses: Map<string, Response>) {
  const prefix = "data:image/png;base64,";
  let bytes: Buffer;
  if (src.startsWith(prefix)) {
    bytes = Buffer.from(src.slice(prefix.length), "base64");
  } else {
    const response = responses.get(src);
    requireCheck(
      response &&
        src.startsWith("https://") &&
        response.status() === 200 &&
        response.headers()["content-type"]?.split(";")[0] === "image/png",
    );
    bytes = await response.body();
  }
  requireCheck(PNG_SIGNATURE.every((byte, i) => bytes[i] === byte));
  return digest(bytes);
}

function addLanguage(main: Locator) {
  return main.getByRole("button", {
    name: /^Add (?:Chinese \(Traditional\)|Traditional Chinese|zh-TW)$/i,
  });
}
async function checkTabs(main: Locator) {
  // This adapter requires a single live language panel. A retained, hidden
  // panel could otherwise be mistaken for the active listing during Save.
  requireCheck((await main.locator('[role="tabpanel"]').count()) === 1);
  const tabs = main.getByRole("tablist");
  requireCheck((await tabs.count()) === 1);
  const present = await gallery(main, "zh-TW").tab.count();
  requireCheck(
    present <= 1 &&
      (await tabs.getByRole("tab").count()) === LOCALES.length - 1 + present,
  );
  for (const locale of LOCALES) {
    requireCheck(
      (await tabs.getByRole("tab", { name: languages[locale] }).count()) ===
        (locale === "zh-TW" ? present : 1),
    );
  }
  if (!present) {
    const button = addLanguage(main);
    requireCheck(
      (await button.count()) === 1 &&
        (await button.isVisible()) &&
        (await button.isEnabled()) &&
        (await button.evaluate(
          (node) =>
            node instanceof HTMLButtonElement &&
            node.type === "button" &&
            !node.hasAttribute("formaction"),
        )),
    );
  }
  return present === 0;
}
function detail(main: Locator) {
  return main
    .getByRole("tabpanel", { name: languages["zh-TW"] })
    .locator('textarea[name="description"]')
    .and(main.getByRole("textbox", { name: /^(?:Listing )?Description$/i }));
}
async function textState(main: Locator): Promise<TextState> {
  const field = detail(main);
  if (!(await field.count())) return "unavailable";
  requireCheck(
    (await field.count()) === 1 &&
      (await field.isVisible()) &&
      (await field.isEditable()),
  );
  return field.evaluate((el, expected) => {
    if (
      !(el instanceof HTMLTextAreaElement) ||
      el.disabled ||
      el.readOnly ||
      (el.maxLength >= 0 && el.maxLength < expected.length)
    )
      return "conflict";
    return !el.value ? "empty" : el.value === expected ? "matches" : "conflict";
  }, description);
}
function gallery(main: Locator, locale: Locale) {
  const name = languages[locale];
  const tab = main.getByRole("tab", { name });
  const panel = main.getByRole("tabpanel", { name });
  const group = panel
    .getByRole("group", { name: /^Screenshots$/i })
    .or(panel.getByRole("region", { name: /^Screenshots$/i }));
  const rows = group.getByRole("listitem");
  const input = (slot: number, empty = false) => {
    const row = rows.nth(slot - 1);
    return row
      .locator('input[type="file"]:not([multiple])')
      .and(
        row.getByLabel(
          new RegExp(`^${empty ? "Add" : "Replace"} screenshot ${slot}$`, "i"),
        ),
      );
  };
  const remove = rows.nth(storeSteps.length).getByRole("button", {
    name: /^Delete screenshot 5$/i,
  });
  return { tab, group, rows, input, remove };
}

async function inspect(
  main: Locator,
  locale: Locale,
  responses: Map<string, Response>,
) {
  const { tab, group, rows, input, remove } = gallery(main, locale);
  requireCheck(
    (await tab.getAttribute("aria-selected", { timeout })) === "true",
  );
  const count = await rows.count();
  requireCheck(
    (await group.isVisible()) &&
      (count === storeSteps.length || count === storeSteps.length + 1),
  );
  // Some layouts leave an empty row, with or without a disabled Add input.
  // Never use that row to upload a fifth image.
  const last = rows.nth(storeSteps.length);
  const spare =
    count > storeSteps.length && !(await last.locator("img").count());
  const slots = spare ? storeSteps.length : count;
  const add = spare ? await input(count, true).count() : 0;
  if (spare)
    requireCheck(
      add <= 1 &&
        (await last
          .locator("input,button,select,textarea,a,[role=button]")
          .count()) === add,
    );
  requireCheck(
    (await group.locator('input[type="file"]').count()) === slots + add,
  );
  const hashes = await Promise.all(
    Array.from({ length: slots }, async (_, index) => {
      const slot = index + 1;
      const image = rows.nth(index).getByRole("img", {
        name: new RegExp(`^Screenshot ${slot}$`, "i"),
      });
      const empty =
        locale === "zh-TW" &&
        (await rows.nth(index).locator("img").count()) === 0;
      const control = input(slot, empty);
      requireCheck(
        (await control.count()) === 1 &&
          (await control.isEnabled()) &&
          (empty || (await image.isVisible())),
      );
      if (empty) return "";
      const src = await image.evaluate(async (node) => {
        if (!(node instanceof HTMLImageElement)) return "";
        await node.decode();
        return node.naturalWidth === 1280 && node.naturalHeight === 800
          ? node.currentSrc
          : "";
      });
      return imageDigest(src, responses);
    }),
  );
  const occupied = hashes.filter(Boolean);
  requireCheck((await group.locator("img").count()) === occupied.length);
  if (slots > storeSteps.length) {
    const fifth = hashes[storeSteps.length];
    requireCheck(
      occupied.length === slots &&
        fifth &&
        hashes.indexOf(fifth) === storeSteps.length &&
        (await remove.count()) === 1 &&
        (await remove.isVisible()) &&
        (await remove.isEnabled()) &&
        (await remove.evaluate(
          (node) =>
            node instanceof HTMLButtonElement &&
            node.type === "button" &&
            // biome-ignore lint/performance/useDomNodeTextContent: A hidden label cannot authorize deletion (edge-page.spec.ts).
            /^Delete screenshot 5$/i.test(node.innerText.trim()) &&
            !node.hasAttribute("formaction") &&
            !node.closest("a"),
        )),
    );
  }
  return hashes;
}

function same(actual: string[], expected: string[]) {
  requireCheck(
    actual.length === expected.length &&
      actual.every((sha, i) => sha === expected[i]),
  );
}

async function run(
  page: Page,
  options: Options,
  responses: Map<string, Response>,
) {
  const original = page.url();
  const { signal } = options;
  const action = { timeout, signal };
  const draft = () => checkDraft(page, options, original);
  const refresh = async () => {
    checkLocation(page, options.productId, original);
    responses.clear();
    await page.reload({ waitUntil: "domcontentloaded", signal });
    checkLocation(page, options.productId, original);
    await page.getByRole("main").waitFor(action);
    return draft();
  };
  const open = async (locale: Locale) => {
    const { main, save } = await draft();
    requireCheck(await save.isDisabled());
    const { tab, group } = gallery(main, locale);
    requireCheck(
      (await tab.isVisible()) &&
        (await tab.evaluate(
          (element) =>
            element instanceof HTMLButtonElement &&
            (!element.form || element.type === "button"),
        )),
    );
    if ((await tab.getAttribute("aria-selected")) !== "true") {
      await tab.click(action);
      await group.waitFor(action);
    }
    await draft();
    requireCheck(await save.isDisabled());
    const text =
      locale === "zh-TW" ? await textState(main) : ("unavailable" as const);
    return {
      text,
      hashes: await inspect(main, locale, responses),
      fields: await otherFields(main, text !== "unavailable"),
    };
  };

  requireCheck(
    options.files.length === LOCALES.length * storeSteps.length &&
      options.publisher.trim(),
  );
  const { save } = await draft();
  requireCheck(await save.isDisabled());
  await options.recheck();
  await refresh();
  const missing = await checkTabs((await draft()).main);
  const plan = [];
  // Require a safe route through every language before touching the first one.
  for (const locale of LOCALES) {
    const files = checkedFiles(options.files, locale);
    const absent = locale === "zh-TW" && missing;
    const {
      hashes: before,
      fields,
      text,
    } = absent
      ? {
          hashes: storeSteps.map(() => ""),
          fields: await otherFields((await draft()).main, "outside"),
          text: "unavailable" as const,
        }
      : await open(locale);
    const state =
      locale === "zh-TW"
        ? listingState(
            absent,
            text,
            before,
            files.map((f) => f.sha256),
          )
        : "EXISTING";
    requireCheck(state !== "CONFLICT");
    const retire = before.length > files.length;
    if (retire) requireCheck(!files.some((f) => f.sha256 === before.at(-1)));
    const changes = files.filter((file, i) => before[i] !== file.sha256);
    for (const f of changes) {
      if (state !== "EXISTING") requireCheck(!before[f.slot - 1]);
      else
        requireCheck(
          f.status === "unverified" ||
            (f.status === "changed" && f.adoptedSha256 === before[f.slot - 1]),
        );
    }
    const review =
      (retire || changes.some((file) => file.status === "unverified")) &&
      !options.reviewed;
    if (options.apply) requireCheck(!review);
    plan.push({
      locale,
      before,
      fields,
      changes,
      retire,
      review,
      files,
      text,
      state,
      missing: absent,
    });
  }
  await options.recheck();
  const initial = plan.find((item) => item.state !== "EXISTING");
  if (
    initial ||
    (options.apply && plan.some((entry) => entry.retire)) ||
    (options.listing && !options.apply) ||
    (options.listing?.reviewedDraft && !options.listing.initialize)
  ) {
    const approval = options.listing;
    requireCheck(approval);
    const token = draftDigest(
      approval.source,
      options.productId,
      options.publisher,
      options.version,
      plan,
    );
    approval.preview(initial?.state ?? "EXISTING", token);
    if (options.apply) {
      requireCheck(options.reviewed && approval.reviewedDraft === token);
      if (initial) {
        requireCheck(approval.initialize);
        // Provision the new listing before replacing any existing screenshot.
        plan.sort((a, b) => Number(b === initial) - Number(a === initial));
      }
    }
  }
  if (options.apply && options.listing?.initialize && !initial) {
    // A retry may only verify an already completed plan.
    requireCheck(
      plan.every((entry) => !entry.changes.length && !entry.retire) &&
        plan.find((item) => item.locale === "zh-TW")?.text === "matches",
    );
  }
  for (const {
    locale,
    before,
    fields,
    changes,
    retire,
    review,
    files,
    text,
    state,
  } of plan) {
    const creating = state !== "EXISTING";
    if (creating && !options.apply) {
      options.onProgress(locale, state);
      continue;
    }
    if ((!creating && !changes.length && !retire) || !options.apply) {
      options.onProgress(
        locale,
        !changes.length && !retire
          ? "VERIFIED"
          : review
            ? "REVIEW_REQUIRED"
            : "CHANGE_REQUIRED",
      );
      continue;
    }
    const refreshed = await refresh();
    let expectedText = text;
    if (state === "MISSING") {
      await options.recheck();
      const { main, save } = await draft();
      requireCheck(
        (await save.isDisabled()) &&
          (await checkTabs(main)) &&
          (await otherFields(main, "outside")) === fields,
      );
      checkLocation(page, options.productId, original);
      await addLanguage(main).click(action);
      await gallery(main, locale).group.waitFor(action);
      await draft();
      requireCheck(
        !(await checkTabs(main)) &&
          (await textState(main)) === "empty" &&
          (await otherFields(main, true)) === fields,
      );
      same(await inspect(main, locale, responses), before);
      expectedText = "empty";
    } else {
      requireCheck(!(await checkTabs(refreshed.main)));
      const currentGallery = await open(locale);
      same(currentGallery.hashes, before);
      requireCheck(
        currentGallery.fields === fields && currentGallery.text === text,
      );
    }
    if (creating && expectedText === "empty") {
      await options.recheck();
      const { main } = await draft();
      same(await inspect(main, locale, responses), before);
      requireCheck(
        (await textState(main)) === "empty" &&
          (await otherFields(main, true)) === fields,
      );
      checkLocation(page, options.productId, original);
      await detail(main).fill(description, action);
      requireCheck((await textState(main)) === "matches");
      expectedText = "matches";
    }
    const expected = [...before];
    const checkCurrent = async () => {
      await options.recheck();
      const current = await draft();
      const { main } = current;
      requireCheck(!(await checkTabs(main)));
      same(await inspect(main, locale, responses), expected);
      requireCheck(
        (await otherFields(main, expectedText !== "unavailable")) === fields &&
          (locale !== "zh-TW" || (await textState(main)) === expectedText),
      );
      return current;
    };
    for (const file of changes) {
      const { main } = await checkCurrent();
      const { input, rows } = gallery(main, locale);
      const preview = rows.nth(file.slot - 1).locator("img");
      const empty = !expected[file.slot - 1];
      const prior = empty ? null : await preview.getAttribute("src");
      checkLocation(page, options.productId, original);
      const control = await input(file.slot, empty).elementHandle({ timeout });
      await control.setInputFiles(
        {
          name: file.path.slice(locale.length + 1),
          mimeType: "image/png",
          buffer: file.bytes,
        },
        action,
      );
      expected[file.slot - 1] = file.sha256;
      // Wait only for the visible preview. Never retry the upload.
      await page.waitForFunction(
        ({ number, prior }) => {
          const image = document.querySelector<HTMLImageElement>(
            `[role="tabpanel"] img[alt="Screenshot ${number}" i]`,
          );
          return image && image.getAttribute("src") !== prior && image.complete;
        },
        { number: file.slot, prior },
        action,
      );
    }
    if (retire) {
      const { main } = await checkCurrent();
      const { remove, rows } = gallery(main, locale);
      checkLocation(page, options.productId, original);
      await remove.click(action);
      await rows
        .nth(storeSteps.length)
        .locator("img")
        .waitFor({ state: "detached", ...action });
      expected.pop();
    }
    const current = await checkCurrent();
    const confirmation = current.main
      .getByRole("status")
      .filter({ hasText: saved });
    requireCheck(
      !(await confirmation.count()) && (await current.save.isEnabled()),
    );
    checkLocation(page, options.productId, original);
    const button = await current.save.elementHandle({ timeout });
    await button.click(action);
    await confirmation.waitFor(action);
    const reopened = await refresh();
    requireCheck(!(await checkTabs(reopened.main)));
    const persisted = await open(locale);
    same(
      persisted.hashes,
      files.map((file) => file.sha256),
    );
    requireCheck(
      persisted.fields === fields && persisted.text === expectedText,
    );
    await options.recheck();
    options.onProgress(locale, "SAVED");
  }
}

export async function updateGallery(page: Page, options: Options) {
  const responses = new Map<string, Response>();
  const observe = (response: Response) => {
    if (response.request().resourceType() === "image")
      responses.set(response.url(), response);
  };
  page.on("response", observe);
  try {
    options.signal?.throwIfAborted();
    if (page.url().endsWith("/packages/dashboard"))
      return await reviewPortal(page, options);
    await run(page, options, responses);
  } catch (error) {
    // Browser exceptions may include the publisher name or signed URLs.
    throw new Error(
      error instanceof SignIn ? "AUTH_REQUIRED" : "CHECK_REQUIRED",
    );
  } finally {
    page.off("response", observe);
  }
}
