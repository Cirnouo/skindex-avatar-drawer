import { execFileSync, spawnSync } from "node:child_process";
import { mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
import { afterEach, describe, expect, it } from "vitest";

const cli = resolve("tooling/validate-git.ts");
const bot = { login: "dependabot[bot]", id: 49699333, type: "Bot" };
const upstream = { full_name: "owner/project" };
const repositories: string[] = [];
function repository() {
  const cwd = mkdtempSync(join(tmpdir(), "avatar-governance-"));
  repositories.push(cwd);
  const git = (...args: string[]) =>
    execFileSync("git", args, {
      cwd,
      encoding: "utf8",
      stdio: ["ignore", "pipe", "pipe"],
    }).trim();
  git("init", "-b", "main");
  git("config", "user.name", "Validator Fixture");
  git("config", "user.email", "fixture@example.invalid");
  git("config", "commit.gpgsign", "false");
  git("config", "core.hooksPath", ".no-hooks");
  const commit = (message: string) => {
    git("commit", "--allow-empty", "-m", message);
    return git("rev-parse", "HEAD");
  };
  const run = (...args: string[]) =>
    spawnSync(process.execPath, [cli, ...args], { cwd, encoding: "utf8" });
  const event = (name: string, data: unknown) => {
    const eventPath = join(cwd, "event.json");
    writeFileSync(eventPath, JSON.stringify(data));
    return spawnSync(process.execPath, [cli, "--ci"], {
      cwd,
      encoding: "utf8",
      env: {
        ...process.env,
        GITHUB_EVENT_NAME: name,
        GITHUB_EVENT_PATH: eventPath,
        GITHUB_REPOSITORY: upstream.full_name,
        GITHUB_REF_NAME: "main",
      },
    });
  };
  const stageChangelog = (body: string, published = "Earlier change.") => {
    writeFileSync(
      join(cwd, "CHANGELOG.md"),
      `# Changelog\n\n## [Unreleased]\n\n${body}\n\n## [1.0.0] - 2026-12-01\n\n### Added\n\n- ${published}\n`,
    );
    git("add", "CHANGELOG.md");
  };
  return { git, commit, run, event, stageChangelog };
}
afterEach(() => {
  for (const cwd of repositories.splice(0))
    rmSync(cwd, { recursive: true, force: true });
});

// Each case starts several real Git and Node processes on Windows.
describe("Git CLI against real temporary history", {
  timeout: process.platform === "win32" ? 45_000 : undefined,
}, () => {
  it("checks an initial main push even when checkout has created origin/main", () => {
    const repo = repository();
    const after = repo.commit("invalid initial commit");
    repo.git("update-ref", "refs/remotes/origin/main", after);
    expect(
      repo.event("push", {
        before: "0".repeat(40),
        after,
        ref: "refs/heads/main",
      }).status,
    ).toBe(1);
  });
  it("does not mistake a non-merge commit or PR title for a topology merge", () => {
    const repo = repository();
    const base = repo.commit("chore(governance): initialize");
    repo.commit("Merge branch 'pretend' into main");
    expect(repo.run("--range", `${base}..HEAD`).status).toBe(1);
    expect(repo.run("--title", "Merge branch 'pretend' into main").status).toBe(
      1,
    );
  });
  it("returns failure for an invalid message and invalid branch", () => {
    const repo = repository();
    expect(repo.run("--message", "bad message").status).toBe(1);
    expect(repo.run("--branch", "feat/Bad").status).toBe(1);
    expect(repo.run("--title", "fix: missing scope").status).toBe(1);
  });
  it("validates only the selected non-merge range", () => {
    const repo = repository();
    const base = repo.commit("legacy initial");
    const good = repo.commit("feat(popup): add preview");
    expect(repo.run("--range", `${base}..${good}`).status).toBe(0);
    repo.commit("bad commit");
    expect(repo.run("--range", `${base}..HEAD`).status).toBe(1);
  });
  it("checks PR commits, title, and source branch", () => {
    const repo = repository();
    repo.stageChangelog("");
    const base = repo.commit("chore(governance): initialize");
    repo.stageChangelog("### Added\n\n- Preview a skin before drawing.");
    const head = repo.commit("feat(popup): add preview");
    const pr = {
      base: { sha: base },
      head: { sha: head, ref: "feat/preview" },
      title: "feat(popup): add preview",
    };
    expect(
      repo.event("pull_request", { number: 1, pull_request: pr }).status,
    ).toBe(0);
    expect(
      repo.event("pull_request", {
        number: 1,
        pull_request: { ...pr, title: "bad title" },
      }).status,
    ).toBe(1);
    expect(
      repo.event("pull_request", {
        number: 1,
        pull_request: { ...pr, head: { sha: head, ref: "feature/preview" } },
      }).status,
    ).toBe(1);
  });
  it("requires an Unreleased entry or a reason and accepts an edited PR body", () => {
    const repo = repository();
    repo.stageChangelog("### Fixed\n\n- A previous fix.");
    const base = repo.commit("chore(governance): initialize");
    const head = repo.commit("ci(tooling): refresh the runner");
    const check = (body: string | null) =>
      repo.event("pull_request", {
        action: "edited",
        number: 15,
        pull_request: {
          title: "ci(tooling): refresh the runner",
          body,
          base: { sha: base },
          head: { sha: head, ref: "ci/runner" },
        },
      });
    const missing = check(null);
    expect(missing.status).toBe(1);
    expect(missing.stderr).toContain("Unreleased");
    expect(check("No user impact - Only the CI runner changes.").status).toBe(
      0,
    );
  });

  it("compares with the merge base even if main acquired notes or the checkout contains a new entry", () => {
    const repo = repository();
    repo.stageChangelog("");
    const fork = repo.commit("chore(governance): initialize");
    repo.stageChangelog("### Changed\n\n- An unrelated change.");
    const base = repo.commit("feat(popup): improve colors");
    repo.git("checkout", "-b", "fix/draw", fork);
    repo.stageChangelog("", "Reworded history.");
    const head = repo.commit("fix(popup): correct drawing");
    repo.stageChangelog("### Fixed\n\n- Unsaved in the PR.");
    const result = repo.event("pull_request", {
      number: 7,
      pull_request: {
        title: "fix(popup): correct drawing",
        base: { sha: base },
        head: { sha: head, ref: "fix/draw" },
      },
    });
    expect(result.status).toBe(1);
    expect(result.stderr).toContain("Unreleased");
  });

  it("uses the same-repository PR author even when a maintainer edits the title", () => {
    const repo = repository();
    const base = repo.commit("chore(governance): initialize");
    const title = "chore(dependencies): bump the vitest group with 2 updates";
    const head = repo.commit(
      `${title}\n\nBumps both packages.\n\n---\nupdated-dependencies:\n- dependency-name: vitest\n...\n\nSigned-off-by: dependabot[bot] <bot@example.invalid>`,
    );
    const ref = "dependabot/npm_and_yarn/vitest-123456789a";
    const pr = (user: unknown, source = upstream) =>
      repo.event("pull_request", {
        number: 45,
        repository: upstream,
        sender: { login: "maintainer" },
        pull_request: {
          user,
          title,
          base: { sha: base, repo: upstream },
          head: { sha: head, ref, repo: source },
        },
      });
    expect(pr(bot).status).toBe(0);
    expect(pr({ ...bot, id: 5 }).status).toBe(1);
    expect(pr(bot, { full_name: "fork/project" }).status).toBe(1);
    expect(pr(undefined).status).toBe(1);
    expect(repo.run("--branch", ref).status).toBe(1);
  });

  it("checks Dependabot push sender for new and incremental branches", () => {
    const repo = repository();
    const base = repo.commit("legacy base");
    repo.git("update-ref", "refs/remotes/origin/main", base);
    const after = repo.commit("chore(dependencies): bump actions/checkout");
    const push = (sender: unknown, before = base) =>
      repo.event("push", {
        sender,
        repository: upstream,
        before,
        after,
        ref: "refs/heads/dependabot/github_actions/actions/checkout-7",
      });
    expect(push(bot, "0".repeat(40)).status).toBe(0);
    expect(push(bot).status).toBe(0);
    expect(push({ ...bot, type: "User" }).status).toBe(1);
    expect(push(undefined).status).toBe(1);
  });

  it("checks the eventual squash subject and every commit on a bot PR", () => {
    const repo = repository();
    const base = repo.commit("chore(governance): initialize");
    const title = `chore(dependencies): bump ${"x".repeat(70)}`;
    const ref = "dependabot/npm_and_yarn/tools-ab12cd34ef";
    const valid = repo.commit("chore(dependencies): bump tools");
    const check = (sha: string, subject: string) =>
      repo.event("pull_request", {
        number: 123,
        repository: upstream,
        pull_request: {
          user: bot,
          title: subject,
          base: { sha: base, repo: upstream },
          head: { sha, ref, repo: upstream },
        },
      });
    expect(check(valid, title).stderr).toContain("squash");
    repo.commit("invalid intermediate message");
    const head = repo.commit("chore(dependencies): bump more tools");
    expect(check(head, "chore(dependencies): bump tools").status).toBe(1);
  });

  it("checks rebased Dependabot pushes even when the old tip is unavailable", () => {
    const repo = repository();
    const base = repo.commit("legacy base");
    repo.git("update-ref", "refs/remotes/origin/main", base);
    const push = (after: string) =>
      repo.event("push", {
        sender: bot,
        repository: upstream,
        ref: "refs/heads/dependabot/github_actions/actions/checkout-7",
        before: "b".repeat(40),
        forced: true,
        after,
      });
    expect(
      push(repo.commit("chore(dependencies): bump actions/checkout")).status,
    ).toBe(0);
    expect(push(repo.commit("invalid after rebase")).status).toBe(1);
    repo.git("update-ref", "-d", "refs/remotes/origin/main");
    expect(push(repo.commit("chore(dependencies): retry")).status).toBe(1);
  });

  it("uses the before/head push range and skips deletion events", () => {
    const repo = repository();
    const before = repo.commit("legacy initial");
    const after = repo.commit("fix(popup): repair preview");
    expect(
      repo.event("push", { before, after, ref: "refs/heads/fix/preview" })
        .status,
    ).toBe(0);
    expect(
      repo.event("push", { before, after, ref: "refs/heads/invalid" }).status,
    ).toBe(1);
    const bad = repo.commit("bad commit");
    expect(
      repo.event("push", { before, after: bad, ref: "refs/heads/fix/preview" })
        .status,
    ).toBe(1);
    expect(repo.event("push", { deleted: true }).status).toBe(0);
  });
  it("uses origin/main merge-base for a new branch", () => {
    const repo = repository();
    const base = repo.commit("legacy initial");
    repo.git("update-ref", "refs/remotes/origin/main", base);
    const after = repo.commit("feat(popup): add preview");
    expect(
      repo.event("push", {
        before: "0".repeat(40),
        after,
        ref: "refs/heads/feat/preview",
      }).status,
    ).toBe(0);
    const bad = repo.commit("bad new commit");
    expect(
      repo.event("push", {
        before: "0".repeat(40),
        after: bad,
        ref: "refs/heads/feat/preview",
      }).status,
    ).toBe(1);
  });
  it("checks all commits for a new repository without origin/main", () => {
    const repo = repository();
    repo.commit("invalid root");
    const after = repo.commit("feat(extension): initialize");
    expect(
      repo.event("push", {
        before: "0".repeat(40),
        after,
        ref: "refs/heads/main",
      }).status,
    ).toBe(1);
  });
  it("rejects a missing range instead of silently checking nothing", () => {
    const repo = repository();
    expect(repo.run("--range", "missing..HEAD").status).toBe(1);
    expect(repo.run("--range", "--all").status).toBe(1);
  });
});
