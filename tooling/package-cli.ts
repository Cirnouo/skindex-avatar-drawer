import { appendFileSync } from "node:fs";
import { resolve } from "node:path";
import { zip } from "wxt";
import { buildPackage, verifyPackage } from "./package.ts";

const args = process.argv.slice(2);
if (args.length && (args.length !== 1 || args[0] !== "--build"))
  throw new Error("Expected --build or no arguments");
const root = resolve(".output");
const fresh = args.length === 1;
const result = fresh
  ? await buildPackage(root, (outDir) => zip({ outDir }))
  : await verifyPackage(root);
console.log(
  `${fresh ? "Built and verified" : "Inspected existing"} ${result.zip} SHA-256 ${result.sha256}`,
);
if (fresh && process.env.GITHUB_OUTPUT)
  appendFileSync(
    process.env.GITHUB_OUTPUT,
    `zip=.output/${result.zip}\nsha256=${result.sha256}\n`,
  );
