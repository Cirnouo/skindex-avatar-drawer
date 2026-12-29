// @vitest-environment happy-dom
import { createHash } from "node:crypto";
import type { Page } from "@playwright/test";
import { afterEach, expect, it, vi } from "vitest";
import { LOCALES, PNG_SIGNATURE } from "../src/shared/constants.ts";
import { description } from "./edge-listing.ts";
import { updateGallery } from "./edge-page.ts";
import { storeSteps } from "./readme/assets.ts";

// Keep the Node-only README logo loader out of the DOM transform.
vi.mock("./readme/install.ts", async () => ({
  browsers: (await import("../src/shared/constants.ts")).BROWSER_TARGETS,
}));

// A synchronous, explicit-role fixture for the page boundary. Playwright E2E
// owns implicit roles, visibility, timeouts, native file selection and decode.
class Query {
  constructor(readonly all: () => HTMLElement[]) {}
  private one() {
    const [node, ...rest] = this.all();
    if (!node || rest.length) throw Error("expected one element");
    return node;
  }
  locator(selector: string) {
    return new Query(() =>
      this.all().flatMap((node) =>
        Array.from(node.querySelectorAll<HTMLElement>(selector)),
      ),
    );
  }
  private where(match: (node: HTMLElement) => boolean) {
    return new Query(() => this.all().filter(match));
  }
  getByRole(role: string, { name }: { name?: RegExp | string } = {}) {
    return this.locator(`[role="${role}"]`).where((node) => {
      const label = node.getAttribute("aria-label") ?? node.textContent;
      return (
        !name || (typeof name === "string" ? name === label : name.test(label))
      );
    });
  }
  getByLabel(name: RegExp) {
    return this.locator("[aria-label]").where((node) =>
      name.test(node.getAttribute("aria-label") ?? ""),
    );
  }
  nth(index: number) {
    return new Query(() => this.all().slice(index, index + 1));
  }
  or(other: Query) {
    return new Query(() => [...this.all(), ...other.all()]);
  }
  and(other: Query) {
    return this.where((node) => other.all().includes(node));
  }
  filter({ hasText }: { hasText: RegExp }) {
    return this.where((node) => hasText.test(node.textContent));
  }
  count() {
    return this.all().length;
  }
  isVisible() {
    return !this.one().hidden;
  }
  isDisabled() {
    return this.one().hasAttribute("disabled");
  }
  isEnabled() {
    return !this.isDisabled();
  }
  isEditable() {
    return this.isEnabled() && !this.one().hasAttribute("readonly");
  }
  waitFor({ state = "visible" } = {}) {
    if (state === "detached") {
      if (this.count()) throw Error("expected removal");
      return;
    }
    this.one();
  }
  getAttribute(name: string) {
    return this.one().getAttribute(name);
  }
  evaluate(fn: (node: HTMLElement, arg: unknown) => unknown, arg?: unknown) {
    return fn(this.one(), arg);
  }
  elementHandle() {
    return this.one();
  }
  click() {
    this.one().click();
  }
  fill(value: string) {
    const field = this.one();
    if (!(field instanceof HTMLTextAreaElement))
      throw Error("expected textarea");
    field.value = value;
    field.dispatchEvent(new Event("input"));
  }
}

const productId = "8be0b838-519e-4ff6-b751-d0557ffec781";
const entry = `https://partner.microsoft.com/dashboard/microsoftedge/extensions/${productId}/overview`;
const hash = (bytes: Buffer) =>
  createHash("sha256").update(bytes).digest("hex");
const url = (bytes: Buffer) =>
  `data:image/png;base64,${bytes.toString("base64")}`;
const old = Buffer.from([...PNG_SIGNATURE, 0]);
const files = LOCALES.flatMap((locale, i) =>
  storeSteps.map((step, j) => {
    const bytes = Buffer.from([...PNG_SIGNATURE, i + 1, j + 1]);
    return {
      locale,
      slot: j + 1,
      path: `${locale}/${j + 1}-${step}.png`,
      bytes,
      sha256: hash(bytes),
      status: "changed",
      adoptedSha256: hash(old),
    };
  }),
);

afterEach(() => document.body.replaceChildren());

