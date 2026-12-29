// The release draft and PR check accept the same categories and one-line bullets.
export function validateEntries(body: string) {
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
}

function pending(markdown: string) {
  const section = markdown.replaceAll("\r\n", "\n").split(/^## /m)[1];
  if (!section?.startsWith("[Unreleased]\n"))
    throw Error("Keep ## [Unreleased] first in CHANGELOG.md");
  return section.slice(section.indexOf("\n") + 1).trim();
}

function entries(section: string) {
  const [changes = ""] = section.split(/^### New Contributors$/m, 1);
  return changes
    .split("\n")
    .filter((line) => line.startsWith("- "))
    .map((line) => line.replace(/\s+/g, " ").trim())
    .sort()
    .join("\n");
}

function explained(body: string) {
  let fence = "";
  for (const line of body
    .replace(/<!--[\s\S]*?(?:-->|$)/g, "")
    .split(/\r?\n/)) {
    const marker = /^ {0,3}(`{3,}|~{3,})/.exec(line)?.[1];
    if (fence) {
      if (marker?.startsWith(fence) && line.trim() === marker) fence = "";
      continue;
    }
    if (marker) {
      fence = marker;
      continue;
    }
    const reason = /^No user impact - (.+)$/.exec(line)?.[1]?.trim();
    if (
      reason &&
      /[\p{L}\p{N}]/u.test(reason) &&
      !/^(?:n\/?a|none|todo|tbd|<.*?>|\[.*?\])[.!]?$/i.test(reason)
    )
      return true;
  }
  return false;
}

export function checkPrChangelog(
  before: string,
  after: string,
  body?: string | null,
) {
  const old = pending(before);
  const next = pending(after);
  if (next) validateEntries(next);
  // Reverting an unreleased change or rolling the notes into a release can remove the last bullet.
  if (entries(old) !== entries(next) || explained(body ?? "")) return;
  throw Error(
    "Update CHANGELOG.md under ## [Unreleased] or explain the exemption in the PR body on its own line beginning with 'No user impact - '.",
  );
}
