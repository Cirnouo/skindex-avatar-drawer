import { isDeepStrictEqual } from "node:util";
import { APP_VERSION, FIREFOX_ID, LOCALES } from "../src/shared/constants.ts";
import type { BrowserTarget } from "./targets.ts";

// Keep the policy independent of the YAML reader. Release tooling also
// imports this module in a checkout without installed dependencies.
export function auditInstallPolicy(workspace: unknown): string[] {
  if (!workspace || typeof workspace !== "object" || Array.isArray(workspace))
    return ["Expected a pnpm workspace policy"];
  const settings = workspace as Record<string, unknown>;
  const errors: string[] = [];
  const age = settings.minimumReleaseAge;
  if (typeof age !== "number" || !Number.isSafeInteger(age) || age < 1440)
    errors.push("minimumReleaseAge must be at least 1440 minutes");
  for (const [key, required] of Object.entries({
    minimumReleaseAgeStrict: true,
    minimumReleaseAgeIgnoreMissingTime: false,
    trustLockfile: false,
    blockExoticSubdeps: true,
    strictDepBuilds: true,
  })) {
    if (settings[key] !== required) errors.push(`Expected ${key}: ${required}`);
  }
  // No dependency currently requires a build or an advisory exception.
  for (const key of [
    "minimumReleaseAgeExclude",
    "dangerouslyAllowAllBuilds",
    "allowBuilds",
    "permissions",
    "audit",
    "auditConfig",
  ]) {
    if (Object.hasOwn(settings, key))
      errors.push(`Review pnpm exceptions before adding ${key}`);
  }
  return errors;
}

export const metadataLocales = LOCALES.map((locale) =>
  locale.replace("-", "_"),
).sort();

const metadataKeys = ["actionTitle", "extensionDescription", "extensionName"];
export function auditLocales(
  locales: Record<string, Record<string, unknown>>,
): string[] {
  const errors: string[] = [];
  if (Object.keys(locales).sort().join() !== metadataLocales.join())
    errors.push(`Metadata locales must be ${metadataLocales.join(", ")}`);
  for (const [locale, messages] of Object.entries(locales)) {
    if (Object.keys(messages).sort().join() !== metadataKeys.join())
      errors.push(`${locale}: metadata key parity mismatch`);
    for (const key of metadataKeys) {
      const entry = messages[key];
      if (
        !entry ||
        typeof entry !== "object" ||
        !("message" in entry) ||
        typeof entry.message !== "string" ||
        !entry.message.trim()
      )
        errors.push(`${locale}: empty or invalid ${key}`);
    }
  }
  return errors;
}

