import { describe, expect, it } from "vitest";
import { checkCandidate, releaseNotes } from "./release.ts";

const input = {
  version: "1.10.0",
  baseline: "1.9.0",
  head: "1".repeat(40),
  expectedCommit: "1".repeat(40),
  sha256: "a".repeat(64),
  expectedDigest: "a".repeat(64),
  dirty: false,
};
describe("release notes", () => {
  const entry = "## [1.10.0] - 2026-12-26\n\n### Added\n\n- A new feature.";
  const notes = (section: string) =>
    releaseNotes(
      "1.10.0",
      "1.10.0",
      "1.9.0",
      `## [Unreleased]\n- Later\n${section}`,
    );
  it("extracts just the approved version and supports a first release", () => {
    expect(notes(`${entry}\n## [1.9.0] - 2026-01-01\n- Previous`)).toEqual({
      title: "v1.10.0",
      tag: "v1.10.0",
      body: "### Added\n\n- A new feature.",
    });
    expect(
      releaseNotes("1.10.0", "1.10.0", "first", `## [Unreleased]\n${entry}`)
        .tag,
    ).toBe("v1.10.0");
  });
  it("promotes only a reviewed final contributor section", () => {
    const credit = "- @octocat made their first contribution in #12";
    expect(notes(entry + "\n\n### New Contributors\n\n" + credit).body).toBe(
      "### Added\n\n- A new feature.\n\n## New Contributors\n\n" + credit,
    );
  });
  it.each([
    entry + "\n### New Contributors",
    entry + "\n### New Contributors\n- No account",
    entry + "\n### New Contributors\n- @octocat\n### Security\n- Later",
    `${entry}\n${entry}`,
    entry.replace("A new feature.", " "),
    entry.replace("### Added", "### Misc"),
    `${entry}\n- A new feature.`,
    `${entry}\n## [2.0.0] - 2026-10-10\n- Future`,
    entry.replace("1.10.0", "1.11.0"),
    `${entry}\n### Security`,
    `${entry}\n\nThis dated version records the packaged implementation.`,
  ])("rejects unreviewable notes %s", (section) =>
    expect(() => notes(section)).toThrow(),
  );
  it("rejects a version outside the checkout", () =>
    expect(() =>
      releaseNotes("1.10.0", "1.9.0", "first", `## [Unreleased]\n${entry}`),
    ).toThrow());
});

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
    { version: "0.0.0", baseline: "first" },
    { version: "65536.0.0" },
    { expectedDigest: "" },
    { expectedDigest: "b".repeat(64) },
    { expectedCommit: "1".repeat(7) },
    { expectedCommit: "2".repeat(40) },
    { dirty: true },
  ])("rejects stale or unverifiable input %j", (change) =>
    expect(() => checkCandidate({ ...input, ...change })).toThrow(),
  );
});