function dashboard(
  mode:
    | "existing"
    | "missing"
    | "lost"
    | "edited"
    | "conflict"
    | "legacy"
    | "legacy-edited" = "existing",
) {
  const images = new Map<string, string[]>(
    LOCALES.map((locale) => [
      locale,
      files.filter((f) => f.locale === locale).map((f) => url(f.bytes)),
    ]),
  );
  const english = images.get("en");
  if (!english) throw Error("missing fixture");
  english[1] = url(old);
  if (mode.startsWith("legacy"))
    english.push(url(Buffer.from([...PNG_SIGNATURE, 5])));
  if (mode === "missing") images.delete("zh-TW");
  let text =
    mode === "missing" ? "" : mode === "conflict" ? "Other copy" : description;
  const writes: string[] = [];
  const progress: string[] = [];
  const saveLog: string[] = [];
  function render() {
    document.body.innerHTML = `<main role="main">
      <h1 role="heading">Skindex Avatar Drawer</h1>
      <input name="name" value="Original"><select name="category"><option>Art</option></select>
      <div role="tablist"></div>
      <section role="tabpanel"></section>
      <button role="button" disabled>Save changes</button>
      <p role="status"></p></main>`;
    const main = document.querySelector("main");
    const panel = document.querySelector("section");
    const tabs = document.querySelector("div");
    const save = document.querySelector("button");
    const status = document.querySelector("p");
    if (!main || !panel || !tabs || !save || !status)
      throw Error("invalid fixture");
    Object.defineProperty(main, "innerText", {
      value:
        "Publisher: Studio\nPackage Version: 1.2.3\nSubmission Status: Draft",
    });
    function tab(locale: string) {
      const button = document.createElement("button");
      button.type = "button";
      button.setAttribute("role", "tab");
      button.textContent = locale;
      tabs?.append(button);
      button.onclick = () => select(locale);
    }
    const select = (locale: string) => {
      const current = [...(images.get(locale) ?? storeSteps.map(() => ""))];
      for (const b of tabs.children)
        b.setAttribute("aria-selected", String(b.textContent === locale));
      panel.setAttribute("aria-label", locale);
      panel.innerHTML = '<div role="group" aria-label="Screenshots"></div>';
      const list = panel.firstElementChild;
      if (!list) throw Error("missing list");
      const field = document.createElement("textarea");
      if (locale === "zh-TW") {
        field.name = "description";
        field.setAttribute("role", "textbox");
        field.setAttribute("aria-label", "Description");
        field.maxLength = 4000;
        field.value = text;
        field.oninput = () => {
          save.disabled = false;
        };
        panel.append(field);
      }
      current.forEach((src, index) => {
        const row = document.createElement("div");
        row.setAttribute("role", "listitem");
        list.append(row);
        const slot = index + 1;
        const input = document.createElement("input");
        input.type = "file";
        row.append(input);
        const show = (value: string) => {
          input.setAttribute(
            "aria-label",
            `${value ? "Replace" : "Add"} screenshot ${slot}`,
          );
          if (!value) return;
          row.querySelector("img")?.remove();
          const img = document.createElement("img");
          img.setAttribute("role", "img");
          img.alt = `Screenshot ${slot}`;
          img.setAttribute("aria-label", img.alt);
          img.src = value;
          Object.defineProperties(img, {
            complete: { value: true },
            currentSrc: { value },
            naturalWidth: { value: 1280 },
            naturalHeight: { value: 800 },
            decode: { value: async () => {} },
          });
          row.append(img);
        };
        show(src);
        if (slot === 5) {
          const remove = document.createElement("button");
          remove.setAttribute("role", "button");
          remove.type = "button";
          remove.textContent = "Delete screenshot 5";
          remove.onclick = () => {
            writes.push(`${locale}/delete 5`);
            row.remove();
            current.pop();
            save.disabled = false;
            if (mode === "legacy-edited")
              main.querySelector("select")?.remove();
          };
          row.append(remove);
        }
        Object.assign(input, {
          setInputFiles({
            buffer,
            name,
            mimeType,
          }: {
            buffer: Buffer;
            name: string;
            mimeType: string;
          }) {
            writes.push(`${locale}/${name} ${mimeType}`);
            current[index] = url(buffer);
            show(url(buffer));
            save.disabled = false;
            if (mode === "edited")
              main
                .querySelector("input")
                ?.setAttribute("value", "Concurrent edit");
          },
        });
      });
      save.onclick = () => {
        saveLog.push(locale);
        if (mode !== "lost") images.set(locale, current);
        if (locale === "zh-TW") text = field.value;
        save.disabled = true;
        status.textContent = "Changes saved";
      };
    };
    for (const locale of images.keys()) tab(locale);
    if (!images.has("zh-TW")) {
      const add = document.createElement("button");
      add.type = "button";
      add.setAttribute("role", "button");
      add.textContent = "Add Chinese (Traditional)";
      main.append(add);
      add.onclick = () => {
        tab("zh-TW");
        select("zh-TW");
        add.remove();
      };
    }
    select("en");
  }
  render();
  const root = new Query(() => [document.body]);
  const api = {
    url: vi.fn(() => entry),
    on: vi.fn(),
    off: vi.fn(),
    reload: vi.fn(render),
    getByRole: root.getByRole.bind(root),
    locator: (selector: string) =>
      root.locator(selector.replaceAll(":visible", "")),
    waitForFunction: (fn: (arg: unknown) => boolean, arg: unknown) => {
      if (!fn(arg)) throw Error("preview was not replaced");
    },
  };
  const options = {
    productId,
    version: "1.2.3",
    publisher: "Studio",
    apply: false,
    reviewed: false,
    files,
    recheck: vi.fn(async () => {}),
    onProgress: (locale: string, state: string) =>
      progress.push(`${locale}/${state}`),
  };
  const run = (overrides: Partial<Parameters<typeof updateGallery>[1]> = {}) =>
    updateGallery(api as unknown as Page, { ...options, ...overrides });
  return { api, run, progress, writes, saveLog, description: () => text };
}

