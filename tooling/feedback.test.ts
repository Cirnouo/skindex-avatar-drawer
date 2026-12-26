import { execFileSync, spawnSync } from "node:child_process";
import {
  existsSync,
  mkdirSync,
  mkdtempSync,
  readdirSync,
  readFileSync,
  renameSync,
  rmSync,
  symlinkSync,
  writeFileSync,
} from "node:fs";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import {
  assessUnits,
  changes,
  clean,
  parseOptions,
  select,
} from "./feedback.ts";

let root: string;
const git = (...args: string[]) =>
  execFileSync("git", args, {
    cwd: root,
    encoding: "utf8",
    stdio: "pipe",
  }).trim();
function put(name: string, text = "test") {
  const path = join(root, name);
  mkdirSync(join(path, ".."), { recursive: true });
  writeFileSync(path, text);
}
beforeEach(() => {
  root = mkdtempSync(join(tmpdir(), "feedback fixture "));
});
function initRepository() {
  git("init", "-b", "main");
  git("config", "user.name", "fixture");
  git("config", "user.email", "test@example.invalid");
  git("config", "commit.gpgsign", "false");
}
afterEach(() => rmSync(root, { recursive: true, force: true }));

it("runs mise without npm metadata, stops on failure and records pending checks", () => {
  initRepository();
  put("mise.toml", '[tasks."check:repo"]\nrun = "node fail.cjs"\n');
  put("fail.cjs", "console.log('fixture audit failed'); process.exit(1)");
  git("add", ".");
  git("commit", "-m", "fixture");
  const env: NodeJS.ProcessEnv = {
    ...process.env,
    MISE_TRUSTED_CONFIG_PATHS: root,
  };
  delete env.npm_execpath;
  const result = spawnSync(
    process.execPath,
    [resolve("tooling/feedback-cli.ts"), "full"],
    { cwd: root, encoding: "utf8", env },
  );
  expect(result.status).toBe(1);
  expect(result.stdout + result.stderr).toContain("fixture audit failed");
  const reports = join(root, ".reports");
  const [folder] = readdirSync(reports);
  const { steps } = JSON.parse(
    readFileSync(join(reports, folder ?? "", "run.json"), "utf8"),
  );
  expect(steps[0]).toEqual({ args: ["check:repo"], status: "failed", exit: 1 });
  expect(steps.length).toBeGreaterThan(1);
  expect(steps.at(-1)?.args).toEqual(["package:build:all"]);
  for (const step of steps.slice(1)) expect(step.status).toBe("not-run");
}, 30_000);

describe("working copy selection", {
  timeout: process.platform === "win32" ? 45_000 : undefined,
}, () => {
  it("includes committed, staged, unstaged, deleted, both rename ends and untracked inputs", () => {
    initRepository();
    put("package.json", "{}");
    put("wxt.config.ts");
    put("pnpm-lock.yaml");
    put("src/i18n/edited.ts");
    put("src/preferences/old.ts");
    put("src/popup/removed.ts");
    git("add", ".");
    git("commit", "-m", "base");
    put("src/i18n/committed.ts");
    git("add", ".");
    git("commit", "-m", "changes");
    renameSync(
      join(root, "src/preferences/old.ts"),
      join(root, "src/popup/new.ts"),
    );
    put("src/i18n/staged.ts");
    git("add", ".");
    put("src/i18n/edited.ts", "changed");
    rmSync(join(root, "src/popup/removed.ts"));
    put("src/popup/path with spaces.ts");
    const actual = changes(root, "HEAD~1");
    expect(actual.base).toBe(git("rev-parse", "HEAD~1"));
    expect(actual.paths.sort()).toEqual([
      "src/i18n/committed.ts",
      "src/i18n/edited.ts",
      "src/i18n/staged.ts",
      "src/popup/new.ts",
      "src/popup/path with spaces.ts",
      "src/popup/removed.ts",
      "src/preferences/old.ts",
    ]);
    const selection = select(actual);
    expect(selection.units.sort()).toEqual([
      "src/i18n/",
      "src/popup/",
      "src/preferences/",
    ]);
    expect(selection.browser).toEqual(["extension.spec.ts", "preview.spec.ts"]);
    expect(selection.reasons.join(" ")).toContain("src/preferences/old.ts");
  });
  it("rejects an empty initialization as a product baseline and detects missing refs", () => {
    initRepository();
    git("commit", "--allow-empty", "-m", "empty");
    put("package.json", "{}");
    git("add", ".");
    git("commit", "-m", "real");
    for (const ref of ["HEAD~1", "origin/main"])
      expect(select(changes(root, ref)).all).toBe(true);
  });
  it.each([
    "src/shared/constants.ts",
    "src/entrypoints/popup/main.ts",
    "mise.toml",
    "tooling/audit.ts",
    "pnpm-lock.yaml",
    "e2e/fixtures/sample.ts",
    "unknown",
  ])("widens %s to both complete suites", (path) => {
    expect(select({ base: "abc", paths: [path] })).toMatchObject({
      all: true,
      units: [],
      browser: [],
    });
  });
  it("includes locale resolution downstream of preferences", () => {
    const scope = select({ base: "abc", paths: ["src/preferences/store.ts"] });
    expect(scope.units).toContain("src/i18n/");
  });
  it("includes the editor consuming skin conversion values", () => {
    const scope = select({
      base: "abc",
      paths: ["src/skin-conversion/values.ts"],
    });
    expect(scope.units).toContain("src/skindex-editor/");
    expect(scope.browser).toContain("editor-raster.spec.ts");
    expect(
      select({ base: "abc", paths: ["src/skindex-editor/transaction.ts"] })
        .browser,
    ).toContain("editor-raster.spec.ts");
  });
  it("does not silently pass a clean diff or a deleted suite", () => {
    expect(select({ base: "abc", paths: [] }).all).toBe(true);
    expect(
      select({
        base: "abc",
        paths: ["src/skin-conversion/decode.ts"],
      }).browser.sort(),
    ).toEqual([
      "editor-raster.spec.ts",
      "extension.spec.ts",
      "preview.spec.ts",
      "skin-conversion.spec.ts",
    ]);
  });
  it.each([
    ["--base"],
    ["--base", "--bad"],
    ["--foo"],
    ["--base", "a", "--base", "b"],
  ])("rejects malformed options %j", (...args) =>
    expect(() => parseOptions(args)).toThrow(),
  );
  it("preserves space-containing case filters as a single argument", () => {
    expect(
      parseOptions([
        "--",
        "--unit",
        "src/popup/app.test.ts",
        "-t",
        "recover settings",
      ]),
    ).toMatchObject({
      unit: ["src/popup/app.test.ts", "-t", "recover settings"],
    });
  });
});

