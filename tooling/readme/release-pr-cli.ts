import { appendFileSync, lstatSync, readFileSync } from "node:fs";
import { setTimeout as pause } from "node:timers/promises";
import { github } from "../actions-artifacts.ts";
import { repository } from "../release-source.ts";
import { releasePr } from "./release-pr.ts";

const token = process.env.APP_TOKEN;
// Child processes for all reads must receive only the read-only workflow token.
delete process.env.APP_TOKEN;
if (
  (!token && process.env.README_OPERATION !== "preview") ||
  !process.env.GH_TOKEN ||
  process.env.GITHUB_ACTIONS !== "true" ||
  process.env.GITHUB_WORKFLOW_REF !==
    `${repository}/.github/workflows/readme-release-pr.yml@refs/heads/main`
)
  throw Error("Expected the release README workflow");

const merged = await releasePr(process.env, {
  get: async (path) => JSON.parse(github(path).toString("utf8")),
  download: async (id) => github(`actions/artifacts/${id}/zip`),
  read: (path) => {
    if (!lstatSync(path).isFile())
      throw Error("Expected a tracked regular file");
    return readFileSync(path);
  },
  wait: () => pause(20000),
  write: async (method, path, body) => {
    if (!token || process.env.README_OPERATION === "preview")
      throw Error("Writes disabled");
    const endpoint = path === "graphql" ? path : `repos/${repository}/${path}`;
    const response = await fetch(`https://api.github.com/${endpoint}`, {
      method,
      redirect: "error",
      signal: AbortSignal.timeout(45000),
      headers: {
        Authorization: `Bearer ${token}`,
        Accept: "application/vnd.github+json",
        "Content-Type": "application/json",
        "X-GitHub-Api-Version": "2022-11-28",
      },
      body: JSON.stringify(body),
    });
    if (!response.ok)
      throw Error(
        `GitHub write failed (${response.status}). Inspect the branch and PR before recovery.`,
      );
    return response.json();
  },
});
const report =
  typeof merged === "object"
    ? [
        `## Preview of ${merged.title}`,
        "",
        `${merged.count} changed files. No branch, commit or pull request created.`,
        "",
        ...merged.overlaps.map((n) => `Overlapping changes in PR #${n}.`),
        "",
        ...merged.files.map((name) => `- ${name}`),
      ].join("\n")
    : merged
      ? `Merged README changes at ${merged}`
      : "All release files already match.";
console.log(report);
if (process.env.GITHUB_STEP_SUMMARY)
  appendFileSync(process.env.GITHUB_STEP_SUMMARY, `${report}\n`);