it("keeps preflight read-only, changes one slot and verifies persisted bytes before reporting success", async () => {
  const h = dashboard();
  await h.run();
  expect(h.progress).toEqual(
    LOCALES.map(
      (locale) => locale + (locale === "en" ? "/CHANGE_REQUIRED" : "/VERIFIED"),
    ),
  );
  expect(h.writes).toEqual([]);
  expect(h.saveLog).toEqual([]);
  h.progress.length = 0;
  await h.run({ apply: true });
  expect(h.writes).toEqual(["en/2-choose-dark.png image/png"]);
  expect(h.saveLog).toEqual(["en"]);
  expect(h.progress).toContain("en/SAVED");
  h.progress.length = 0;
  await h.run({ apply: true });
  expect(h.progress).toEqual(LOCALES.map((locale) => `${locale}/VERIFIED`));
  expect(h.saveLog).toEqual(["en"]);
  expect(h.writes).toHaveLength(1);
});

it("never ignores an explicit stale draft digest on a numbered gallery", async () => {
  const h = dashboard();
  await expect(
    h.run({
      apply: true,
      reviewed: true,
      listing: {
        initialize: false,
        reviewedDraft: "a".repeat(64),
        preview: vi.fn(),
        source: {
          edge: 1,
          artwork: 2,
          tagSha: "f".repeat(40),
          operationId: "fixture",
          report: "b".repeat(64),
        },
      },
    }),
  ).rejects.toThrow("CHECK_REQUIRED");
  expect(h.writes).toEqual([]);
  expect(h.saveLog).toEqual([]);
});

it.each(["legacy", "legacy-edited"] as const)(
  "requires a reviewed draft to remove a numbered fifth image and rechecks other fields (%s)",
  async (mode) => {
    const h = dashboard(mode);
    const preview = vi.fn();
    const listing = {
      initialize: false,
      preview,
      source: {
        edge: 1,
        artwork: 2,
        tagSha: "f".repeat(40),
        operationId: "fixture",
        report: "b".repeat(64),
      },
    };
    await h.run({ listing });
    expect(h.progress).toContain("en/REVIEW_REQUIRED");
    const edit = { apply: true, reviewed: true };
    await expect(h.run(edit)).rejects.toThrow("CHECK_REQUIRED");
    await expect(
      h.run({
        ...edit,
        listing: { ...listing, reviewedDraft: "a".repeat(64) },
      }),
    ).rejects.toThrow("CHECK_REQUIRED");
    expect(h.writes).toEqual([]);
    const operation = h.run({
      ...edit,
      listing: { ...listing, reviewedDraft: preview.mock.calls[0]?.[1] },
    });
    if (mode === "legacy-edited") {
      await expect(operation).rejects.toThrow("CHECK_REQUIRED");
      expect(h.saveLog).toEqual([]);
    } else {
      await operation;
      await h.run(edit);
      expect(h.saveLog).toEqual(["en"]);
    }
    expect(h.writes).toEqual(["en/2-choose-dark.png image/png", "en/delete 5"]);
  },
);

