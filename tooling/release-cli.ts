import { execFileSync } from "node:child_process";
import { APP_VERSION } from "../src/shared/constants.ts";
import { verifyPackage } from "./package.ts";
import { checkCandidate } from "./release.ts";
import { browserTarget } from "./targets.ts";

const args = process.argv.slice(2);
if (args[0] === "--") args.shift();
const [expectedCommit, expectedDigest, baseline, target] = args;
if (args.length !== 4 || !expectedCommit || !expectedDigest || !baseline)
  throw new Error(
    "Use release:check COMMIT ZIP_SHA256 PREVIOUS_VERSION|first BROWSER",
  );
const browser = browserTarget(target);
const git = (...args: string[]) =>
  execFileSync("git", args, { encoding: "utf8" }).trim();
const { sha256, zip } = await verifyPackage(
  process.env.RELEASE_PACKAGE_ROOT ?? ".output",
  browser,
);
checkCandidate({
  head: git("rev-parse", "HEAD"),
  expectedCommit,
  dirty: git("status", "--porcelain", "--untracked-files=all") !== "",
  sha256,
  expectedDigest,
  baseline,
  version: APP_VERSION,
});
console.log(
  `Offline candidate check passed: ${zip} at ${expectedCommit}, baseline ${baseline}. Publication requires explicit approval.`,
);
