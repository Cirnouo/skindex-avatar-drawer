import { appendFileSync } from "node:fs";
import { updateEdge } from "./edge-update.ts";

const phase = process.argv[2];
if (
  (phase !== "upload" &&
    phase !== "submit" &&
    phase !== "confirm" &&
    phase !== "source") ||
  process.argv.length !== 3
)
  throw new Error("Expected upload, source, confirm or submit");
let diagnostic = "stage=summary code=storage";
try {
  await updateEdge(phase, process.env, fetch, undefined, (value) => {
    diagnostic = value;
  });
  const result =
    phase === "source"
      ? "Verified the failed upload run and its acceptance archive."
      : phase === "upload"
        ? "Upload accepted. Archive the operation before checking its status."
        : phase === "confirm"
          ? "Package uploaded. Review the version, screenshots and pending changes in Partner Center before approving edge-submit."
          : "Submitted for certification. Check Partner Center for the review decision.";
  console.log(result);
  if (phase !== "source" && process.env.GITHUB_STEP_SUMMARY)
    appendFileSync(
      process.env.GITHUB_STEP_SUMMARY,
      `### Microsoft Edge · ${process.env.EDGE_TAG}\n\nChromium SHA-256 \`${process.env.EDGE_SHA256}\`\n\n${result}\n`,
    );
} catch {
  // Never log a signed URL, credentials or a service response.
  console.error(
    `Edge ${phase} could not be confirmed. ${diagnostic}. Do not repeat the request. Inspect the run, operation status and current Partner Center draft.`,
  );
  process.exitCode = 1;
}
