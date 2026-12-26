import { resolve } from "node:path";
import { zip } from "wxt";
import { buildPackage, verifyPackage, writeOutputs } from "./package.ts";
import { browserTarget } from "./targets.ts";

const args = process.argv.slice(2);
const fresh = args[0] === "--build";
if (fresh) args.shift();
if (args.length !== 1) throw new Error("Expected [--build] <browser>");
const browser = browserTarget(args[0]);
const root = resolve(".output");
const result = fresh
  ? await buildPackage(root, (outDir) => zip({ outDir, browser }), browser)
  : await verifyPackage(root, browser);
console.log(`${browser} production files\n${result.files.join("\n")}`);
console.log(
  `${fresh ? "Built and verified" : "Inspected existing"} ${result.zip} SHA-256 ${result.sha256}`,
);
if (fresh) writeOutputs(result, process.env);
