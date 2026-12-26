import { execFileSync } from "node:child_process";
import { preview } from "./release-preview.ts";
import { repository } from "./release-source.ts";
import { adminCheck, workflow } from "./release-workflow.ts";

const [stage, ...args] = process.argv.slice(2);
if (args[0] === "--") args.shift();
if (stage === "preview") {
  const [version, baseline] = args;
  if (args.length !== 2 || !version || !baseline)
    throw new Error("Use release:preview VERSION PREVIOUS_VERSION|first");
  console.log("Offline preview:", await preview(version, baseline));
} else if (!stage || args.length)
  throw new Error("Unexpected release arguments");
else if (stage === "admin") {
  const sha = await adminCheck(async (path) =>
    JSON.parse(
      execFileSync(
        "gh",
        ["api", "--hostname", "github.com", `repos/${repository}/${path}`],
        { encoding: "utf8" },
      ),
    ),
  );
  console.log("Immutable releases enabled. Reviewed main SHA:", sha);
} else await workflow(stage, process.env);