export function auditVersions(versions: {
  packageVersion: string;
  manifestVersion: string;
  node: string;
  runtimeNode: string;
  pnpm: string;
  pnpmOverride?: unknown;
  mise: string;
}): string[] {
  const errors: string[] = [];
  if (
    versions.packageVersion !== APP_VERSION ||
    versions.manifestVersion !== APP_VERSION
  )
    errors.push("Package, manifest, and APP_VERSION must agree");
  if (
    typeof versions.node !== "string" ||
    !/^(?:0|[1-9]\d*)(?:\.(?:0|[1-9]\d*)){2}$/.test(versions.node) ||
    versions.runtimeNode !== versions.node
  )
    errors.push(
      "The running Node version must match the exact engines.node pin",
    );
  if (versions.pnpm !== "pnpm@12.30.1")
    errors.push("pnpm must use the exact approved pin");
  // Support the repository's simple table layout. Avoid competing tool sources.
  const sections = versions.mise.split(/(?=^[ \t]*\[)/m);
  const table = (name: string) =>
    sections.find((section) => section.trimStart().startsWith(`[${name}]`)) ??
    "";
  const nodeSource = "{{ read_json(path='package.json')['engines']['node'] }}";
  const declarations = table("tools").match(/^[ \t]*["']?node["']?\s*=.*$/gm);
  if (
    versions.pnpmOverride !== undefined ||
    declarations?.length !== 1 ||
    declarations[0]?.trim() !== `node = "${nodeSource}"` ||
    !/^idiomatic_version_file_enable_tools\s*=\s*\[\s*"pnpm"\s*\]\s*$/m.test(
      table("settings"),
    ) ||
    /^\s*(?:["']?pnpm["']?\s*=|["']?tools["']?\s*[.=]|\[.*\btools\s*\.)/m.test(
      versions.mise,
    )
  )
    errors.push(
      "mise must read engines.node and packageManager from package.json",
    );
  return errors;
}

export function auditChangelog(markdown: string, version: string): string[] {
  const headings: string[] = [];
  const entries = new Set<string>();
  let fence = "";
  for (const line of markdown.split(/\r?\n/)) {
    const marker = /^ {0,3}(`{3,}|~{3,})/.exec(line)?.[1];
    if (fence) {
      if (marker?.startsWith(fence) && line.trim() === marker) fence = "";
      continue;
    }
    if (marker) {
      fence = marker;
      continue;
    }
    if (line.startsWith("## ")) headings.push(line);
    const heading = headings.at(-1);
    if (heading && /^- \S/.test(line)) entries.add(heading);
  }
  const seen = new Set<string>();
  if (
    headings.shift() !== "## [Unreleased]" ||
    !headings[0]?.startsWith(`## [${version}] - `)
  )
    return [
      "Changelog must start with Unreleased and the current dated version",
    ];
  for (const line of headings) {
    const match =
      /^## \[((?:0|[1-9]\d*)(?:\.(?:0|[1-9]\d*)){2})\] - (\d{4}-\d{2}-\d{2})$/.exec(
        line,
      );
    const release = match?.[1],
      date = match?.[2];
    if (
      !entries.has(line) ||
      !release ||
      seen.has(release) ||
      !date ||
      !Number.isFinite(Date.parse(date)) ||
      new Date(date).toISOString().slice(0, 10) !== date
    )
      return [`Invalid or duplicate release heading: ${line}`];
    seen.add(release);
  }
  return [];
}

export function auditManifest(
  manifest: Record<string, unknown>,
  browser: BrowserTarget,
): string[] {
  const errors: string[] = [];
  const permissions = manifest.permissions;
  const firefox = browser === "firefox";
  const expected = ["activeTab", "scripting", "storage"];
  if (!firefox) expected.push("declarativeContent");
  if (
    !Array.isArray(permissions) ||
    permissions.length !== expected.length ||
    !expected.every((permission) => permissions.includes(permission))
  )
    errors.push(
      `Production permissions must be exactly ${expected.join(", ")}`,
    );
  if (
    !isDeepStrictEqual(
      manifest.background,
      firefox
        ? { scripts: ["background.js"] }
        : { service_worker: "background.js" },
    )
  )
    errors.push("Production requires the toolbar background entrypoint");
  if (
    firefox &&
    !isDeepStrictEqual(manifest.host_permissions, [
      "https://www.minecraftskins.com/*",
    ])
  )
    errors.push("Firefox requires only the Skindex HTTPS host");
  for (const field of [
    ...(!firefox ? ["host_permissions"] : []),
    "optional_host_permissions",
    "optional_permissions",
    "content_scripts",
    "web_accessible_resources",
    "key",
  ]) {
    if (field in manifest)
      errors.push(`Forbidden production manifest field: ${field}`);
  }
  if (manifest.manifest_version !== 3 || manifest.version !== APP_VERSION)
    errors.push("Production requires MV3 and the product version");
  if (browser === "firefox") {
    if (
      "minimum_chrome_version" in manifest ||
      !isDeepStrictEqual(manifest.browser_specific_settings, {
        gecko: {
          id: FIREFOX_ID,
          strict_min_version: "140.0",
          data_collection_permissions: { required: ["none"] },
        },
      })
    )
      errors.push(
        "Firefox requires the production Gecko identity and no data collection",
      );
  } else if (
    manifest.minimum_chrome_version !== "148" ||
    "browser_specific_settings" in manifest
  ) {
    errors.push("Chromium targets require version 148 and no Gecko settings");
  }
  if (
    manifest.name !== "__MSG_extensionName__" ||
    manifest.description !== "__MSG_extensionDescription__" ||
    manifest.default_locale !== "en"
  )
    errors.push("Production extension metadata must be localized");
  if (
    !isDeepStrictEqual(manifest.action, {
      default_title: "__MSG_actionTitle__",
      default_popup: "popup.html",
      ...(firefox
        ? {}
        : {
            default_icon: {
              16: "icons/inactive-16.png",
              32: "icons/inactive-32.png",
            },
          }),
    })
  )
    errors.push(
      "Production action requires a clickable, localized toolbar popup",
    );
  const icons = manifest.icons as Record<string, unknown> | undefined;
  if (
    ![16, 32, 48, 128].every(
      (size) => icons?.[size] === `icons/icon-${size}.png`,
    )
  )
    errors.push("Production must package all original icon sizes");
  return errors;
}
