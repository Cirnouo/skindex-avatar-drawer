import { execFileSync } from "node:child_process";
import { rmSync } from "node:fs";
import { join, relative } from "node:path";
import { BROWSER_TARGETS } from "../src/shared/constants.ts";
import { refuseLink } from "./package.ts";

export function changes(root: string, ref = "origin/main") {
  const git = (...args: string[]) =>
    execFileSync("git", args, { cwd: root, stdio: "pipe", encoding: "utf8" });
  let base: string;
  try {
    const commit = git(
      "rev-parse",
      "--verify",
      "--end-of-options",
      `${ref}^{commit}`,
    ).trim();
    base = git("merge-base", commit, "HEAD").trim();
    for (const file of ["package.json", "wxt.config.ts", "pnpm-lock.yaml"])
      git("cat-file", "-e", `${base}:${file}`);
  } catch {
    return {
      base: undefined,
      paths: [],
      reason: `No usable product merge base for ${ref}`,
    };
  }
  // Keep all layers, even when an unstaged edit undoes a staged change.
  const diff = (...args: string[]) =>
    git("diff", "--no-renames", "--name-only", "-z", ...args, "--");
  const names = [
    diff(base, "HEAD"),
    diff("--cached", "HEAD"),
    diff(),
    git("ls-files", "--others", "--exclude-standard", "-z"),
  ];
  return {
    base,
    paths: [...new Set(names.join("").split("\0").filter(Boolean))],
  };
}

export function select(input: {
  base?: string;
  paths: string[];
  reason?: string;
}) {
  const all = (reason: string) => ({
    all: true,
    units: [] as string[],
    browser: [] as string[],
    reasons: [reason],
  });
  if (!input.base || !input.paths.length)
    return all(input.reason ?? "No changed paths, checking everything");
  const units = new Set<string>(["src/popup/"]);
  const browser = new Set(["extension.spec.ts", "preview.spec.ts"]);
  const reasons: string[] = [];
  for (const path of input.paths) {
    const domain =
      /^src\/(i18n|preferences|skin-conversion|skindex-editor|popup)\//.exec(
        path,
      )?.[1];
    if (!domain)
      return all(`${path}: shared or unmapped input, running both suites`);
    units.add(`src/${domain}/`);
    if (domain === "skin-conversion" || domain === "skindex-editor")
      browser.add("editor-raster.spec.ts");
    if (domain === "skin-conversion") {
      browser.add("skin-conversion.spec.ts");
      units.add("src/skindex-editor/");
      reasons.push("Editor requests consume skin conversion values");
    }
    if (domain === "preferences") {
      units.add("src/i18n/");
      reasons.push("Locale resolution consumes language preferences");
    }
    reasons.push(`${path}: ${domain} and popup integration`);
  }
  return { all: false, units: [...units], browser: [...browser], reasons };
}

export function parseOptions(raw: string[]) {
  const args = raw[0] === "--" ? raw.slice(1) : raw;
  const [flag, value, filter, pattern] = args;
  if (!args.length) return {};
  if (
    flag === "--base" &&
    args.length === 2 &&
    value &&
    /^[a-zA-Z0-9_./~^][a-zA-Z0-9_./~^-]*$/.test(value)
  )
    return { base: value };
  const unit = flag === "--unit";
  if (
    (unit || flag === "--browser") &&
    value &&
    !value.includes("..") &&
    (unit
      ? /^(src|tooling)\/[\w/-]+\.test\.ts$/
      : /^e2e\/[\w/-]+\.spec\.ts$/
    ).test(value) &&
    (args.length === 2 ||
      (args.length === 4 &&
        filter === (unit ? "-t" : "-g") &&
        pattern?.trim() &&
        !pattern.startsWith("-")))
  ) {
    return unit ? { unit: args.slice(1) } : { browser: args.slice(1) };
  }
  throw new Error(
    "Expected --base REF, --unit FILE [-t PATTERN] or --browser FILE [-g PATTERN]",
  );
}

export function assessUnits(
  report: {
    numPassedTests: number;
    success: boolean;
    testResults?: { name: string; assertionResults: { status: string }[] }[];
  },
  code: number,
  directories: string[] = [],
) {
  return (
    code === 0 &&
    report.success === true &&
    report.numPassedTests > 0 &&
    directories.every((dir) =>
      report.testResults?.some(
        (file) =>
          relative(process.cwd(), file.name)
            .replaceAll("\\", "/")
            .startsWith(dir) &&
          file.assertionResults.some((test) => test.status === "passed"),
      ),
    )
  );
}

export function clean(root: string) {
  const paths = [
    ".wxt",
    ".output/e2e",
    ...BROWSER_TARGETS.map((browser) => `.output/${browser}-mv3-dev`),
  ];
  for (const path of paths) {
    let parent = root;
    for (const part of path.split("/")) {
      parent = join(parent, part);
      refuseLink(parent);
    }
  }
  for (const path of paths)
    rmSync(join(root, path), { recursive: true, force: true });
}
