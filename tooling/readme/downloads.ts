import { execFileSync, spawnSync } from "node:child_process";
import {
  cpSync,
  existsSync,
  mkdirSync,
  mkdtempSync,
  readFileSync,
  rmSync,
  writeFileSync,
} from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import { LOCALES } from "../../src/shared/constants.ts";
import { object, positive, repository } from "../release-source.ts";

const base = `https://github.com/${repository}/releases/download/`;
const archive = (tag: string, target: string) =>
  `skindex-avatar-drawer-${tag}-${target}.zip`;

export function validateRelease(tag: string, raw: unknown) {
  const r = object(raw);
  if (
    !/^v(0|[1-9]\d*)\.(0|[1-9]\d*)\.(0|[1-9]\d*)$/.test(tag) ||
    r.tag_name !== tag ||
    r.immutable !== true ||
    r.draft !== false ||
    r.prerelease !== false ||
    !r.published_at ||
    !Array.isArray(r.assets) ||
    r.assets.length !== 3
  )
    throw new Error("Expected an immutable stable release");
  const assets = r.assets.map(object);
  for (const name of [
    archive(tag, "chromium"),
    archive(tag, "firefox"),
    "SHA256SUMS.txt",
  ]) {
    const asset = assets.find((a) => a.name === name);
    if (
      asset?.state !== "uploaded" ||
      asset.browser_download_url !== `${base}${tag}/${name}`
    )
      throw new Error(`Missing or unexpected release asset: ${name}`);
    positive(asset.size);
  }
}

// The two downloadable poster badges precede the three browser rows.
export function updatePage(source: string, previous: string, tag: string) {
  const shared =
    previous === "v0.1.1" ? ["chrome", "edge"] : ["chromium", "chromium"];
  const targets = [shared[0], "firefox", ...shared, "firefox"];
  let index = 0;
  const updated = source.replace(
    /<a href="[^"]+\/releases\/download\/[^"]+"[^>]*>.*?<\/a>/g,
    (link) => {
      const target = targets[index++];
      if (!target) throw new Error("Unexpected download link");
      const from = archive(previous, target);
      const next = target === "firefox" ? target : "chromium";
      const to = archive(tag, next);
      const href = `${base}${previous}/${from}`;
      if (
        !link.startsWith(`<a href="${href}"`) ||
        (index <= 2
          ? !link.includes("<img ")
          : !link.includes(`title="${from}">${target}.zip</a>`))
      )
        throw new Error("Invalid README download link");
      return link
        .replace(href, `${base}${tag}/${to}`)
        .replace(`title="${from}"`, `title="${to}"`)
        .replace(`${target}.zip</a>`, `${next}.zip</a>`)
        .replace(`${target}.zip" width=`, `${next}.zip" width=`);
    },
  );
  if (index !== targets.length)
    throw new Error("Missing README download links");
  return updated;
}

export function checkDownloads(source: string, tag: string) {
  // With an identical source and target tag, every link must already match.
  updatePage(source, tag, tag);
}

export function stageDownloads(
  root: string,
  output: string,
  tag: string,
  raw: unknown,
) {
  validateRelease(tag, raw);
  const previous = readFileSync(join(root, "README.md"), "utf8").match(
    /\/releases\/download\/(v\d+\.\d+\.\d+)\//,
  )?.[1];
  if (!previous) throw new Error("Missing download version");
  if (existsSync(output)) throw new Error("Use a new output directory");
  const temp = mkdtempSync(join(tmpdir(), "skindex-links-"));
  try {
    const original = join(temp, "a"),
      next = join(temp, "b");
    for (const locale of LOCALES) {
      const file =
        locale === "en" ? "README.md" : `.github/README.${locale}.md`;
      const source = readFileSync(join(root, file), "utf8");
      const updated = updatePage(source, previous, tag);
      for (const dir of [original, next])
        mkdirSync(dirname(join(dir, file)), { recursive: true });
      writeFileSync(join(original, file), source);
      writeFileSync(join(next, file), updated);
    }
    // Diff two isolated trees so neither the checkout nor its Git index changes.
    const diff = spawnSync(
      "git",
      [
        "-c",
        "core.autocrlf=false",
        "diff",
        "--no-index",
        "--no-prefix",
        "--no-ext-diff",
        "--no-textconv",
        "a",
        "b",
      ],
      { cwd: temp },
    );
    if (diff.status !== 1 || !diff.stdout.length)
      throw new Error("Expected a nonempty download patch");
    execFileSync("git", ["apply", "--check", "-"], {
      cwd: original,
      input: diff.stdout,
    });
    writeFileSync(join(next, "README.patch"), diff.stdout);
    cpSync(next, output, { recursive: true, force: false, errorOnExist: true });
  } finally {
    rmSync(temp, { recursive: true, force: true });
  }
}
