import { auditChangelog } from "./audit.ts";

function stable(version: string) {
  if (!/^(?:0|[1-9]\d{0,4})(?:\.(?:0|[1-9]\d{0,4})){2}$/.test(version))
    throw new Error("Expected a stable MAJOR.MINOR.PATCH version");
  const parts = version.split(".").map(Number);
  if (parts.some((x) => x > 65535) || parts.every((x) => x === 0))
    throw new Error("Version outside browser limits");
  return parts.reduce((n, part) => n * 65536 + part, 0);
}

export function checkProgress(version: string, baseline: string) {
  const current = stable(version);
  if (baseline !== "first" && current <= stable(baseline))
    throw new Error("Version must exceed the published stable baseline");
}

export function releaseNotes(
  version: string,
  checkoutVersion: string,
  baseline: string,
  markdown: string,
) {
  checkProgress(version, baseline);
  if (version !== checkoutVersion)
    throw new Error("Requested version differs from checkout");
  const errors = auditChangelog(markdown, version);
  if (errors.length) throw new Error(errors.join("\n"));
  const sections = markdown.replaceAll("\r\n", "\n").split(/^## /m).slice(2);
  let previous = Number.POSITIVE_INFINITY;
  for (const section of sections) {
    const match = /^\[([\d.]+)\] - \d{4}-\d\d-\d\d\n/.exec(section);
    if (!match?.[1] || stable(match[1]) >= previous)
      throw new Error("Expected unique releases in descending version order");
    previous = stable(match[1]);
  }
  const current = sections[0];
  if (!current?.startsWith(`[${version}] - `))
    throw new Error("Missing release section");
  const body = current.slice(current.indexOf("\n") + 1).trim();
  const seen = new Set<string>();
  let contributors = false;
  let category = false,
    empty = true;
  for (const line of body.split("\n")) {
    if (!line.trim()) continue;
    if (seen.has(line.trim())) throw new Error("Duplicate release entry");
    seen.add(line.trim());
    if (contributors) {
      if (!/^- @[\w-]+(?: |$)/.test(line))
        throw new Error("Expected a reviewed contributor bullet");
      empty = false;
    } else if (line === "### New Contributors" && !empty) {
      contributors = true;
      empty = true;
    } else if (
      /^### (Added|Changed|Deprecated|Removed|Fixed|Security)$/.test(line)
    ) {
      if (category && empty) throw new Error("Empty release category");
      category = true;
      empty = true;
    } else if (category && /^- \S/.test(line)) empty = false;
    else throw new Error("Expected a reviewed changelog category and bullet");
  }
  if (empty) throw new Error("Empty release notes");
  const tag = `v${version}`;
  return {
    tag,
    title: tag,
    body: body.replace(/^### New Contributors$/m, "## New Contributors"),
  };
}

interface Candidate {
  version: string;
  baseline: string;
  head: string;
  expectedCommit: string;
  sha256: string;
  expectedDigest: string;
  dirty: boolean;
}

export function checkCandidate(input: Candidate) {
  if (
    input.dirty ||
    !/^[a-f0-9]{40}$/.test(input.expectedCommit) ||
    input.head !== input.expectedCommit
  )
    throw new Error("Expected a clean checkout at the validated commit");
  if (
    !/^[a-f0-9]{64}$/.test(input.expectedDigest) ||
    input.sha256 !== input.expectedDigest
  )
    throw new Error(
      "Production ZIP digest differs from the approved candidate",
    );
  checkProgress(input.version, input.baseline);
}
