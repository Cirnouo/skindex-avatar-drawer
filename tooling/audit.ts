import { APP_VERSION } from "../src/shared/constants.ts";

const excluded =
  /^(?:node_modules|\.git|\.wxt|\.output|\.superpowers|coverage|playwright-report|test-results)(?:\/|$)|^\.husky\/_\//;
export function auditDocumentation(paths: readonly string[]): string[] {
  const tracked = new Set(paths);
  const directories = new Set<string>();
  for (const path of paths) {
    if (excluded.test(path)) continue;
    const parts = path.split("/");
    for (let depth = 1; depth < parts.length; depth++)
      directories.add(parts.slice(0, depth).join("/"));
  }
  return [...directories]
    .sort()
    .filter((directory) => !tracked.has(`${directory}/README.md`))
    .map((directory) => `Missing README.md: ${directory}`);
}

export function auditSymlink(mode: string, target: string): string[] {
  return mode === "120000" && target === "AGENTS.md"
    ? []
    : ["CLAUDE.md must be a Git 120000 symlink targeting AGENTS.md"];
}

const metadataKeys = ["actionTitle", "extensionDescription", "extensionName"];
export function auditLocales(
  locales: Record<string, Record<string, unknown>>,
): string[] {
  const errors: string[] = [];
  if (Object.keys(locales).sort().join() !== "en,zh_CN")
    errors.push("Metadata locales must be en and zh_CN");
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
  if (versions.node !== "26.15.1" || versions.pnpm !== "pnpm@12.30.1")
    errors.push("Node/pnpm must use the exact approved pins");
  // Support the repository's simple table layout. Avoid competing tool sources.
  const sections = versions.mise.split(/(?=^[ \t]*\[)/m);
  const table = (name: string) =>
    sections.find((section) =>
      section.trimStart().startsWith("[" + name + "]"),
    ) ?? "";
  if (
    versions.pnpmOverride !== undefined ||
    /^node\s*=\s*"([^"]+)"\s*$/m.exec(table("tools"))?.[1] !== versions.node ||
    !/^idiomatic_version_file_enable_tools\s*=\s*\[\s*"pnpm"\s*\]\s*$/m.test(
      table("settings"),
    ) ||
    /^\s*(?:["']?pnpm["']?\s*=|["']?tools["']?\s*[.=]|\[.*\btools\s*\.)/m.test(
      versions.mise,
    )
  )
    errors.push(
      "mise must pin Node and read pnpm from package.json#packageManager",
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

export function auditManifest(manifest: Record<string, unknown>): string[] {
  const errors: string[] = [];
  const permissions = manifest.permissions;
  if (
    !Array.isArray(permissions) ||
    permissions.length !== 3 ||
    !["activeTab", "scripting", "storage"].every((permission) =>
      permissions.includes(permission),
    )
  )
    errors.push(
      "Production permissions must be exactly activeTab, scripting, storage",
    );
  for (const field of [
    "host_permissions",
    "optional_host_permissions",
    "optional_permissions",
    "content_scripts",
    "background",
    "web_accessible_resources",
    "key",
  ]) {
    if (field in manifest)
      errors.push(`Forbidden production manifest field: ${field}`);
  }
  if (
    manifest.manifest_version !== 3 ||
    manifest.minimum_chrome_version !== "148" ||
    manifest.version !== APP_VERSION
  )
    errors.push("Production requires MV3, Chrome 148, and the product version");
  if (
    manifest.name !== "__MSG_extensionName__" ||
    manifest.description !== "__MSG_extensionDescription__" ||
    manifest.default_locale !== "en"
  )
    errors.push("Production extension metadata must be localized");
  const action = manifest.action as Record<string, unknown> | undefined;
  if (
    action?.default_title !== "__MSG_actionTitle__" ||
    action?.default_popup !== "popup.html"
  )
    errors.push("Production action requires localized title and popup.html");
  const icons = manifest.icons as Record<string, unknown> | undefined;
  if (
    ![16, 32, 48, 128].every(
      (size) => icons?.[size] === `icons/icon-${size}.png`,
    )
  )
    errors.push("Production must package all original icon sizes");
  return errors;
}
