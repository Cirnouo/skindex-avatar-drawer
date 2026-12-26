export const COMMIT_TYPES = [
  "build",
  "chore",
  "ci",
  "docs",
  "feat",
  "fix",
  "perf",
  "refactor",
  "revert",
  "style",
  "test",
] as const;
export const COMMIT_SCOPES = [
  "extension",
  "skin-conversion",
  "skindex-editor",
  "preferences",
  "i18n",
  "popup",
  "shared",
  "testing",
  "tooling",
  "governance",
  "dependencies",
  "release",
] as const;
export function validateCommit(message: string): string[] {
  const lines = message.replace(/\r\n/g, "\n").trimEnd().split("\n");
  const header = lines[0] ?? "";
  const errors: string[] = [];
  const match = /^([a-z]+)\(([a-z0-9]+(?:-[a-z0-9]+)*)\)(!)?: (\S.*)$/.exec(
    header,
  );
  if (!match)
    return ["Use <type>(<scope>)!: <subject> with exactly one lowercase scope"];
  if (!(COMMIT_TYPES as readonly string[]).includes(match[1] ?? ""))
    errors.push("Unknown commit type");
  if (!(COMMIT_SCOPES as readonly string[]).includes(match[2] ?? ""))
    errors.push("Unknown commit scope");
  if (header.length > 100) errors.push("Commit header exceeds 100 characters");
  if (match[4]?.trimEnd().endsWith("."))
    errors.push("Subject must not end in a period");
  if (lines.length > 1 && lines[1] !== "")
    errors.push("Separate header and body/footer with a blank line");
  const footer = lines.findIndex(
    (line, index) =>
      index > 1 &&
      /^(?:BREAKING CHANGE|BREAKING-CHANGE|[A-Za-z][A-Za-z-]*)(?:: | #)/.test(
        line,
      ),
  );
  if (footer > 1 && lines[footer - 1] !== "")
    errors.push("Separate body and footer with a blank line");
  return errors;
}

const number = "(?:0|[1-9][0-9]*)";
const prerelease = "(?:0|[1-9][0-9]*|[0-9]*[A-Za-z-][0-9A-Za-z-]*)";
export const SEMVER = new RegExp(
  `^${number}\\.${number}\\.${number}(?:-${prerelease}(?:\\.${prerelease})*)?(?:\\+[0-9A-Za-z-]+(?:\\.[0-9A-Za-z-]+)*)?$`,
);
export function validateBranch(
  branch: string,
  verifiedDependabot = false,
): string[] {
  if (branch === "main") return [];
  // GitHub uses npm_and_yarn for pnpm. Scoped packages and action names
  // can contain path components. The CI adapter establishes identity.
  if (
    verifiedDependabot &&
    /^dependabot\/(npm_and_yarn|github_actions)\//.test(branch) &&
    !branch.includes("..") &&
    branch
      .split("/")
      .every(
        (part) =>
          /^[A-Za-z0-9@_+-][A-Za-z0-9@_.+-]*$/.test(part) &&
          !part.endsWith(".") &&
          !part.endsWith(".lock"),
      )
  )
    return [];
  if (
    /^(?:feat|fix|hotfix|chore|docs|refactor|test|ci|codex)\/[a-z0-9]+(?:-[a-z0-9]+)*$/.test(
      branch,
    )
  )
    return [];
  if (branch.startsWith("release/") && SEMVER.test(branch.slice(8))) return [];
  return [
    "Use main, an approved prefix/lowercase-kebab-description, or release/<semver>",
  ];
}
