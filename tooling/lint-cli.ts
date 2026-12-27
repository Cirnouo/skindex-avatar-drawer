import { spawnSync } from "node:child_process";
import { assessLint } from "./lint.ts";

if (process.argv.length > 2) {
  console.error("The repository lint task does not accept arguments.");
  process.exit(1);
}

const scan = spawnSync(
  "mise",
  [
    "exec",
    "--",
    "pnpm",
    "exec",
    "biome",
    "check",
    ".",
    "--max-diagnostics=none",
    "--reporter=json",
  ],
  {
    encoding: "utf8",
    stdio: ["ignore", "pipe", "inherit"],
    maxBuffer: 64 * 1024 * 1024,
  },
);
if (scan.error) throw scan.error;
const result = assessLint(scan.status, scan.stdout);
if (result.code) console.error(result.text);
else console.log(result.text);
process.exitCode = result.code;
