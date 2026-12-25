import { describe, expect, it } from "vitest";
import { checkCandidate } from "./release.ts";

const input = {
  version: "1.10.0",
  baseline: "1.9.0",
  head: "1".repeat(40),
  expectedCommit: "1".repeat(40),
  sha256: "a".repeat(64),
  expectedDigest: "a".repeat(64),
  dirty: false,
};
describe("offline release candidate", () => {
  it("checks numeric progression or an explicit first release", () => {
    expect(() => checkCandidate(input)).not.toThrow();
    expect(() => checkCandidate({ ...input, baseline: "first" })).not.toThrow();
  });
  it.each([
    { baseline: "" },
    { baseline: "v1.9.0" },
    { baseline: "1.9.0-beta.1" },
    { baseline: "01.0.0" },
    { baseline: "1.10.0" },
    { baseline: "1.11.0" },
    { version: "1.10" },
    { expectedDigest: "" },
    { expectedDigest: "b".repeat(64) },
    { expectedCommit: "1".repeat(7) },
    { expectedCommit: "2".repeat(40) },
    { dirty: true },
  ])("rejects stale or unverifiable input %j", (change) =>
    expect(() => checkCandidate({ ...input, ...change })).toThrow(),
  );
});
