import { readFileSync } from "node:fs";
import { APP_VERSION } from "../../src/shared/constants.ts";
import { stageDownloads } from "./downloads.ts";

const metadata = process.argv[2];
if (!metadata || process.argv.length !== 3)
  throw new Error("Expected a release metadata file");
stageDownloads(
  process.cwd(),
  ".reports/downloads",
  `v${APP_VERSION}`,
  JSON.parse(readFileSync(metadata, "utf8")),
);
console.log(
  `Prepared the v${APP_VERSION} README downloads and verified .reports/downloads/README.patch`,
);
