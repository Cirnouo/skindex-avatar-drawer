import { appendFileSync, readFileSync } from "node:fs";
import { dispatchPublication } from "./edge-dispatch.ts";

try {
  const path = process.env.GITHUB_EVENT_PATH,
    summary = process.env.GITHUB_STEP_SUMMARY;
  if (!path || !summary) throw Error("Missing Actions context");
  const link = await dispatchPublication(
    process.env,
    JSON.parse(readFileSync(path, "utf8")),
  );
  appendFileSync(summary, "[Track the Edge upload and review](" + link + ")\n");
} catch {
  console.error(
    "Edge dispatch could not be confirmed. Check existing runs and Partner Center before manual recovery.",
  );
  process.exitCode = 1;
}
