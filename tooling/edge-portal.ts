import { createHash } from "node:crypto";
import { readFileSync } from "node:fs";
import type { Locator, Page } from "@playwright/test";
import { LOCALES } from "../src/shared/constants.ts";
import type { Options } from "./edge-page.ts";
import { journal } from "./edge-progress.ts";
import { validateEntry } from "./edge-session.ts";
import { storeSteps } from "./readme/assets.ts";

export type Language = (typeof LOCALES)[number];
const labels: Record<Language, string[]> = {
  "zh-CN": ["中文(中国)", "Chinese (China)", "Chinese (Simplified)"],
  "zh-TW": ["中文(台湾)", "Chinese (Taiwan)", "Chinese (Traditional)"],
  en: ["英语", "English", "English (United States)"],
  ko: ["朝鲜语", "Korean"],
  ja: ["日语", "Japanese"],
  ru: ["俄语", "Russian"],
};
export const sha = (value: unknown) =>
  createHash("sha256").update(JSON.stringify(value)).digest("hex");
export function ensure(value: unknown): asserts value {
  if (!value) throw Error("CHECK_REQUIRED");
}
export const names = storeSteps.map((step, i) => i + 1 + "-" + step + ".png");
const extensionId = "djdcmbceckehpalfiikjhmpmgmaoindb";
export type Picture = { id: string; name: string };
export type Listing = { locale: Language; fields: string; images: Picture[] };
const exact = (root: Page | Locator, name: RegExp) =>
  root.getByText(name).filter({ visible: true });
