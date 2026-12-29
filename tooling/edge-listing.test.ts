import { expect, it } from "vitest";
import { draftDigest, listingState } from "./edge-listing.ts";

it("distinguishes new translated listings from replacements and blocks mixed images", () => {
  const target = ["a", "b", "c", "d"];
  expect(
    listingState(false, "matches", ["a", "b", "old", "d", "e"], target),
  ).toBe("EXISTING");
  for (const invalid of [
    ["a", "", "old", "d", "e"],
    ["a", "", "c", "d", ""],
    ["a", "b", "c"],
    ["a", "b", "c", "d", "e", "f"],
  ])
    expect(listingState(false, "matches", invalid, target)).toBe("CONFLICT");
  expect(listingState(true, "unavailable", [], target)).toBe("MISSING");
  expect(listingState(false, "empty", ["", "", "", ""], target)).toBe("EMPTY");
  expect(listingState(false, "matches", ["a", "", "c", ""], target)).toBe(
    "PARTIAL",
  );
  expect(listingState(false, "matches", ["a", "x", "", ""], target)).toBe(
    "CONFLICT",
  );
  expect(listingState(false, "unavailable", target, target)).toBe("CONFLICT");
  expect(listingState(false, "conflict", target, target)).toBe("CONFLICT");
  expect(listingState(false, "matches", target, target)).toBe("EXISTING");
});
it("binds a draft to the release, uploaded build, report, other fields and screenshot order", () => {
  const source = {
    edge: 1,
    artwork: 2,
    report: "abcdef",
    operationId: "upload1",
    tagSha: "abc",
  };
  const entry = {
    locale: "zh-TW",
    text: "empty" as const,
    missing: false,
    fields: "other fields",
    before: ["", ""],
    files: [{ sha256: "1" }, { sha256: "2" }],
  };
  const token = (run = source, row = entry) =>
    draftDigest(run, "product", "publisher", "0.1.2", [row]);
  expect(token()).toMatch(/^[0-9a-f]{64}$/);
  expect(token({ ...source, edge: 3 })).not.toBe(token());
  expect(token({ ...source, operationId: "upload2" })).not.toBe(token());
  expect(token(source, { ...entry, fields: "new" })).not.toBe(token());
  expect(token(source, { ...entry, files: entry.files.toReversed() })).not.toBe(
    token(),
  );
});
