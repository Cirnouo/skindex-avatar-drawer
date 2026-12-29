// @vitest-environment happy-dom
import { createHash } from "node:crypto";
import { runInNewContext } from "node:vm";
import type { Page } from "@playwright/test";
import { afterEach, expect, it, vi } from "vitest";
import { partnerFixture } from "../e2e/fixtures/partner.ts";
import { LOCALES, PNG_SIGNATURE } from "../src/shared/constants.ts";
import { description } from "./edge-listing.ts";
import type { Options } from "./edge-page.ts";
import { names, Partner, reviewPortal } from "./edge-portal.ts";

vi.mock("./readme/install.ts", async () => ({
  browsers: (await import("../src/shared/constants.ts")).BROWSER_TARGETS,
}));

// Run the same synthetic gallery as the browser suite. Only emulate the locator
// operations it needs. Playwright owns real visibility, scheduling and decode.
class Query {
  constructor(readonly all: () => HTMLElement[]) {}
  elementHandle() {
    const [node, ...rest] = this.all();
    if (!node || rest.length) throw Error("Expected a single control");
    return node;
  }
  where(predicate: (node: HTMLElement) => boolean) {
    return new Query(() => this.all().filter(predicate));
  }
  locator(selector: string) {
    const outside = ":not(screenshots *)";
    const css = selector.replaceAll(":visible", "").replace(outside, "");
    return new Query(() =>
      this.all().flatMap((n) =>
        Array.from(n.querySelectorAll<HTMLElement>(css)),
      ),
    ).where((n) => !selector.includes(outside) || !n.closest("screenshots"));
  }
  getByText(name: RegExp | string) {
    return this.locator("*").where(
      (n) =>
        !n.childElementCount &&
        (typeof name === "string"
          ? n.textContent.trim() === name
          : name.test(n.textContent.trim())),
    );
  }
  getByRole(role: string, { name }: { name: RegExp }) {
    return this.locator(role).where((n) =>
      name.test(n.getAttribute("aria-label") ?? n.textContent),
    );
  }
  filter({ has }: { has?: Query }) {
    return this.where(
      (n) => !n.hidden && (!has || has.all().some((m) => n.contains(m))),
    );
  }
  nth(i: number) {
    return new Query(() => this.all().slice(i, i + 1));
  }
  first() {
    return this.nth(0);
  }
  or(other: Query) {
    return new Query(() => [...this.all(), ...other.all()]);
  }
  count() {
    return this.all().length;
  }
  isVisible() {
    return this.all().some((n) => !n.hidden);
  }
  async waitFor({ state = "visible" } = {}) {
    if (this.isVisible() !== (state === "visible"))
      throw Error("Unexpected fixture layout");
  }
  innerText() {
    const node = this.elementHandle();
    // happy-dom does not insert a line break after the final block element.
    if (node === document.body)
      return Array.from(
        node.querySelectorAll("h1,h2,p,button"),
        (n) => n.textContent,
      ).join("\n");
    return node.textContent;
  }
  allInnerTexts() {
    return this.all().map((n) => n.textContent);
  }
  inputValue() {
    return Reflect.get(this.elementHandle(), "value");
  }
  fill(value: string) {
    const node = this.elementHandle();
    if (!(node instanceof HTMLTextAreaElement))
      throw Error("Expected description");
    node.value = value;
    node.dispatchEvent(new Event("input"));
  }
  evaluate(fn: (node: HTMLElement, arg: unknown) => unknown, arg?: unknown) {
    return fn(this.elementHandle(), arg);
  }
  evaluateAll(
    fn: (nodes: HTMLElement[], arg: unknown) => unknown,
    arg?: unknown,
  ) {
    return fn(this.all(), arg);
  }
  click() {
    this.elementHandle().click();
  }
  setInputFiles(file: { name: string; mimeType: string; buffer: Buffer }) {
    const node = this.elementHandle();
    if (
      !(node instanceof HTMLInputElement) ||
      node.type !== "file" ||
      file.mimeType !== "image/png" ||
      !file.buffer.length
    )
      throw Error("Unexpected upload");
    Object.defineProperty(node, "files", { configurable: true, value: [file] });
    node.dispatchEvent(new Event("change"));
  }
}

afterEach(() => {
  document.body.replaceChildren();
  vi.restoreAllMocks();
});