export async function click(control: Locator) {
  await control.waitFor({ state: "visible" });
  ensure(
    (await control.count()) === 1 &&
      (await control.evaluate((n) => {
        const el = n.closest(
          "button,v6_he-button,v6_he-task-item,[role=button]",
        );
        return (
          !!el &&
          !el.matches("[disabled],[aria-disabled=true],[formaction]") &&
          !el.closest("a")
        );
      })),
  );
  await control.click();
}
export class Partner {
  readonly page: Page;
  readonly base: string;
  readonly opts: Options;
  readonly detail: Locator;
  readonly screen: Locator;
  readonly slots: Locator;
  readonly title: Locator;
  readonly description: Locator;
  readonly save: Locator;
  constructor(page: Page, opts: Options) {
    this.page = page;
    this.opts = opts;
    const entry = validateEntry(page.url(), opts.productId);
    ensure(entry.endsWith("/packages/dashboard"));
    this.base = entry.slice(0, -"packages/dashboard".length);
    this.detail = page.locator("app-language-details");
    this.screen = this.detail.locator("screenshots");
    this.slots = this.screen.locator("ul.sortable > li.imageassetplaceholder");
    this.title = this.detail.locator('input[id*="_title_"]');
    this.description = this.detail.locator(
      'textarea[id*="_textarea_description_"]',
    );
    this.save = exact(this.detail, /^(保存草稿|Save draft)$/i);
  }
  async route(suffix: string) {
    ensure(this.page.url() === this.base + suffix);
    ensure(
      (await this.page
        .locator(
          "input[type=password]:visible,[role=alert]:visible:not(:empty)",
        )
        .count()) === 0,
    );
  }
  async open() {
    const p = this.page;
    const edit = exact(p, /^(编辑|Edit)$/i);
    await edit.waitFor();
    await this.route("packages/dashboard");
    const lines = (await p.locator("body").innerText())
      .split(/\r?\n/)
      .map((s) => s.trim());
    const v = this.opts.version;
    ensure(
      lines.includes(extensionId) &&
        lines.includes(this.opts.publisher) &&
        lines.some(
          (x) =>
            x === "更新 - Skindex Avatar Drawer 版本 " + v ||
            x === "Update - Skindex Avatar Drawer Version " + v,
        ) &&
        lines.filter((x) => /^(正在草拟|In draft|Draft)$/i.test(x)).length ===
          1 &&
        !lines.some((x) => /^(正在审阅|In review|In certification)$/i.test(x)),
    );
    await click(edit);
    await exact(
      p,
      /^(已验证当前程序包|Current package validated|Current package verified)$/i,
    ).waitFor();
    await this.route("packages");
    const row = p
      .locator("tr")
      .filter({ has: p.getByText(v, { exact: true }) });
    ensure((await row.count()) === 1);
    const summary = await row.innerText();
    ensure(
      /已完成|Completed/i.test(summary) &&
        LOCALES.every((l) => labels[l].some((name) => summary.includes(name))),
    );
    await click(exact(p, /^(Store 一览|Store listings)$/i));
    await this.table();
  }
  async table() {
    await this.page.locator("tr").nth(5).waitFor();
    await this.route("listings");
    const values = await this.page
      .locator("tr")
      .evaluateAll((rs) =>
        rs
          .slice(1)
          .map((r) => [
            r.querySelector("td")?.innerText.trim(),
            r instanceof HTMLElement ? r.innerText : "",
          ]),
      );
    const entries = new Map<Language, string>();
    for (const [value, text] of values) {
      const locale = LOCALES.find((l) => value && labels[l].includes(value));
      ensure(
        locale &&
          value &&
          text &&
          !entries.has(locale) &&
          /已完成|\bCompleted\b/i.test(text),
      );
      entries.set(locale, value);
    }
    ensure(entries.size === 6);
    return entries;
  }
  async openLanguage(locale: Language) {
    const label = (await this.table()).get(locale);
    ensure(label);
    const item = this.page
      .locator("tr")
      .filter({ has: this.page.getByText(label, { exact: true }) })
      .getByRole("button", {
        name: /^编辑详细信息$|^编辑 .+ 语言详细信息页$|^Edit details$|^Edit .+ language details page$/i,
      });
    await click(item);
    await this.description.waitFor();
    await this.identity(locale);
  }
  async identity(locale: Language) {
    await this.route("listings");
    const headings = labels[locale].flatMap((l) => [
      l + "的详细信息",
      "Details for " + l,
    ]);
    const name = JSON.parse(
      readFileSync(
        "public/_locales/" + locale.replace("-", "_") + "/messages.json",
        "utf8",
      ),
    ).extensionName.message;
    const lines = (await this.detail.innerText())
      .split(/\r?\n/)
      .map((s) => s.trim());
    ensure(
      (await this.detail.count()) === 1 &&
        headings.some((h) => lines.includes(h)) &&
        (await this.title.inputValue()) === name &&
        (await this.screen.count()) === 1,
    );
  }
  async fields() {
    return this.detail.evaluate(async (el) => {
      const values = Array.from(
        el.querySelectorAll(
          "input:not([type=hidden],[type=file],[type=button],[type=submit]),textarea,select,img.assetImage,[contenteditable=true]",
        ),
      )
        .filter((n) => !n.closest("screenshots"))
        .map((n) => {
          if (n instanceof HTMLImageElement)
            return [n.alt, new URL(n.src).pathname];
          if (n instanceof HTMLInputElement)
            return [n.type, n.value, n.checked];
          if (
            n instanceof HTMLTextAreaElement ||
            n instanceof HTMLSelectElement
          )
            return n.value;
          return n.textContent;
        });
      return Array.from(
        new Uint8Array(
          await crypto.subtle.digest(
            "SHA-256",
            new TextEncoder().encode(JSON.stringify(values)),
          ),
        ),
        (n) => n.toString(16).padStart(2, "0"),
      ).join("");
    });
  }
  async pictures() {
    const rows = await this.slots.evaluateAll(async (slots) =>
      Promise.all(
        slots.map(async (slot) => {
          const imgs = slot.querySelectorAll("img.assetImage");
          const img = imgs[0];
          if (imgs.length !== 1 || !(img instanceof HTMLImageElement))
            throw Error();
          await img.decode();
          const src = new URL(img.src);
          const caption =
            slot instanceof HTMLElement ? slot.innerText.trim() : "";
          if (
            src.protocol !== "https:" ||
            img.naturalWidth !== 350 ||
            img.naturalHeight !== 218 ||
            !/^(添加图像描述|Add image description|Add caption)$/i.test(caption)
          )
            throw Error();
          return {
            path: src.origin + src.pathname,
            name: img.alt.replace(/^(屏幕截图|Screenshot)\s+/i, ""),
          };
        }),
      ),
    );
    const images = rows.map((r) => ({ name: r.name, id: sha(r.path) }));
    ensure(new Set(images.map((x) => x.id)).size === images.length);
    return images;
  }
  async read(locale: Language): Promise<Listing> {
    await this.identity(locale);
    ensure(
      (await this.description.inputValue()).trim() &&
        (await this.detail
          .locator("textarea.ng-invalid,input.ng-invalid")
          .count()) === 0,
    );
    const images = await this.pictures();
    ensure(images.length === 4 || images.length === 5);
    return { locale, images, fields: await this.fields() };
  }
  async matches(row: Listing) {
    await this.identity(row.locale);
    ensure(
      (await this.fields()) === row.fields &&
        sha(await this.pictures()) === sha(row.images),
    );
  }
  async append(row: Listing, i: number) {
    const input = this.screen.locator("input[type=file]");
    const file = this.opts.files.find(
      (f) => f.locale === row.locale && f.slot === i + 1,
    );
    const name = names[i];
    ensure(
      file &&
        name &&
        file.path === row.locale + "/" + name &&
        createHash("sha256").update(file.bytes).digest("hex") === file.sha256 &&
        (await input.count()) === 1 &&
        (await input.evaluate(
          (n) =>
            n instanceof HTMLInputElement &&
            !n.disabled &&
            /(\.png|image\/png)/i.test(n.accept),
        )),
    );
    await this.matches(row);
    await input.setInputFiles({
      name,
      mimeType: "image/png",
      buffer: file.bytes,
    });
    await this.slots
      .nth(row.images.length)
      .locator("img.assetImage")
      .waitFor({ timeout: 60000 });
    const images = await this.pictures();
    ensure(
      images.length === row.images.length + 1 &&
        images.at(-1)?.name === name &&
        sha(images.slice(0, -1)) === sha(row.images),
    );
    await this.matches({ ...row, images });
    return images;
  }
  async removeFirst(row: Listing) {
    const first = row.images[0],
      last = row.images.at(-1);
    ensure(
      row.images.length === 5 &&
        first &&
        last &&
        first.name === last.name &&
        first.id !== last.id,
    );
    await this.matches(row);
    const control = this.slots.first().getByRole("button", {
      name: new RegExp(
        "^(删除屏幕截图|Delete screenshot) " +
          first.name.replace(".", "\\.") +
          "$",
        "i",
      ),
    });
    await click(control);
    const dialog = this.page.locator("[role=dialog]:visible");
    await dialog.waitFor();
    ensure(
      /^(删除屏幕截图是否确定要继续删除此屏幕截图[?？]确认取消|DeletescreenshotAreyousureyouwanttocontinuedeletingthisscreenshot\?ConfirmCancel)$/i.test(
        (await dialog.innerText()).replace(/\s+/g, ""),
      ),
    );
    await this.matches(row);
    await click(exact(dialog, /^(确认|Confirm)$/i));
    await dialog.waitFor({ state: "hidden" });
    await this.slots.nth(4).waitFor({ state: "detached" });
    const images = row.images.slice(1);
    await this.matches({ ...row, images });
    return images;
  }
  async saveDraft(row: Listing) {
    await this.opts.recheck();
    await this.matches(row);
    ensure(
      (await this.detail
        .locator("textarea.ng-invalid,input.ng-invalid")
        .count()) === 0,
    );
    await click(this.save);
    await this.page.waitForFunction(
      (node) =>
        node.closest("button:disabled,v6_he-button[disabled]") ||
        Reflect.get(node, "disabled") === true ||
        Reflect.get(node.parentElement ?? node, "disabled") === true,
      await this.save.elementHandle(),
      { timeout: 30000 },
    );
    await this.matches(row);
    await this.close();
    await this.openLanguage(row.locale);
    ensure(sha(await this.read(row.locale)) === sha(row));
    await this.close();
  }
  async close() {
    ensure(
      await this.save.evaluate(
        (n) =>
          !!n.closest("button:disabled,v6_he-button[disabled]") ||
          Reflect.get(n.parentElement ?? n, "disabled") === true ||
          Reflect.get(n, "disabled") === true,
      ),
    );
    await click(exact(this.detail, /^(关闭|Close)$/i));
    await this.detail.waitFor({ state: "hidden" });
    await this.table();
  }
  async dashboard() {
    await click(exact(this.page, /^(扩展概述|Extension overview)$/i));
    await this.page.waitForURL(this.base + "packages/dashboard");
  }
}
export async function reviewPortal(page: Page, opts: Options) {
  const ui = new Partner(page, opts);
  await ui.open();
  const listings: Listing[] = [];
  for (const locale of LOCALES) {
    await ui.openLanguage(locale);
    listings.push(await ui.read(locale));
    await ui.close();
  }
  await ui.dashboard();
  await opts.recheck();
  const binding = sha({
    source: opts.listing?.source,
    product: opts.productId,
    version: opts.version,
    owner: opts.publisher,
    files: opts.files.map((f) => [f.path, f.sha256]),
  });
  const progress = journal(opts.progressFile, binding);
  const plans = listings.map((row) => ({
    row,
    ...progress.resume(row, names),
  }));
  const token = sha({ binding, listings });
  opts.listing?.preview("EXISTING", token);
  for (const { row, done } of plans)
    opts.onProgress(row.locale, done ? "VERIFIED" : "REVIEW_REQUIRED");
  if (!opts.apply) return;
  ensure(
    opts.reviewed &&
      opts.listing?.reviewedDraft === token &&
      opts.files.length === 24,
  );
  for (const locale of LOCALES)
    for (const [i, name] of names.entries()) {
      const f = opts.files.find(
        (item) => item.locale === locale && item.slot === i + 1,
      );
      ensure(
        f &&
          f.path === locale + "/" + name &&
          createHash("sha256").update(f.bytes).digest("hex") === f.sha256,
      );
    }
  await ui.open();
  for (const { row, state, done, index, extra } of plans) {
    if (done) continue;
    await opts.recheck();
    await ui.openLanguage(row.locale);
    await ui.matches(row);
    progress.record(row.locale, state);
    for (let i = index; i < 4; i++) {
      if (i !== index || !extra) {
        row.images = await ui.append(row, i);
        const last = row.images.at(-1);
        ensure(last && !state.before.some((x) => x.id === last.id));
        state.added.push(last);
        progress.record(row.locale, state);
      }
      row.images = await ui.removeFirst(row);
    }
    await ui.saveDraft(row);
    progress.record(row.locale, { ...state, verified: true });
    opts.onProgress(row.locale, "SAVED");
  }
  await ui.dashboard();
}
