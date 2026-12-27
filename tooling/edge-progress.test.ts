import { expect, it } from "vitest";
import { journal } from "./edge-progress.ts";

const names = ["a", "b", "c", "d"];
const before = names.map((name, i) => ({ name, id: String(i).repeat(64) }));
const added = names.map((name, i) => ({ name, id: String(i + 4).repeat(64) }));
const state = { fields: "marker", before, added, verified: false };
const row = { locale: "en" as const, images: before, fields: "marker" };
it("recognizes only the original, rotated, or pending fifth screenshot observed for this locale", () => {
  const p = journal(undefined, "key");
  p.record(row.locale, state);
  for (let k = 0; k < 5; k++) {
    const images = [...before.slice(k), ...added.slice(0, k)];
    expect(p.resume({ ...row, images }, names)).toMatchObject({
      index: k,
      extra: false,
      done: k === 4,
    });
    if (k < 4)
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