describe("focused selection", () => {
  it.each([
    ["--unit"],
    ["--unit", "bad", "-t", ""],
    ["--unit", "src/app.test.ts", "--passWithNoTests"],
    ["--unit", "src/a.test.ts", "src/b.test.ts"],
  ])("rejects unsafe or ambiguous selectors %j", (...args) =>
    expect(() => parseOptions(args)).toThrow(),
  );
});
describe("test outcomes", () => {
  it("requires an executed case in every selected domain", () => {
    const result = {
      numPassedTests: 1,
      success: true,
      testResults: [
        {
          name: join(process.cwd(), "src/popup/app.test.ts"),
          assertionResults: [{ status: "passed" }],
        },
        {
          name: join(process.cwd(), "src/preferences/theme.test.ts"),
          assertionResults: [{ status: "skipped" }],
        },
      ],
    };
    expect(assessUnits(result, 0, ["src/popup/"])).toBe(true);
    expect(assessUnits(result, 0, ["src/popup/", "src/preferences/"])).toBe(
      false,
    );
    expect(assessUnits(result, 0, ["src/popup/", "src/i18n/"])).toBe(false);
  });
  it("does not turn empty results or a failed process green", () => {
    expect(assessUnits({ numPassedTests: 0, success: true }, 0)).toBe(false);
    expect(assessUnits({ numPassedTests: 1, success: true }, 1)).toBe(false);
    expect(assessUnits({ numPassedTests: 1, success: true }, 0)).toBe(true);
  });
});
describe("worktree cleanup", () => {
  it("only removes intermediates and keeps reports and production", () => {
    for (const file of [
      ".wxt/types.d.ts",
      ".output/e2e/test.js",
      ".output/chrome-mv3-dev/dev.js",
      ".output/edge-mv3-dev/dev.js",
      ".output/firefox-mv3-dev/dev.js",
      ".output/chrome-mv3/manifest.json",
      ".output/package.zip",
      "coverage/index.html",
      "playwright-report/index.html",
      "test-results/report.json",
    ])
      put(file);
    clean(root);
    for (const path of [
      ".wxt",
      ".output/e2e",
      ".output/chrome-mv3-dev",
      ".output/edge-mv3-dev",
      ".output/firefox-mv3-dev",
    ])
      expect(existsSync(join(root, path))).toBe(false);
    for (const path of [
      ".output/chrome-mv3/manifest.json",
      ".output/package.zip",
      "coverage/index.html",
      "playwright-report/index.html",
      "test-results/report.json",
    ])
      expect(readFileSync(join(root, path), "utf8")).toBe("test");
  });
  it("rejects a redirected ancestor before deleting anything", () => {
    put("sibling/e2e/keep");
    put(".wxt/keep");
    symlinkSync(join(root, "sibling"), join(root, ".output"), "junction");
    expect(() => clean(root)).toThrow(/link/i);
    expect(existsSync(join(root, "sibling/e2e/keep"))).toBe(true);
    expect(existsSync(join(root, ".wxt/keep"))).toBe(true);
  });
});
