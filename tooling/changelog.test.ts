import { readFileSync } from "node:fs";
import { expect, it } from "vitest";
import { checkPrChangelog } from "./changelog.ts";

const changelog = (entries = "", past = "Original entry.") => `# Changelog

## [Unreleased]

${entries}

## [1.0.0] - 2026-01-01

### Added

- ${past}
`;
const entry = "### Fixed\n\n- The preview now follows the selected skin.";
const empty = changelog();
const noted = changelog(entry);
const reason = "No user impact - Only the unit test fixture changes.";

it("accepts additions, revisions, reversions and release rollovers", () => {
  checkPrChangelog(empty, noted);
  checkPrChangelog(noted, changelog(entry.replace("skin.", "skin and theme.")));
  checkPrChangelog(noted, empty);
  checkPrChangelog(
    noted,
    noted.replace("### Fixed", "## [1.0.1] - 2026-01-02\n\n### Fixed"),
  );
});

it("requires evidence from this PR even with pending changes and dated edits", () => {
  for (const value of [
    noted,
    noted.replaceAll("\n", "\r\n"),
    changelog(entry, "A historical correction."),
    changelog(entry.replace("now", "now  ")),
  ]) {
    expect(() => checkPrChangelog(noted, value)).toThrow(/Unreleased/);
  }
});

it("does not count editing credits or reordering pending entries as a change in behavior", () => {
  const credited = changelog(
    `${entry}\n\n### New Contributors\n\n- @example fixed the preview.`,
  );
  expect(() => checkPrChangelog(noted, credited)).toThrow(/Unreleased/);
  checkPrChangelog(noted, credited, reason);
  const first = "### Fixed\n\n- Fixed A.\n- Fixed B.";
  const second = "### Fixed\n\n- Fixed B.\n- Fixed A.";
  expect(() => checkPrChangelog(changelog(first), changelog(second))).toThrow(
    /Unreleased/,
  );
});

it("accepts a reason in a visible standalone line without relying on the title", () => {
  checkPrChangelog(
    empty,
    empty,
    `## Changelog\r\n\r\n${reason}\r\n\r\n## Verification`,
  );
  checkPrChangelog(noted, noted, "No user impact - 仅调整 CI 的测试顺序。");
});

it.each([
  null,
  "",
  "No user impact - ",
  "No user impact - N/A",
  "No user impact - TODO",
  "No user impact - <!-- explain -->",
  `<!--\n${reason}\n-->`,
  `> ${reason}`,
  `~~~text\n${reason}\n~~~`,
  readFileSync(".github/PULL_REQUEST_TEMPLATE.md", "utf8"),
])("rejects missing or template-only reasons (case %$)", (body) => {
  expect(() => checkPrChangelog(empty, empty, body)).toThrow(/Unreleased/);
});

it.each([
  "### Incorrect\n\n- A note.",
  "### Changed",
  `${entry}\n- The preview now follows the selected skin.`,
  `${entry}\n  more text`,
])(
  "requires release-ready notes even when an exemption is present (%$)",
  (body) => {
    expect(() => checkPrChangelog(empty, changelog(body), reason)).toThrow();
  },
);
it("requires the Unreleased heading to remain available", () => {
  expect(() =>
    checkPrChangelog(noted, empty.replace("## [Unreleased]", ""), reason),
  ).toThrow(/Unreleased/);
});
