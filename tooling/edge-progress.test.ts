import { mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { expect, it, onTestFinished } from "vitest";
import { LOCALES } from "../src/shared/constants.ts";
import { journal } from "./edge-progress.ts";

const names = ["a", "b", "c", "d"];
const before = names.map((name, i) => ({ name, id: String(i).repeat(64) }));
const fifth = { name: "5-download-dark.png", id: "4".repeat(64) };
const added = names.map((name, i) => ({ name, id: String(i + 5).repeat(64) }));
const state = { fields: "marker", before, added, verified: false };
const row = { locale: "en" as const, images: before, fields: "marker" };
it("recognizes only the original, rotated, or pending fifth screenshot observed for this locale", () => {
  const p = journal(undefined, "key");
  p.record(row.locale, state);
  for (let k = 0; k <= names.length; k++) {
    const images = [...before.slice(k), ...added.slice(0, k)];
    expect(p.resume({ ...row, images }, names)).toMatchObject({
      index: k,
      extra: false,
      done: k === names.length,
    });
    if (k < names.length)
      expect(
        p.resume(
          { ...row, images: [...images, ...added.slice(k, k + 1)] },
          names,
        ),
      ).toMatchObject({ index: k, extra: true, done: false });
  }
  expect(() =>
    p.resume({ ...row, images: [...added].reverse() }, names),
  ).toThrow();
  expect(() => p.resume({ ...row, fields: "foreign" }, names)).toThrow();
  p.record(row.locale, { ...state, verified: true });
  expect(() => p.resume(row, names)).toThrow();
  expect(() =>
    p.resume({ ...row, images: [...added, ...before] }, names),
  ).toThrow();
});

it.each(["5-download-dark.png", "5-link-dark.png"])(
  "migrates five slots through pending rotations and a final removal of %s",
  (name) => {
    const j = journal(undefined, "gallery");
    const old = [...before, { ...fifth, name }];
    const resume = (images: typeof old) => j.resume({ ...row, images }, names);
    expect(resume(old).done).toBe(false);
    expect(() => resume([...old, ...added.slice(0, 1)])).toThrow(
      "CHECK_REQUIRED",
    );
    j.record(row.locale, { ...state, before: old });
    for (let k = 0; k <= added.length; k++) {
      const current = [...old.slice(k), ...added.slice(0, k)];
      expect(resume(current)).toMatchObject({
        index: k,
        extra: false,
        done: false,
      });
      if (k < added.length)
        expect(resume([...current, ...added.slice(k, k + 1)])).toMatchObject({
          index: k,
          extra: true,
          done: false,
        });
    }
    expect(() => resume(before)).toThrow("CHECK_REQUIRED");
    expect(() => resume([...added, fifth])).toThrow("CHECK_REQUIRED");
    expect(resume(added)).toMatchObject({ index: 4, extra: false, done: true });
    expect(() => resume(old)).toThrow("CHECK_REQUIRED");
  },
);

it("rejects unrecognized, repeated, reordered or excess legacy originals", () => {
  for (const images of [
    [...before, { ...fifth, name: "5-unknown.png" }],
    [...before, { ...fifth, id: "0".repeat(64) }],
    [fifth, ...before],
    [...before, fifth, ...added.slice(0, 1)],
    [...before, ...added.slice(0, 1)],
  ])
    expect(() =>
      journal(undefined, "key").resume({ ...row, images }, names),
    ).toThrow("CHECK_REQUIRED");
});

function checkpoint() {
  const dir = mkdtempSync(join(tmpdir(), "edge-checkpoints-"));
  onTestFinished(() => rmSync(dir, { recursive: true, force: true }));
  return join(dir, "progress.json");
}

it.each([4, 5])(
  "seals a completed %i-image rotation after an interrupted save",
  (count) => {
    const path = checkpoint();
    const key = "confirmed-draft";
    const original = [...before, fifth].slice(0, count);
    journal(path, key).record(row.locale, { ...state, before: original });
    const read = (images: typeof before) =>
      journal(path, key).resume({ ...row, images }, names);
    expect(read(added).done).toBe(true);
    const previous = [...original.slice(3), ...added.slice(0, 3)];
    expect(() => read(previous)).toThrow("CHECK_REQUIRED");
  },
);

it("persists six separate galleries and resumes an interruption without repeating a saved upload", () => {
  const path = checkpoint();
  const key = "reviewed-gallery";
  const log = journal(path, key);
  for (const locale of LOCALES) {
    log.record(locale, {
      ...state,
      fields: locale,
      added: locale === "en" ? added.slice(0, 2) : added,
      verified: locale !== "en",
    });
  }
  const resumed = journal(path, key);
  for (const locale of LOCALES) {
    if (locale === "en") continue;
    expect(
      resumed.resume({ locale, fields: locale, images: added }, names),
    ).toMatchObject({ index: 4, done: true, extra: false });
  }
  const listing = { ...row, fields: "en" };
  const rotated = [...before.slice(1), ...added.slice(0, 1)];
  const pending = [...rotated, ...added.slice(1, 2)];
  const resume = (images: typeof before) =>
    journal(path, key).resume({ ...listing, images }, names);
  expect(resume(pending)).toMatchObject({ index: 1, extra: true, done: false });
  expect(resume(rotated)).toMatchObject({
    index: 1,
    extra: false,
    state: { added: added.slice(0, 1) },
  });
  expect(resume(pending.slice(1))).toMatchObject({ index: 2, extra: false });
  resumed.record("en", { ...state, fields: "en", verified: true });
  expect(resume(added).done).toBe(true);
  expect(() => resume(rotated)).toThrow("CHECK_REQUIRED");
  expect(() => journal(path, "another-release")).toThrow("CHECK_REQUIRED");
});

it("only treats an unchanged initial zh-TW gallery as verified without replacements", () => {
  const path = checkpoint();
  const log = journal(path, "key");
  for (const locale of ["en", "zh-TW"] as const)
    log.record(locale, { ...state, added: [], verified: true });
  const reloaded = journal(path, "key");
  const tw = { ...row, locale: "zh-TW" as const };
  expect(reloaded.resume(tw, names)).toMatchObject({
    index: 4,
    extra: false,
    done: true,
  });
  expect(() => reloaded.resume(row, names)).toThrow("CHECK_REQUIRED");
  expect(() => reloaded.resume({ ...tw, images: added }, names)).toThrow(
    "CHECK_REQUIRED",
  );
  expect(() => reloaded.resume({ ...tw, fields: "changed" }, names)).toThrow(
    "CHECK_REQUIRED",
  );
});

it.each([
  ["unknown locale", [["fr", state]]],
  [
    "duplicate locale",
    [
      ["en", state],
      ["en", state],
    ],
  ],
  ["missing record", [["en", null]]],
  ["invalid verification", [["en", { ...state, verified: "false" }]]],
  ["invalid rows", {}],
] as const)("refuses %s without rewriting the checkpoint", (_, rows) => {
  const path = checkpoint();
  const data = JSON.stringify({ binding: "key", rows });
  writeFileSync(path, data);
  expect(() => journal(path, "key")).toThrow("CHECK_REQUIRED");
  expect(readFileSync(path, "utf8")).toBe(data);
});

it("rejects a truncated journal and a valid one at the size limit", () => {
  const path = checkpoint();
  writeFileSync(path, '{"binding":');
  expect(() => journal(path, "key")).toThrow(SyntaxError);
  writeFileSync(
    path,
    JSON.stringify({ binding: "key", rows: [] }).padEnd(64000),
  );
  expect(() => journal(path, "key")).toThrow("CHECK_REQUIRED");
});

it.each<[string, Partial<typeof state>]>([
  ["incomplete original", { before: before.slice(1) }],
  ["too many replacements", { added: [...added, ...added] }],
  ["reordered files", { added: [...added].reverse() }],
  ["duplicate identities", { added: before }],
  ["invalid identity", { added: [{ name: "a", id: "untrusted" }] }],
])("does not resume a stored gallery with %s", (_, change) => {
  const path = checkpoint();
  journal(path, "key").record("en", { ...state, ...change });
  expect(() => journal(path, "key").resume(row, names)).toThrow(
    "CHECK_REQUIRED",
  );
});