it("requires the exact reviewed draft and saves the missing translation before existing edits", async () => {
  const h = dashboard("missing");
  const preview = vi.fn();
  const listing = {
    initialize: false,
    preview,
    source: {
      edge: 1,
      artwork: 2,
      tagSha: "f".repeat(40),
      operationId: "fixture",
      report: "b".repeat(64),
    },
  };
  await h.run({ listing });
  expect(preview).toHaveBeenCalledWith(
    "MISSING",
    expect.stringMatching(/^[a-f0-9]{64}$/),
  );
  const options = {
    apply: true,
    reviewed: true,
    listing: { ...listing, initialize: true, reviewedDraft: "a".repeat(64) },
  };
  await expect(h.run(options)).rejects.toThrow("CHECK_REQUIRED");
  expect(h.writes).toEqual([]);
  expect(h.saveLog).toEqual([]);
  options.listing.reviewedDraft = preview.mock.calls[0]?.[1];
  await h.run(options);
  expect(h.saveLog).toEqual(["zh-TW", "en"]);
  expect(h.description()).toBe(description);
  expect(h.writes).toEqual([
    ...files
      .filter((f) => f.locale === "zh-TW")
      .map((f) => `${f.path} image/png`),
    "en/2-choose-dark.png image/png",
  ]);
  await h.run(options);
  expect(h.saveLog).toEqual(["zh-TW", "en"]);
});

it.each(["conflict", "lost", "edited"] as const)(
  "withholds success on %s data",
  async (mode) => {
    const h = dashboard(mode);
    await expect(h.run({ apply: true })).rejects.toThrow("CHECK_REQUIRED");
    expect(h.saveLog).toEqual(mode === "lost" ? ["en"] : []);
    expect(h.writes).toHaveLength(mode === "conflict" ? 0 : 1);
    expect(h.progress).not.toContain("en/SAVED");
  },
);

it("refuses a late file mismatch before any write and detaches the response observer", async () => {
  const h = dashboard();
  await expect(
    h.run({
      apply: true,
      files: files.map((f) =>
        f.locale === "ru" ? { ...f, sha256: "0".repeat(64) } : f,
      ),
    }),
  ).rejects.toThrow("CHECK_REQUIRED");
  expect(h.writes).toEqual([]);
  expect(h.api.off).toHaveBeenCalledExactlyOnceWith(
    "response",
    h.api.on.mock.calls[0]?.[1],
  );
});

it("does not treat an unverified replacement as an adopted screenshot", async () => {
  const h = dashboard();
  const unverified = files.map((file) => ({
    ...file,
    status: "unverified",
    adoptedSha256: undefined,
  }));
  await h.run({ files: unverified });
  expect(h.progress).toContain("en/REVIEW_REQUIRED");
  await expect(h.run({ files: unverified, apply: true })).rejects.toThrow(
    "CHECK_REQUIRED",
  );
  expect(h.writes).toEqual([]);
  await h.run({ files: unverified, apply: true, reviewed: true });
  expect(h.writes).toEqual(["en/2-choose-dark.png image/png"]);
  expect(h.saveLog).toEqual(["en"]);
});

it("stops before saving if the release changes while the preview is being updated", async () => {
  const h = dashboard();
  const recheck = async () => {
    if (h.writes.length) throw Error("release changed");
  };
  await expect(h.run({ apply: true, recheck })).rejects.toThrow(
    "CHECK_REQUIRED",
  );
  expect(h.writes).toHaveLength(1);
  expect(h.saveLog).toEqual([]);
  expect(h.progress).not.toContain("en/SAVED");
});

it("distinguishes sign-in redirects from a changed product without exposing URL details", async () => {
  const h = dashboard();
  h.api.url.mockReturnValue("https://login.live.com/?synthetic=private");
  await expect(h.run()).rejects.toEqual(Error("AUTH_REQUIRED"));
  h.api.url.mockReturnValue(`${entry}?synthetic=private`);
  await expect(h.run()).rejects.toEqual(Error("CHECK_REQUIRED"));
  expect(h.api.reload).not.toHaveBeenCalled();
  expect(h.writes).toEqual([]);
});
