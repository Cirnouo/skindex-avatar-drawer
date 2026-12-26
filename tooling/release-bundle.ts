import { execFileSync } from "node:child_process";
import { createHash } from "node:crypto";
import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { APP_VERSION, BROWSER_TARGETS } from "../src/shared/constants.ts";
import { packagePaths, refuseLink } from "./package.ts";
import type { Evidence } from "./release-source.ts";
import type { BrowserTarget } from "./targets.ts";

export function digest(bytes: Buffer) {
  return createHash("sha256").update(bytes).digest("hex");
}
export interface Asset {
  name: string;
  bytes: Buffer;
  sha256: string;
}

export function packageAssets(
  packages: { browser: BrowserTarget; bytes: Buffer; sha256: string }[],
): Asset[] {
  if (packages.length !== BROWSER_TARGETS.length)
    throw new Error("Expected exactly three packages");
  function verified(browser: BrowserTarget) {
    const file = packages.find((p) => p.browser === browser);
    if (!file?.bytes.length || digest(file.bytes) !== file.sha256)
      throw new Error(`Missing or altered package for ${browser}`);
    return { bytes: file.bytes, sha256: file.sha256 };
  }
  const chrome = verified("chrome");
  const edge = verified("edge");
  const firefox = verified("firefox");
  if (!chrome.bytes.equals(edge.bytes))
    throw new Error(
      "Chrome and Edge ZIPs differ. Stop the release and inspect both builds.",
    );
  const zips = [
    { name: `skindex-avatar-drawer-v${APP_VERSION}-chromium.zip`, ...chrome },
    { name: packagePaths("firefox").zip, ...firefox },
  ];
  const bytes = Buffer.from(
    zips.map((file) => `${file.sha256}  ${file.name}\n`).join(""),
  );
  return [...zips, { name: "SHA256SUMS.txt", bytes, sha256: digest(bytes) }];
}

// The read job checks the full WXT inventory. The write job only reads the
// pinned ZIPs and checks their bytes again, without installing project dependencies.
export function downloadedAssets(
  root: string,
  evidence: Evidence,
  verifyBaseline?: string,
) {
  if (
    !refuseLink(root)?.isDirectory() ||
    readdirSync(root).length !== BROWSER_TARGETS.length
  )
    throw new Error("Expected three isolated downloads");
  return packageAssets(
    evidence.packages.map(({ browser, name, sha256 }) => {
      const folder = join(root, name);
      const { zip, directory } = packagePaths(browser);
      if (
        !refuseLink(folder)?.isDirectory() ||
        readdirSync(folder).sort().join("\n") !== [directory, zip].join("\n") ||
        !refuseLink(join(folder, directory))?.isDirectory() ||
        !refuseLink(join(folder, zip))?.isFile()
      )
        throw new Error(`Invalid downloaded artifact: ${browser}`);
      if (verifyBaseline !== undefined)
        execFileSync(
          "mise",
          [
            "run",
            "release:check",
            evidence.sha,
            sha256,
            verifyBaseline,
            browser,
          ],
          {
            stdio: "inherit",
            env: { ...process.env, RELEASE_PACKAGE_ROOT: folder },
          },
        );
      return { browser, bytes: readFileSync(join(folder, zip)), sha256 };
    }),
  );
}
