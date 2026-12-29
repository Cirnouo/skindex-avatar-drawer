import {
  appendFileSync,
  lstatSync,
  readFileSync,
  writeFileSync,
} from "node:fs";
import { github } from "./actions-artifacts.ts";
import { formatPrReport, releasePr } from "./release-prepare.ts";
import { repository } from "./release-source.ts";

const token = process.env.GH_TOKEN;
if (!token) throw Error("Missing Actions token");

const result = await releasePr(process.env, {
  get: async (path) => JSON.parse(github(path).toString("utf8")),
  download: async (id) => github(`actions/artifacts/${id}/zip`),
  read: (path) => {
    if (!lstatSync(path).isFile())
      throw Error("Expected a tracked regular file");
    return readFileSync(path);
  },
  post: async (path, body) => {
    if (
      process.env.GITHUB_JOB !== "publish" ||
      process.env.RELEASE_OPERATION !== "open-pr"
    )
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
if (result.staged) {
  const output = process.env.GITHUB_OUTPUT;
  if (!output) throw Error("Missing Actions output file");
  for (const [path, bytes] of result.staged) writeFileSync(path, bytes);
  appendFileSync(
    output,
    `artifact=${result.artifact}\nready=${result.staged.has("CHANGELOG.md")}\n`,
  );
}
const report = formatPrReport(result);
console.log(report);
if (process.env.GITHUB_STEP_SUMMARY)
  appendFileSync(process.env.GITHUB_STEP_SUMMARY, `${report}\n`);
