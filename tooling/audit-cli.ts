import { execFileSync } from "node:child_process";
import { existsSync, lstatSync, readFileSync, readlinkSync } from "node:fs";
import { resolve } from "node:path";
import { APP_VERSION } from "../src/shared/constants.ts";
import { extensionManifest } from "../wxt.config.ts";
import {
  auditDocumentation,
  auditLocales,
  auditManifest,
  auditSymlink,
  auditVersions,
} from "./audit.ts";

const git = (...args: string[]): string =>
  execFileSync("git", args, { encoding: "utf8" }).trim();
const json = (path: string) => JSON.parse(readFileSync(path, "utf8"));
try {
  const entries = git("ls-files", "--stage", "-z")
    .split("\0")
    .filter(Boolean)
    .map((entry) => {
      const [metadata = "", path = ""] = entry.split("\t");
      return { mode: metadata.split(" ")[0] ?? "", path };
    });
  const errors = auditDocumentation(entries.map(({ path }) => path));
  const symlink = entries.find(({ path }) => path === "CLAUDE.md");
  errors.push(...auditSymlink(symlink?.mode ?? "", git("show", ":CLAUDE.md")));
  if (
    !lstatSync("CLAUDE.md").isSymbolicLink() ||
    readlinkSync("CLAUDE.md") !== "AGENTS.md"
  )
    errors.push("Working-tree CLAUDE.md must be a real relative symlink");
  if (
    process.platform === "win32" &&
    git("config", "--local", "core.symlinks") !== "true"
  )
    errors.push("Windows checkout requires local core.symlinks=true");
  errors.push(
    ...auditLocales({
      en: json("public/_locales/en/messages.json"),
      zh_CN: json("public/_locales/zh_CN/messages.json"),
    }),
  );
  const pkg = json("package.json");
  errors.push(
    ...auditVersions({
      packageVersion: pkg.version,
      manifestVersion: extensionManifest.version,
      node: pkg.engines.node,
      pnpm: pkg.packageManager,
      mise: readFileSync("mise.toml", "utf8"),
    }),
  );
  if (
    !readFileSync("CHANGELOG.md", "utf8").includes(
      `[${APP_VERSION}] - 2026-09-15`,
    )
  )
    errors.push("Changelog must contain the dated product release");
  for (const forbidden of [
    "package-lock.json",
    "npm-shrinkwrap.json",
    "yarn.lock",
  ])
    if (existsSync(forbidden))
      errors.push(`Only pnpm lockfiles are allowed: ${forbidden}`);
  if (!existsSync("pnpm-lock.yaml")) errors.push("pnpm-lock.yaml is required");
  const manifestPath = resolve(".output/chrome-mv3/manifest.json");
  if (process.argv.includes("--manifest") || existsSync(manifestPath)) {
    const manifest = json(manifestPath);
    errors.push(...auditManifest(manifest));
    for (const path of ["popup.html", ...Object.values(manifest.icons ?? {})]) {
      if (
        typeof path !== "string" ||
        !existsSync(resolve(".output/chrome-mv3", path))
      )
        errors.push(`Missing packaged file: ${path}`);
    }
  }
  if (errors.length) throw new Error(errors.join("\n"));
  console.log(
    `Repository audit passed (${entries.length} tracked files${existsSync(manifestPath) ? "; production manifest verified" : ""})`,
  );
} catch (error) {
  console.error(
    error instanceof Error ? error.message : "Repository audit failed",
  );
  process.exitCode = 1;
}
