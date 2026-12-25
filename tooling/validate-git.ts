import { execFileSync } from "node:child_process";
import { readFileSync } from "node:fs";
import { validateBranch, validateCommit } from "./governance.ts";

const git = (...args: string[]): string =>
  execFileSync("git", args, {
    encoding: "utf8",
    stdio: ["ignore", "pipe", "pipe"],
  }).trim();
const errors: string[] = [];
function checkMessage(message: string, label: string) {
  errors.push(...validateCommit(message).map((error) => `${label}: ${error}`));
}
function checkBranch(branch: string) {
  errors.push(...validateBranch(branch).map((error) => `${branch}: ${error}`));
}
function checkRange(range: string) {
  if (!range || range.startsWith("-"))
    throw new Error("A Git revision or base..head range is required");
  const commits = git("rev-list", "--no-merges", range, "--")
    .split("\n")
    .filter(Boolean);
  for (const sha of commits)
    checkMessage(git("show", "-s", "--format=%B", sha), sha);
  console.log(`Validated ${commits.length} non-merge commit(s) in ${range}`);
}
interface GitHubEvent {
  deleted?: boolean;
  before?: string;
  after?: string;
  ref?: string;
  pull_request?: {
    title: string;
    base: { sha: string };
    head: { sha: string; ref: string };
  };
}
function checkCI() {
  const eventPath = process.env.GITHUB_EVENT_PATH;
  if (!eventPath) throw new Error("GITHUB_EVENT_PATH is required for --ci");
  const event = JSON.parse(readFileSync(eventPath, "utf8")) as GitHubEvent;
  if (process.env.GITHUB_EVENT_NAME === "pull_request") {
    const pr = event.pull_request;
    if (!pr?.base.sha || !pr.head.sha || !pr.head.ref || !pr.title)
      throw new Error("Incomplete pull request event");
    checkMessage(pr.title, "PR title");
    checkBranch(pr.head.ref);
    checkRange(`${pr.base.sha}..${pr.head.sha}`);
  } else if (process.env.GITHUB_EVENT_NAME === "push") {
    if (event.deleted) return;
    if (!event.after || !event.before || !event.ref)
      throw new Error("Incomplete push event");
    if (event.ref.startsWith("refs/heads/")) checkBranch(event.ref.slice(11));
    if (!/^0+$/.test(event.before))
      checkRange(`${event.before}..${event.after}`);
    else {
      let base: string | undefined;
      try {
        if (event.ref !== "refs/heads/main")
          base = git("merge-base", "origin/main", event.after);
      } catch {
        /* The first push has no remote main reference. */
      }
      checkRange(base ? `${base}..${event.after}` : event.after);
    }
  } else if (process.env.GITHUB_EVENT_NAME === "workflow_dispatch") {
    checkBranch(process.env.GITHUB_REF_NAME ?? git("branch", "--show-current"));
    checkRange("HEAD");
  } else throw new Error("Unsupported GitHub event");
}

try {
  const args = process.argv.slice(2).filter((argument) => argument !== "--");
  if (args.length === 0)
    throw new Error("Use --message, --title, --branch, --range, or --ci");
  for (let index = 0; index < args.length; index++) {
    const flag = args[index];
    if (flag === "--ci") {
      checkCI();
      continue;
    }
    const value = args[++index];
    if (!value) throw new Error(`Missing value for ${flag}`);
    if (flag === "--message" || flag === "--title")
      checkMessage(value, flag.slice(2));
    else if (flag === "--branch") checkBranch(value);
    else if (flag === "--range") checkRange(value);
    else throw new Error(`Unknown argument: ${flag}`);
  }
} catch (error) {
  errors.push(error instanceof Error ? error.message : "Git validation failed");
}
if (errors.length) {
  console.error(errors.join("\n"));
  process.exitCode = 1;
} else console.log("Git policy validation passed");
