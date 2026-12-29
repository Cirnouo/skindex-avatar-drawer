import { appendFileSync, existsSync, readFileSync } from "node:fs";
import { github } from "../actions-artifacts.ts";
import { checkReadmes, publishReport } from "./follow-up.ts";

const args = process.argv.slice(2);
const summary = process.env.GITHUB_STEP_SUMMARY;
const annotate = args.length === 1 && args[0] === "--report" && summary;
if (args.length && !annotate)
  throw Error(
    "Run mise run tools:readme:check without arguments outside Actions",
  );

try {
  const report = await checkReadmes(
    async (path) => JSON.parse(github(path).toString("utf8")),
    async (id) => github(`actions/artifacts/${id}/zip`),
    (path) => (existsSync(path) ? readFileSync(path) : undefined),
  );
  const result = publishReport(
    report,
    annotate ? (body) => appendFileSync(annotate, `${body}\n`) : undefined,
  );
  console.log(result.output);
  process.exitCode = result.exit;
} catch {
  console.error(
    "Unable to check the latest immutable release. Check GitHub access and release assets.",
  );
  process.exitCode = 2;
}
