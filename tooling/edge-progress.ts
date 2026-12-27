import { randomUUID } from "node:crypto";
import { readFileSync, renameSync, writeFileSync } from "node:fs";
import { dirname } from "node:path";
import { isDeepStrictEqual } from "node:util";
import { LOCALES } from "../src/shared/constants.ts";
import type { Language, Listing, Picture } from "./edge-portal.ts";
import { refuseLink } from "./package.ts";

type Checkpoint = {
  fields: string;
  before: Picture[];
  added: Picture[];
  verified: boolean;
};
function check(ok: unknown): asserts ok {
  if (!ok) throw Error("CHECK_REQUIRED");
}

// Only opaque asset identifiers and hashes, never signed URLs, account details or form text.
export function journal(path: string | undefined, binding: string) {
  const rows = new Map<Language, Checkpoint>();
  if (path) {
    check(refuseLink(dirname(path))?.isDirectory());
    const file = refuseLink(path);
    if (file) {
      check(file.isFile() && file.size < 64000);
      const log = JSON.parse(readFileSync(path, "utf8"));
      check(log.binding === binding && Array.isArray(log.rows));
      for (const [locale, state] of log.rows) {
        check(
          LOCALES.includes(locale) &&
            !rows.has(locale) &&
            state &&
            typeof state.verified === "boolean",
        );
        rows.set(locale, state);
      }
    }
  }
  function record(locale: Language, state: Checkpoint) {
    rows.set(locale, state);
    if (!path) return;
    refuseLink(path);
    const tmp = path + "." + randomUUID();
    writeFileSync(tmp, JSON.stringify({ binding, rows: [...rows] }), {
      flag: "wx",
      mode: 0o600,
    });
    renameSync(tmp, path);
  }
  function resume(row: Listing, names: string[]) {
    const saved = rows.get(row.locale);
    const state = saved ?? {
      fields: row.fields,
      before: row.images,
      added: [],
      verified: false,
    };
    check(
      row.fields === state.fields &&
        state.before.length === 4 &&
        state.added.length <= 4,
    );
    for (const group of [state.before, state.added]) {
      check(
        group.every(
          (p, i) => p.name === names[i] && /^[0-9a-f]{64}$/.test(p.id),
        ),
      );
    }
    const ids = [...state.before, ...state.added].map((x) => x.id);
    check(new Set(ids).size === ids.length);
    if (state.verified && state.added.length === 0) {
      check(
        row.locale === "zh-TW" && isDeepStrictEqual(row.images, state.before),
      );
      return { index: 4, extra: false, done: true, state };
    }
    // An interrupted edit may have persisted the new fifth image, the rotated
    // quartet, or only the last saved quartet. Never infer identity from names.
    for (let k = state.added.length; k >= 0; k--) {
      const extra = row.images.length === 5;
      if (extra && k >= state.added.length) continue;
      const added = state.added.slice(0, k + Number(extra));
      if (!isDeepStrictEqual([...state.before.slice(k), ...added], row.images))
        continue;
      const done = k === 4;
      check(!state.verified || done);
      return { index: k, extra, done, state: { ...state, added } };
    }
    throw Error("CHECK_REQUIRED");
  }
  return { resume, record };
}
