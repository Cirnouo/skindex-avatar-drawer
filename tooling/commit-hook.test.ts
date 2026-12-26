import { execFileSync, spawnSync } from "node:child_process";
import {
  chmodSync,
  copyFileSync,
  mkdirSync,
  mkdtempSync,
  readFileSync,
  rmSync,
  symlinkSync,
  writeFileSync,
} from "node:fs";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
import { pathToFileURL } from "node:url";
import { afterEach, describe, expect, it } from "vitest";

const project = resolve(".");
// Windows starts Git, a shell and commitlint in space-containing fixture paths.
const hookTimeout = process.platform === "win32" ? 60_000 : 20_000;
const temporaryRoots: string[] = [];
afterEach(() => {
  for (const root of temporaryRoots.splice(0))
    rmSync(root, { recursive: true, force: true });
});

function hookRepository(linkedWorktree: boolean) {
  const root = mkdtempSync(join(tmpdir(), "avatar hook fixture "));
  temporaryRoots.push(root);
  const repository = join(root, "repository with spaces");
  mkdirSync(repository);
  const git = (cwd: string, ...args: string[]) =>
    execFileSync("git", args, {
      cwd,
      encoding: "utf8",
      stdio: ["ignore", "pipe", "pipe"],
    }).trim();
  git(repository, "init", "-b", "main");
  git(repository, "config", "user.name", "Hook Fixture");
  git(repository, "config", "user.email", "hook@example.invalid");
  git(repository, "config", "commit.gpgsign", "false");
  git(repository, "config", "core.hooksPath", ".disabled-hooks");
  git(
    repository,
    "commit",
    "--allow-empty",
    "-m",
    "chore(governance): initialize",
  );
  git(repository, "checkout", "-b", "side");
  git(
    repository,
    "commit",
    "--allow-empty",
    "-m",
    "chore(governance): add side change",
  );
  git(repository, "checkout", "main");
  git(
    repository,
    "commit",
    "--allow-empty",
    "-m",
    "chore(governance): add main change",
  );
  const cwd = linkedWorktree
    ? join(root, "linked worktree with spaces")
    : repository;
  if (linkedWorktree)
    git(repository, "worktree", "add", "-b", "merge-fixture", cwd, "main");
  const hooks = join(root, "hook scripts");
  mkdirSync(hooks);
  for (const name of ["pre-commit", "commit-msg"]) {
    const hook = join(hooks, name);
    // Husky invokes the same body through sh.
    writeFileSync(
      hook,
      `#!/bin/sh\n${readFileSync(join(project, ".husky", name), "utf8")}`,
    );
    chmodSync(hook, 0o755);
  }
  git(cwd, "config", "core.hooksPath", hooks);
  // Use the real task definitions, pins, staged-file rules and tools.
  for (const name of ["mise.toml", "package.json", "biome.json"])
    copyFileSync(join(project, name), join(cwd, name));
  writeFileSync(
    join(cwd, "commitlint.config.mjs"),
    `export { default } from ${JSON.stringify(pathToFileURL(join(project, "commitlint.config.ts")).href)};\n`,
  );
  symlinkSync(
    join(project, "node_modules"),
    join(cwd, "node_modules"),
    process.platform === "win32" ? "junction" : "dir",
  );
  const runHook = (...args: string[]) =>
    spawnSync("git", ["hook", "run", ...args], {
      cwd,
      encoding: "utf8",
      env: { ...process.env, MISE_TRUSTED_CONFIG_PATHS: cwd },
    });
  return {
    cwd,
    git: (...args: string[]) => git(cwd, ...args),
    staged: () => runHook("pre-commit"),
    merge: () => git(cwd, "merge", "--no-ff", "--no-commit", "side"),
    run: (message: string) => {
      const messageFile = join(root, "commit message.txt");
      writeFileSync(messageFile, message);
      return runHook("commit-msg", "--", messageFile);
    },
  };
}

it("dispatches both commit hooks through mise", () => {
  expect(readFileSync(".husky/pre-commit", "utf8").trim()).toBe(
    "mise run hook:staged",
  );
  expect(readFileSync(".husky/commit-msg", "utf8").trim()).toMatch(
    /mise run hook:message "\$1"$/,
  );
});

it(
  "formats the staged version while preserving a separate unstaged hunk",
  () => {
    const repo = hookRepository(true);
    const file = "partial file.json";
    const path = join(repo.cwd, file);
    const baseline = JSON.stringify(
      {
        start: 0,
        ...Object.fromEntries(
          Array.from({ length: 12 }, (_, i) => [`v${i}`, i]),
        ),
        end: 0,
      },
      null,
      2,
    );
    writeFileSync(path, baseline.replace('"start": 0', '"start":1') + "\n");
    repo.git("add", "--", file);
    writeFileSync(
      path,
      readFileSync(path, "utf8").replace('"end": 0', '"end": 2'),
    );
    const result = repo.staged();
    expect(result.status, result.stdout + result.stderr).toBe(0);
    const staged = repo.git("show", `:${file}`);
    expect(staged).toContain('"start": 1');
    expect(JSON.parse(staged).end).toBe(0);
    expect(JSON.parse(readFileSync(path, "utf8")).end).toBe(2);
  },
  hookTimeout,
);

describe("strict commitlint and Git-context hook exemption", () => {
  it("rejects disguised merge text in commitlint itself", () => {
    const result = spawnSync(
      process.execPath,
      [
        join(project, "node_modules/@commitlint/cli/cli.js"),
        "--config",
        join(project, "commitlint.config.ts"),
      ],
      {
        cwd: project,
        encoding: "utf8",
        input: "Merge branch 'pretend' into main\n",
      },
    );
    expect(result.status, result.stdout + result.stderr).toBe(1);
  });
  it.each([false, true])(
    "rejects a disguised ordinary message (linked worktree: %s)",
    (linked) => {
      const repo = hookRepository(linked);
      const result = repo.run("Merge branch 'pretend' into main");
      expect(result.status, result.stdout + result.stderr).toBe(1);
      const valid = repo.run("fix(tooling): validate the message");
      expect(valid.status, valid.stdout + valid.stderr).toBe(0);
    },
    hookTimeout,
  );
  it.each([false, true])(
    "exempts a real in-progress merge (linked worktree: %s)",
    (linked) => {
      const repo = hookRepository(linked);
      repo.merge();
      const result = repo.run(
        "A genuine merge may retain its generated or edited message",
      );
      expect(result.status, result.stdout + result.stderr).toBe(0);
    },
    hookTimeout,
  );
});
