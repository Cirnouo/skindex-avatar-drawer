import { describe, expect, it } from "vitest";
import { validateBranch, validateCommit } from "./governance.ts";

describe("conventional commit validation", () => {
  it.each([
    "feat(popup): add preview",
    "fix(skin-conversion): preserve alpha",
    "refactor(shared)!: replace pixel representation",
    "feat(extension): revise request\n\nBREAKING CHANGE: request uses flat pixels",
    "revert(popup): revert preview change\n\nThis reverts commit abc123.",
  ])("accepts %s", (message) => expect(validateCommit(message)).toEqual([]));

  // Removing any grammar boundary must allow at least one of these invalid cases.
  it.each([
    "feat: add preview",
    "feat(popup,shared): add preview",
    "feat(unknown): add preview",
    "Feature(popup): add preview",
    "feat(Popup): add preview",
    "feat(popup): ",
    "feat(popup): add preview.",
    "feat(popup): add preview\nbody without blank line",
    'Revert "feat(popup): add preview"',
    "fixup! feat(popup): add preview",
    `feat(popup): ${"x".repeat(90)}`,
    "feat(popup)! add preview",
    "Merge branch 'pretend' into main",
    "Merge pull request #123 from pretend/branch",
  ])("rejects %s", (message) =>
    expect(validateCommit(message).length).toBeGreaterThan(0),
  );
});

describe("branch validation", () => {
  it("reserves the two dependency branch families for verified CI events", () => {
    for (const ref of [
      "dependabot/npm_and_yarn/vitest-5.2.0",
      "dependabot/npm_and_yarn/@playwright/test-1.66.2",
      "dependabot/github_actions/actions/checkout-7",
      "dependabot/github_actions/ci-actions-1e2c4f67aa",
    ]) {
      expect(validateBranch(ref)).not.toEqual([]);
      expect(validateBranch(ref, true)).toEqual([]);
    }
    for (const ref of [
      "dependabot/github_actions/",
      "dependabot/docker/example",
      "dependabot/npm_and_yarn/../pkg",
      "dependabot/npm_and_yarn//pkg",
      "dependabot/github_actions/bad name",
      "random/foo",
    ])
      expect(validateBranch(ref, true)).not.toEqual([]);
  });

  it.each([
    "main",
    "codex/build-avatar-uploader",
    "feat/skin-preview",
    "fix/alpha",
    "hotfix/canvas",
    "chore/deps",
    "docs/guide",
    "refactor/pixels",
    "test/decoder",
    "ci/checks",
    "release/0.1.0",
    "release/1.2.3-rc.1+build.7",
  ])("accepts %s", (branch) => expect(validateBranch(branch)).toEqual([]));
  it.each([
    "master",
    "feature/preview",
    "feat/Upper",
    "feat/a_b",
    "feat/a.b",
    "feat/-bad",
    "feat/bad-",
    "feat/two--dashes",
    "feat/a/b",
    "release/01.2.3",
    "release/1.2",
    "release/1.2.3-01",
    "codex/",
  ])("rejects %s", (branch) =>
    expect(validateBranch(branch).length).toBeGreaterThan(0),
  );
});
