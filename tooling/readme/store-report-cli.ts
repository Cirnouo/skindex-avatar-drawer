import { appendFileSync } from "node:fs";
import { readBaseline } from "./store-manifest.ts";
import { finishReport } from "./store-report.ts";

const summary = process.env.GITHUB_STEP_SUMMARY;
if (!summary) throw new Error("Missing artwork job summary");
appendFileSync(
  summary,
  finishReport(process.cwd(), readBaseline(), process.env),
);