function portal(mode = "") {
  const productId = "8be0b838-519e-4ff6-b751-d0557ffec781";
  const pathname = `/zh-cn/dashboard/microsoftedge/${productId}/packages/dashboard`;
  let path = pathname;
  const state: Record<string, string | number> = {};
  const script = partnerFixture(mode)
    .split("<script>")[1]
    ?.split("</script>")[0];
  if (!script) throw Error("Missing synthetic portal");
  vi.spyOn(window, "fetch").mockRejectedValue(
    Error("Unexpected external request"),
  );
  vi.spyOn(HTMLImageElement.prototype, "naturalWidth", "get").mockReturnValue(
    350,
  );
  vi.spyOn(HTMLImageElement.prototype, "naturalHeight", "get").mockReturnValue(
    218,
  );
  document.body.innerHTML = "<main></main>";
  // happy-dom rejects underscores in type selectors. Use the standard
  // button equivalent here. The browser suite uses the literal V6 controls.
  const closest = Element.prototype.closest;
  vi.spyOn(Element.prototype, "closest").mockImplementation(function (
    this: Element,
    selector: string,
  ) {
    return closest.call(
      this,
      selector
        .replaceAll("v6_he-button", "button")
        .replaceAll("v6_he-task-item", "button"),
    );
  });
  vi.spyOn(HTMLImageElement.prototype, "decode").mockResolvedValue();
  runInNewContext(script.replaceAll("v6_he-button", "button"), {
    document,
    localStorage: state,
    location: { pathname },
    history: {
      replaceState: (_: null, _title: string, next: string) => {
        path = next;
      },
    },
    setTimeout: (render: () => void) => render(),
  });
  const root = new Query(() => [document.documentElement]);
  const url = () => `https://partner.microsoft.com${path}`;
  const page = Object.assign(root, {
    url,
    waitForURL: (expected: string) => expect(url()).toBe(expected),
    waitForFunction: (fn: (arg: unknown) => boolean, arg: unknown) => {
      if (!fn(arg)) throw Error("Unexpected save state");
    },
  }) as unknown as Page;
  const tileBytes = Buffer.alloc(32);
  tileBytes.set(PNG_SIGNATURE);
  tileBytes.writeUInt32BE(440, 16);
  tileBytes.writeUInt32BE(280, 20);
  const preview = vi.fn((_state: string, _digest: string) => {});
  const onProgress = vi.fn();
  const listing = {
    source: {
      edge: 3,
      artwork: 4,
      tagSha: "a".repeat(40),
      operationId: "fixture",
      report: "b".repeat(64),
    },
    initialize: mode === "missing",
    preview,
  };
  const opts: Options = {
    productId,
    version: "2.3.4",
    publisher: "Test studio",
    files: LOCALES.flatMap((locale) =>
      names.map((name, i) => {
        const bytes = Buffer.from(`${locale}/${name}`);
        return {
          path: bytes.toString(),
          locale,
          slot: i + 1,
          bytes,
          sha256: createHash("sha256").update(bytes).digest("hex"),
          status: "unverified",
        };
      }),
    ),
    apply: false,
    reviewed: false,
    listing,
    tileBytes,
    recheck: vi.fn(async () => {}),
    onProgress,
  };
  const inspect = () => reviewPortal(page, opts);
  const apply = (reviewedDraft = preview.mock.calls[0]?.[1]) =>
    reviewPortal(page, {
      ...opts,
      reviewed: true,
      apply: true,
      listing: { ...listing, reviewedDraft },
    });
  return { state, inspect, apply, page, opts, preview, onProgress };
}

it.each(["current", "legacy", "missing"])(
  "checks every gallery before saving and reopening it (%s)",
  async (mode) => {
    const s = portal(mode);
    await s.inspect();
    expect(s.state).toEqual({});
    expect(s.preview).toHaveBeenCalledWith(
      mode === "missing" ? "MISSING" : "EXISTING",
      expect.stringMatching(/^[a-f0-9]{64}$/),
    );
    await s.apply();
    expect(s.state).toMatchObject({
      saved: 6,
      add: 24,
      remove: mode === "missing" ? 20 : mode === "legacy" ? 30 : 24,
    });
    expect(s.state.forbidden).toBeUndefined();
    for (const locale of LOCALES)
      expect(s.onProgress).toHaveBeenCalledWith(locale, "SAVED");
    if (mode === "missing")
      expect(s.state).toMatchObject({
        created: 1,
        assets: 2,
        "desczh-TW": description,
      });
    expect(window.fetch).not.toHaveBeenCalled();
  },
);

it("times out without editing when the expected dashboard identity never appears", async () => {
  const s = portal("missing-owner");
  vi.useFakeTimers();
  try {
    const check = expect(s.inspect()).rejects.toThrow("CHECK_REQUIRED");
    await vi.advanceTimersByTimeAsync(10000);
    await check;
    expect(s.state).toEqual({});
    expect(s.preview).not.toHaveBeenCalled();
  } finally {
    vi.useRealTimers();
  }
});
it.each([
  "other-account",
  "misleading-owner",
  "warning",
  "misplaced-alert",
  "duplicate-edit",
  "pending",
  "foreign-package",
  "wrong-language",
  "caption",
  "extra",
  "unexpected",
  "reordered",
])("stops preflight on %s before changing the draft", async (mode) => {
  const s = portal(mode);
  await expect(s.inspect()).rejects.toThrow();
  expect(s.state).toEqual({});
  expect(s.preview).not.toHaveBeenCalled();
});

it("rejects a stale draft before the first upload", async () => {
  const s = portal();
  await s.inspect();
  await expect(s.apply("0".repeat(64))).rejects.toThrow("CHECK_REQUIRED");
  expect(s.state).toEqual({});
});

it("preserves an original when another field changes after appending", async () => {
  const s = portal();
  const ui = new Partner(s.page, s.opts);
  await ui.open();
  await ui.openLanguage("en");
  const row = await ui.read("en");
  const count = row.images.length;
  row.images = await ui.append(row, 0);
  await ui.description.fill("Unreviewed change");
  await expect(ui.removeFirst(row, count)).rejects.toThrow("CHECK_REQUIRED");
  expect(s.state).toEqual({ add: 1 });
});
