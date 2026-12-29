import { createHash } from "node:crypto";
import { readFileSync } from "node:fs";
import { isDeepStrictEqual } from "node:util";
import type { Locator, Page } from "@playwright/test";
import { LOCALES, PNG_SIGNATURE } from "../src/shared/constants.ts";
import { description } from "./edge-listing.ts";
import type { Options } from "./edge-page.ts";
import { journal, retiredPoster } from "./edge-progress.ts";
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
export const names = storeSteps.map((step, i) => `${i + 1}-${step}.png`);
const extensionId = "djdcmbceckehpalfiikjhmpmgmaoindb";
const validated =
  /^(已验证当前程序包|Current package validated|Current package verified)$/i;
export type Picture = { id: string; name: string };
export type Listing = { locale: Language; fields: string; images: Picture[] };
// Partner Center pads some button labels with whitespace inside shadow roots.
const exact = (root: Page | Locator, name: RegExp) => {
  const pattern = name.source.replace(/^\^/, "^\\s*").replace(/\$$/, "\\s*$");
  return root
    .getByText(new RegExp(pattern, name.flags))
    .filter({ visible: true });
};
export async function click(control: Locator, signal?: AbortSignal) {
  await control.waitFor({ state: "visible", signal });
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
  await control.click({ signal });
}
export class Partner {
  incomplete = false;
  listed = false;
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
    this.save = exact(page, /^(保存草稿|Save draft)$/i);
  }
  async route(suffix: string) {
    this.opts.signal?.throwIfAborted();
    ensure(this.page.url() === this.base + suffix);
    ensure(!(await this.page.locator("input[type=password]:visible").count()));
    const alerts = await this.page
      .locator("[role=alert]:visible")
      .allInnerTexts();
    ensure(
      alerts.every(
        (t) =>
          !t.trim() ||
          (suffix === "packages" && validated.test(t.trim())) ||
          /^(草稿已成功保存|已成功保存草稿|Draft saved successfully)[。.!]?$/i.test(
            t.trim(),
          ),
      ),
    );
  }
  async dashboardLines() {
    const p = this.page;
    const v = this.opts.version;
    const title = (x: string) =>
      x === `更新 - Skindex Avatar Drawer 版本 ${v}` ||
      x === `Update - Skindex Avatar Drawer Version ${v}`;
    // The shell and draft can finish loading after Edit becomes visible.
    const until = Date.now() + 10000;
    do {
      await this.route("packages/dashboard");
      const lines = (await p.locator("body").innerText())
        .split(/\r?\n/)
        .map((s) => s.trim());
      const accounts = await p
        .locator("header button img.pc-shell-me-photo:visible")
        .evaluateAll((nodes) =>
          nodes.map((node) => node.getAttribute("aria-label")),
        );
      const publisher = accounts[0]?.trim();
      ensure(
        accounts.length <= 1 &&
          (!publisher || publisher === this.opts.publisher),
      );
      const titles = lines.filter(title);
      const drafts = lines.filter((x) =>
        /^(正在草拟|In draft|Draft)$/i.test(x),
      );
      ensure(
        titles.length <= 1 &&
          drafts.length <= 1 &&
          !lines.some((x) =>
            /^(正在审阅|In review|In certification)$/i.test(x),
          ),
      );
      const body = lines.join(" ");
      if (
        publisher &&
        titles.length &&
        drafts.length &&
        body.includes(extensionId)
      )
        return body;
      await new Promise((resolve) => setTimeout(resolve, 250));
    } while (Date.now() < until);
    throw Error("CHECK_REQUIRED");
  }
  async open() {
    const p = this.page;
    const edit = exact(p, /^(编辑|Edit)$/i);
    await edit.waitFor({ signal: this.opts.signal });
    const body = await this.dashboardLines();
    const v = this.opts.version;
    await click(edit, this.opts.signal);
    await exact(p, validated).waitFor({ signal: this.opts.signal });
    await this.route("packages");
    const row = p
      .locator("tr")
      .filter({ has: p.getByText(v, { exact: true }) });
    ensure((await row.count()) === 1);
    const summary = await row.innerText();
    ensure(
      /已完成|Completed/i.test(summary) &&
        (LOCALES.every((l) =>
          labels[l].some((name) => summary.includes(name)),
        ) ||
          (/显示所有\s*6\s*语言|Show all 6 languages/i.test(body) &&
            !LOCALES.some((l) => labels[l].some((n) => summary.includes(n))))),
    );
    await click(exact(p, /^(Store 一览|Store listings)$/i), this.opts.signal);
    await this.table();
  }
  async table() {
    await this.page.locator("tr").nth(5).waitFor({ signal: this.opts.signal });
    const sixth = this.page.locator("tr").nth(6);
    if (!this.listed && !(await sixth.isVisible()))
      await sixth.waitFor({ timeout: 1600 }).catch(() => {});
    this.listed = true;
    this.incomplete = false;
    await this.route("listings");
    const values = await this.page.locator("tr").evaluateAll((rs) => {
      // biome-ignore lint/performance/useDomNodeTextContent: Hidden text cannot establish a listing's language or completion status (edge-portal.spec.ts).
      const rendered = (element: HTMLElement) => element.innerText;
      return rs.slice(1).map((row) => {
        const cell = row.querySelector("td");
        return [
          cell ? rendered(cell).trim() : undefined,
          row instanceof HTMLElement ? rendered(row) : "",
        ];
      });
    });
    const entries = new Map<Language, string>();
    for (const [value, text] of values) {
      const locale = LOCALES.find((l) => value && labels[l].includes(value));
      ensure(
        locale &&
          value &&
          text &&
          !entries.has(locale) &&
          (/已完成|\bCompleted\b/i.test(text) ||
            (locale === "zh-TW" && /未完成|Incomplete/i.test(text))),
      );
      if (locale === "zh-TW" && /未完成|Incomplete/i.test(text))
        this.incomplete = true;
      entries.set(locale, value);
    }
    ensure(
      entries.size === 6 ||
        (entries.size === 5 &&
          !entries.has("zh-TW") &&
          (await exact(this.page, /^(添加语言|Add language)$/i).isVisible())),
    );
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
    await click(item, this.opts.signal);
    await this.description.waitFor({ signal: this.opts.signal });
    await this.identity(locale);
    if (locale !== "zh-TW" || !this.incomplete) {
      await this.slots
        .nth(3)
        .locator("img.assetImage")
        .waitFor({ timeout: 30000, signal: this.opts.signal });
      const other = this.detail.locator("img.assetImage:not(screenshots *)");
      await other.nth(1).waitFor({ timeout: 30000, signal: this.opts.signal });
      ensure((await other.count()) === 2);
      await other.evaluateAll(async (imgs) =>
        Promise.all(imgs.map((n) => (n as HTMLImageElement).decode())),
      );
    }
  }
  async identity(locale: Language) {
    await this.route("listings");
    const headings = labels[locale].flatMap((l) => [
      `${l}的详细信息`,
      `Details for ${l}`,
    ]);
    const name = JSON.parse(
      readFileSync(
        `public/_locales/${locale.replace("-", "_")}/messages.json`,
        "utf8",
      ),
    ).extensionName.message;
    const lines = (await this.page.locator("body").innerText())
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
            // biome-ignore lint/performance/useDomNodeTextContent: Only a rendered caption prompt identifies an empty caption (edge-portal.spec.ts).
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
    // A sixth image is allowed only when resume() matches a journaled upload.
    ensure(images.length >= names.length && images.length <= names.length + 2);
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
        file.path === `${row.locale}/${name}` &&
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
    await input.setInputFiles(
      { name, mimeType: "image/png", buffer: file.bytes },
      { signal: this.opts.signal },
    );
    await this.slots
      .nth(row.images.length)
      .locator("img.assetImage")
      .waitFor({ timeout: 60000, signal: this.opts.signal });
    const images = await this.pictures();
    ensure(
      images.length === row.images.length + 1 &&
        images.at(-1)?.name === name &&
        sha(images.slice(0, -1)) === sha(row.images),
    );
    await this.matches({ ...row, images });
    return images;
  }
  async removeFirst(row: Listing, originalCount: number) {
    const first = row.images[0],
      last = row.images.at(-1);
    ensure(
      row.images.length === originalCount + 1 &&
        first &&
        last &&
        first.name === last.name &&
        first.id !== last.id,
    );
    return this.deleteFirst(row, first);
  }
  async removeRetired(row: Listing, original: Picture, added: Picture[]) {
    ensure(
      retiredPoster(original.name) &&
        added.length === names.length &&
        added.every((image, i) => image.name === names[i]) &&
        isDeepStrictEqual(row.images, [original, ...added]),
    );
    return this.deleteFirst(row, original);
  }
  private async deleteFirst(row: Listing, first: Picture) {
    await this.matches(row);
    const control = this.slots.first().getByRole("button", {
      name: new RegExp(
        "^(删除屏幕截图|Delete screenshot) " +
          first.name.replace(".", "\\.") +
          "$",
        "i",
      ),
    });
    await click(control, this.opts.signal);
    const dialog = this.page.locator("[role=dialog]:visible");
    await dialog.waitFor({ signal: this.opts.signal });
    ensure(
      /^(删除屏幕截图是否确定要继续删除此屏幕截图[?？]确认取消|DeletescreenshotAreyousureyouwanttocontinuedeletingthisscreenshot\?ConfirmCancel)$/i.test(
        (await dialog.innerText()).replace(/\s+/g, ""),
      ),
    );
    await this.matches(row);
    await click(exact(dialog, /^(确认|Confirm)$/i), this.opts.signal);
    await dialog.waitFor({ state: "hidden", signal: this.opts.signal });
    await this.slots
      .nth(row.images.length - 1)
      .waitFor({ state: "detached", signal: this.opts.signal });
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
    await this.waitSave(false);
    await this.matches(row);
    await click(this.save, this.opts.signal);
    await this.waitSave(true);
    await this.matches(row);
    await this.close();
    await this.openLanguage(row.locale);
    ensure(isDeepStrictEqual(await this.read(row.locale), row));
    await this.close();
  }
  async waitSave(disabled: boolean) {
    await this.page.waitForFunction(
      ({ node, disabled }) => {
        const button = node.closest("button,v6_he-button");
        return button && Reflect.get(button, "disabled") === disabled;
      },
      { node: await this.save.elementHandle(), disabled },
      { timeout: 30000, signal: this.opts.signal },
    );
  }
  async clean() {
    ensure(
      await this.save.evaluate((n) => {
        const button = n.closest("button,v6_he-button");
        return !!button && Reflect.get(button, "disabled") === true;
      }),
    );
  }
  async close() {
    await this.clean();
    const close = exact(this.page, /^(关闭|Close)$/i);
    await this.page.waitForFunction(
      (node) => {
        const button = node.closest("button,v6_he-button");
        return !!button && !button.matches("[disabled],[aria-disabled=true]");
      },
      await close.elementHandle(),
      { timeout: 15000, signal: this.opts.signal },
    );
    await this.clean();
    await this.route("listings");
    await click(close, this.opts.signal);
    await this.detail.waitFor({ state: "hidden", signal: this.opts.signal });
    await this.table();
  }
  async blank() {
    const text = await this.description.inputValue();
    ensure(
      (!text || text === description) &&
        !(await this.slots.count()) &&
        !(await this.detail.locator("img.assetImage").count()),
    );
    return { state: text ? "PARTIAL" : "EMPTY", fields: await this.fields() };
  }
  async initialize(
    expected: { state: string; fields?: string },
    media: ReturnType<typeof branding>,
  ) {
    const locale = "zh-TW";
    const present = (await this.table()).has(locale);
    if (expected.state === "MISSING") {
      ensure(!present);
      await click(
        exact(this.page, /^(添加语言|Add language)$/i),
        this.opts.signal,
      );
      const pick = exact(this.page, /^(中文\(台湾\)|Chinese \(Taiwan\))$/i);
      ensure(
        await pick.evaluate((n) => {
          const a = n.closest("a");
          return (
            a &&
            (!a.getAttribute("href") ||
              a.getAttribute("href") === "#" ||
              new URL(a.href).origin === location.origin)
          );
        }),
      );
      await this.route("listings");
      ensure(!(await this.page.locator("tr").filter({ has: pick }).count()));
      await pick.click({ signal: this.opts.signal });
      await this.description
        .or(this.page.locator("tr").nth(6))
        .first()
        .waitFor({ signal: this.opts.signal });
      if (!(await this.description.isVisible())) {
        await this.table();
        ensure(this.incomplete);
        await this.openLanguage(locale);
      }
    } else {
      ensure(present && this.incomplete);
      await this.openLanguage(locale);
      await this.clean();
    }
    await this.identity(locale);
    const initial = await this.blank();
    ensure(!expected.fields || initial.fields === expected.fields);
    ensure(
      await this.description.evaluate(
        (n, length) =>
          n instanceof HTMLTextAreaElement &&
          n.minLength <= length &&
          (n.maxLength === -1 || length <= n.maxLength),
        description.length,
      ),
    );
    if (initial.state === "EMPTY")
      await this.description.fill(description, { signal: this.opts.signal });
    for (const { name, bytes, dimension } of media) {
      await this.identity(locale);
      ensure((await this.description.inputValue()) === description);
      const candidates = this.detail.locator(
        "input[type=file]:not(screenshots *)",
      );
      const matches = await candidates.evaluateAll(
        (inputs, dimension) =>
          inputs.map((n) => {
            if (
              !(n instanceof HTMLInputElement) ||
              n.disabled ||
              n.accept !== ".png"
            )
              return false;
            let p = n.parentElement;
            for (let i = 0; p && i < 5; i++, p = p.parentElement) {
              if (p.querySelectorAll("input[type=file]").length !== 1) break;
              // biome-ignore lint/performance/useDomNodeTextContent: Hidden dimensions or prompts cannot identify the upload target (edge-portal.spec.ts).
              const text = p.innerText;
              if (text.includes(dimension) && /添加图像|Add image/i.test(text))
                return true;
            }
            return false;
          }),
        dimension,
      );
      ensure(matches.filter(Boolean).length === 1);
      await candidates
        .nth(matches.indexOf(true))
        .setInputFiles(
          { name, mimeType: "image/png", buffer: bytes },
          { signal: this.opts.signal },
        );
      const image = this.detail.locator(`img.assetImage[alt$="${name}"]`);
      await image.waitFor({ timeout: 60000, signal: this.opts.signal });
      await image.evaluate((n) => (n as HTMLImageElement).decode());
    }
    const row: Listing = { locale, fields: await this.fields(), images: [] };
    for (let i = 0; i < names.length; i++)
      row.images = await this.append(row, i);
    return row;
  }
  async dashboard() {
    await click(
      exact(this.page, /^(扩展概述|Extension overview)$/i),
      this.opts.signal,
    );
    await this.page.waitForURL(`${this.base}packages/dashboard`, {
      signal: this.opts.signal,
    });
  }
}
function branding(opts: Options) {
  const logo = readFileSync("public/icons/icon-128.png"),
    tile = opts.tileBytes;
  ensure(
    tile &&
      Buffer.from(PNG_SIGNATURE).equals(tile.subarray(0, 8)) &&
      tile.readUInt32BE(16) === 440 &&
      tile.readUInt32BE(20) === 280,
  );
  return [
    { name: "icon-128.png", dimension: "300 x 300", bytes: logo },
    { name: "tile-440x280.png", dimension: "440 x 280", bytes: tile },
  ];
}
export async function reviewPortal(page: Page, opts: Options) {
  const ui = new Partner(page, opts);
  await ui.open();
  const entries = await ui.table();
  let setup: { state: string; fields?: string } | undefined;
  const listings: Listing[] = [];
  for (const locale of LOCALES) {
    if (!entries.has(locale)) {
      ensure(locale === "zh-TW");
      setup = { state: "MISSING" };
      continue;
    }
    await ui.openLanguage(locale);
    if (locale === "zh-TW" && ui.incomplete) setup = await ui.blank();
    else listings.push(await ui.read(locale));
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
  const media = setup ? branding(opts) : undefined;
  const token = sha({
    binding,
    listings,
    setup,
    changes: media && [description, ...media.map((f) => sha(f.bytes))],
  });
  opts.listing?.preview(setup?.state ?? "EXISTING", token);
  if (setup) opts.onProgress("zh-TW", setup.state);
  for (const { row, done } of plans)
    opts.onProgress(row.locale, done ? "VERIFIED" : "REVIEW_REQUIRED");
  if (!opts.apply) return;
  ensure(
    opts.reviewed &&
      Boolean(setup) === Boolean(opts.listing?.initialize) &&
      opts.listing?.reviewedDraft === token &&
      opts.files.length === LOCALES.length * names.length,
  );
  for (const locale of LOCALES)
    for (const [i, name] of names.entries()) {
      const f = opts.files.find(
        (item) => item.locale === locale && item.slot === i + 1,
      );
      ensure(
        f &&
          f.path === `${locale}/${name}` &&
          createHash("sha256").update(f.bytes).digest("hex") === f.sha256,
      );
    }
  await ui.open();
  if (setup && media) {
    await opts.recheck();
    const tw = await ui.initialize(setup, media);
    const created = {
      fields: tw.fields,
      before: tw.images,
      added: [],
      verified: true,
    };
    await ui.saveDraft(tw);
    progress.record("zh-TW", created);
    opts.onProgress("zh-TW", "SAVED");
  }
  for (const { row, state, done, index, extra } of plans) {
    if (done) continue;
    await opts.recheck();
    await ui.openLanguage(row.locale);
    await ui.clean();
    await ui.matches(row);
    progress.record(row.locale, state);
    for (let i = index; i < names.length; i++) {
      if (i !== index || !extra) {
        row.images = await ui.append(row, i);
        const last = row.images.at(-1);
        ensure(
          last &&
            !state.before.some((x) => x.id === last.id) &&
            !state.added.some((x) => x.id === last.id),
        );
        state.added.push(last);
        progress.record(row.locale, state);
      }
      row.images = await ui.removeFirst(row, state.before.length);
    }
    const retired = state.before[names.length];
    if (retired) {
      await opts.recheck();
      row.images = await ui.removeRetired(row, retired, state.added);
    }
    ensure(isDeepStrictEqual(row.images, state.added));
    await ui.saveDraft(row);
    progress.record(row.locale, { ...state, verified: true });
    opts.onProgress(row.locale, "SAVED");
  }
  await ui.dashboard();
}
