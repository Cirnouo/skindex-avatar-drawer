import { execFileSync, spawnSync } from "node:child_process";
import { createHash } from "node:crypto";
import {
  existsSync,
  lstatSync,
  mkdirSync,
  mkdtempSync,
  readFileSync,
  readlinkSync,
  writeFileSync,
} from "node:fs";
import { join } from "node:path";
import {
  assessUnits,
  changes,
  clean,
  parseOptions,
  select,
} from "./feedback.ts";
import { refuseLink } from "./package.ts";

const [mode, ...raw] = process.argv.slice(2);
if (mode === "clean" && !raw.length) {
  clean(process.cwd());
  process.exit(0);
}
const options = parseOptions(raw);
const focus = options.unit ?? options.browser;
if (
  !["check", "full", "focus"].includes(mode ?? "") ||
  (mode === "focus") !== Boolean(focus) ||
  (options.base && mode !== "check")
)
  throw new Error("Use check [--base REF], full or focus with one selector");
if (focus && (!focus[0] || !existsSync(focus[0])))
  throw new Error("Unknown test file");
const inputs =
  mode === "check" ? changes(process.cwd(), options.base) : undefined;
const scope = inputs
  ? select(inputs)
  : {
      units: options.unit ?? [],
      browser: options.browser ?? [],
      reasons: [
        focus ? "Explicit file selection" : "Complete local verification",
      ],
    };
const git = (...args: string[]) =>
  execFileSync("git", args, { encoding: "utf8" });
const head = git("rev-parse", "HEAD").trim();
const dirty = git("status", "--porcelain=v1", "-z", "--untracked-files=all");
const digest = createHash("sha256").update(head).update(dirty);
for (const path of git(
  "ls-files",
  "--modified",
  "--others",
  "--exclude-standard",
  "-z",
)
  .split("\0")
  .filter(Boolean)) {
  const stat = lstatSync(path, { throwIfNoEntry: false });
  const value = stat?.isFile()
    ? ["file", createHash("sha256").update(readFileSync(path)).digest("hex")]
    : stat?.isSymbolicLink()
      ? ["link", readlinkSync(path)]
      : ["absent"];
  digest.update(JSON.stringify([path, ...value]));
}
digest.update(git("ls-files", "--stage", "-z"));
refuseLink(".reports");
mkdirSync(".reports", { recursive: true });
const folder = mkdtempSync(`.reports/${head.slice(0, 12)}-`);
const json = join(folder, "vitest.json");
const steps: { args: string[]; status: string; exit?: number }[] = [];
const plan = (...args: string[]) => steps.push({ args, status: "not-run" });
if (!focus) {
  plan("check:repo");
  plan("format:check");
  plan("lint");
  plan("typecheck");
}
if (!options.browser)
  plan(
    mode === "full" ? "test:coverage" : "test",
    ...scope.units,
    "--allowOnly=false",
    "--reporter=default",
    "--reporter=json",
    `--outputFile.json=${json}`,
  );
if (!options.unit) {
  plan("build:e2e");
  plan(
    "test:e2e",
    ...scope.browser,
    "--output",
    join(folder, "browser"),
    "--last-failed-file",
    join(folder, "last-run.json"),
  );
}
if (mode === "full") plan("package:build");
const report = {
  head,
  dirty: Boolean(dirty),
  fingerprint: digest.digest("hex"),
  mode,
  raw,
  inputs,
  scope,
  steps,
};
const persist = () =>
  writeFileSync(join(folder, "run.json"), JSON.stringify(report, null, 2));
persist();
console.log(`Evidence: ${folder}`, scope.reasons);
const pnpm = process.env.npm_execpath;
if (!pnpm) throw new Error("Invoke through pnpm");
for (const step of steps) {
  step.status = "running";
  persist();
  console.log("pnpm", step.args);
  const js = /\.[cm]?js$/.test(pnpm);
  const processResult = spawnSync(
    js ? process.execPath : pnpm,
    js ? [pnpm, ...step.args] : step.args,
    {
      stdio: "inherit",
      env: { ...process.env, PLAYWRIGHT_HTML_OUTPUT_DIR: join(folder, "html") },
    },
  );
  let code = processResult.status ?? 1;
  if (processResult.error) console.error(processResult.error.message);
  if (
    code === 0 &&
    step.args[0]?.startsWith("test") &&
    step.args[0] !== "test:e2e"
  ) {
    if (
      !existsSync(json) ||
      !assessUnits(
        JSON.parse(readFileSync(json, "utf8")),
        code,
        inputs ? scope.units : [],
      )
    ) {
      console.error("No passing unit cases or incomplete Vitest results");
      code = 1;
    }
  }
  step.exit = code;
  step.status = code === 0 ? "passed" : "failed";
  persist();
  if (code !== 0) {
    process.exitCode = code;
    break;
  }
}
