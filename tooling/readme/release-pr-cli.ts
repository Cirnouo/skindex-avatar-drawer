import { appendFileSync, lstatSync, readFileSync } from "node:fs";
import { github } from "../actions-artifacts.ts";
import { repository } from "../release-source.ts";
import { formatPrReport, releasePr } from "./release-pr.ts";

const token = process.env.GH_TOKEN;
if (
  !token ||
  process.env.GITHUB_ACTIONS !== "true" ||
  process.env.GITHUB_WORKFLOW_REF !==
    `${repository}/.github/workflows/readme-release-pr.yml@refs/heads/main`
)
  throw Error("Expected the release README workflow");

const result = await releasePr(process.env, {
  get: async (path) => JSON.parse(github(path).toString("utf8")),
  download: async (id) => github(`actions/artifacts/${id}/zip`),
  read: (path) => {
    if (!lstatSync(path).isFile())
      throw Error("Expected a tracked regular file");
    return readFileSync(path);
  },
  post: async (path, body) => {
    if (process.env.README_OPERATION === "preview")
      throw Error("Writes disabled");
    const endpoint = path === "graphql" ? path : `repos/${repository}/${path}`;
    const response = await fetch(`https://api.github.com/${endpoint}`, {
      method: "POST",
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
const report = formatPrReport(result);
console.log(report);
if (process.env.GITHUB_STEP_SUMMARY)
  appendFileSync(process.env.GITHUB_STEP_SUMMARY, `${report}\n`);
