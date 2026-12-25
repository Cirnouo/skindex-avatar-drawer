import { existsSync, readdirSync, readFileSync } from "node:fs";
import { resolve } from "node:path";
import { APP_VERSION } from "../src/shared/constants.ts";
import { extensionManifest } from "../wxt.config.ts";
import {
  auditChangelog,
  auditLocales,
  auditManifest,
  auditVersions,
} from "./audit.ts";

const json = (path: string) => JSON.parse(readFileSync(path, "utf8"));
try {
  const errors = auditLocales(
    Object.fromEntries(
      readdirSync("public/_locales").map((locale) => [
        locale,
        json(`public/_locales/${locale}/messages.json`),
      ]),
    ),
  );
  const pkg = json("package.json");
  errors.push(
    ...auditVersions({
      packageVersion: pkg.version,
      manifestVersion: extensionManifest.version,
      node: pkg.engines.node,
      pnpm: pkg.packageManager,
      pnpmOverride: pkg.devEngines?.packageManager,
      mise: readFileSync("mise.toml", "utf8"),
    }),
  );
  errors.push(
    ...auditChangelog(readFileSync("CHANGELOG.md", "utf8"), APP_VERSION),
  );
  for (const forbidden of [
    "package-lock.json",
    "npm-shrinkwrap.json",
    "yarn.lock",
  ])
    if (existsSync(forbidden))
      errors.push(`Only pnpm lockfiles are allowed: ${forbidden}`);
  if (!existsSync("pnpm-lock.yaml")) errors.push("pnpm-lock.yaml is required");
  const manifestPath = resolve(".output/chrome-mv3/manifest.json");
  const checkManifest = process.argv.includes("--manifest");
  if (checkManifest) {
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
    checkManifest
      ? "Repository audit passed (production manifest verified)"
      : "Repository audit passed",
  );
} catch (error) {
  console.error(
    error instanceof Error ? error.message : "Repository audit failed",
  );
  process.exitCode = 1;
}
