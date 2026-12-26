import { execFileSync } from "node:child_process";
import { mkdirSync, mkdtempSync, readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { APP_VERSION, BROWSER_TARGETS } from "../src/shared/constants.ts";
import { verifyPackage } from "./package.ts";
import { releaseNotes } from "./release.ts";
import { packageAssets } from "./release-bundle.ts";
import { previewRequest } from "./release-draft.ts";

export async function preview(version: string, baseline: string) {
  const notes = releaseNotes(
    version,
    APP_VERSION,
    baseline,
    readFileSync("CHANGELOG.md", "utf8"),
  );
  const git = (...args: string[]) =>
    execFileSync("git", args, { encoding: "utf8" }).trim();
  if (git("status", "--porcelain", "--untracked-files=all"))
    throw new Error("Preview requires a clean checkout");
  const sha = git("rev-parse", "HEAD");
  const packages = await Promise.all(
    BROWSER_TARGETS.map(async (browser) => {
      const result = await verifyPackage(".output", browser);
      return {
        browser,
        sha256: result.sha256,
        bytes: readFileSync(join(".output", result.zip)),
      };
    }),
  );
  const assets = packageAssets(packages);
  const request = previewRequest(notes, sha, assets);
  mkdirSync(".reports", { recursive: true });
  const output = mkdtempSync(join(".reports", notes.tag + "-preview-"));
  for (const file of assets)
    writeFileSync(join(output, file.name), file.bytes, { flag: "wx" });
  writeFileSync(
    join(output, "draft.json"),
    JSON.stringify(request, null, 2) + "\n",
    { flag: "wx" },
  );
  writeFileSync(
    join(output, "draft.md"),
    "# " + request.name + "\n\n" + request.body + "\n",
    { flag: "wx" },
  );
  return output;
}
