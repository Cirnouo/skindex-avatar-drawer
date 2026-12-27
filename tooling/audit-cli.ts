import { existsSync, readdirSync, readFileSync } from "node:fs";
import { resolve } from "node:path";
import { parse } from "yaml";
import { APP_VERSION, INACTIVE_ICONS } from "../src/shared/constants.ts";
import { commonManifest } from "../wxt.config.ts";
import {
  auditChangelog,
  auditInstallPolicy,
  auditLocales,
  auditManifest,
  auditVersions,
} from "./audit.ts";
import { browserTarget } from "./targets.ts";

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
    ...auditInstallPolicy(parse(readFileSync("pnpm-workspace.yaml", "utf8"))),
  );
  errors.push(
    ...auditVersions({
      packageVersion: pkg.version,
      manifestVersion: commonManifest.version,
      node: pkg.engines.node,
      runtimeNode: process.versions.node,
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
  const args = process.argv.slice(2);
  const checkManifest = args[0] === "--manifest";
  if (args.length && (!checkManifest || args.length !== 2))
    throw new Error("Expected --manifest <browser>");
  if (checkManifest) {
    const browser = browserTarget(args[1]);
    const directory = resolve(".output", `${browser}-mv3`);
    const manifest = json(resolve(directory, "manifest.json"));
    errors.push(...auditManifest(manifest, browser));
    for (const path of [
      "popup.html",
      "background.js",
      ...Object.values(INACTIVE_ICONS),
      ...Object.values(manifest.icons ?? {}),
    ]) {
      if (typeof path !== "string" || !existsSync(resolve(directory, path)))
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
