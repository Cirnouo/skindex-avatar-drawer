import { createHash } from "node:crypto";
import { mkdirSync, readdirSync, readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { APP_VERSION, LOCALES } from "../../src/shared/constants.ts";
import { refuseLink } from "../package.ts";
import { object, positive } from "../release-source.ts";
import { storeSlots } from "./assets.ts";
import { verifyStorePng } from "./store-png.ts";

const statuses = ["changed", "unchanged", "unverified"] as const;

function digest(value: unknown) {
  if (typeof value !== "string" || !/^[0-9a-f]{64}$/.test(value))
    throw new Error("Invalid artwork SHA-256");
  return value;
}

export function artworkSource(raw: unknown) {
  const r = object(raw);
  if (
    typeof r.tag !== "string" ||
    !/^v(0|[1-9]\d*)\.(0|[1-9]\d*)\.(0|[1-9]\d*)$/.test(r.tag) ||
    typeof r.sha !== "string" ||
    !/^[0-9a-f]{40}$/.test(r.sha)
  )
    throw new Error("Invalid artwork release");
  return {
    releaseId: positive(r.releaseId),
    tag: r.tag,
    sha: r.sha,
    runId: positive(r.runId),
    runAttempt: positive(r.runAttempt),
    artifactId: positive(r.artifactId),
    artifactSha256: digest(r.artifactSha256),
  };
}

// Group adopted slots by source to allow incremental updates without
// allowing one upload to represent two different releases or attempts.
function adoptedSlots(raw: unknown) {
  const baseline = object(raw);
  if (baseline.schemaVersion !== 1 || !Array.isArray(baseline.sources))
    throw new Error("Invalid store artwork baseline");
  const adopted = new Map<string, string>();
  const origins = new Map<string, string>();
  function bind(key: string, value: string) {
    if (origins.has(key) && origins.get(key) !== value)
      throw new Error(`Conflicting artwork source: ${key}`);
    origins.set(key, value);
  }
  for (const group of baseline.sources) {
    const source = artworkSource(group);
    const { files, schemaVersion } = object(group);
    if (
      (schemaVersion !== undefined && schemaVersion !== 1) ||
      !Array.isArray(files) ||
      !files.length
    )
      throw new Error("Expected adopted store slots");
    const { releaseId, tag, sha, runId, runAttempt, artifactId } = source;
    bind(`release-${releaseId}`, tag);
    bind(tag, `${releaseId}-${sha}`);
    bind(`run-${runId}`, tag);
    bind(`attempt-${runId}-${runAttempt}`, String(artifactId));
    bind(`artifact-${artifactId}`, JSON.stringify(source));
    for (const value of files) {
      const file = object(value);
      const slot = storeSlots.find((s) => s.path === file.path);
      if (
        !slot ||
        adopted.has(slot.path) ||
        Object.entries(slot).some(
          ([key, expected]) => file[key] !== expected,
        ) ||
        Object.keys(file).some(
          (key) =>
            !Object.hasOwn(slot, key) && key !== "sha256" && key !== "status",
        ) ||
        (file.status !== undefined && !statuses.some((s) => s === file.status))
      )
        throw new Error("Duplicate or mismatched adopted store slot");
      adopted.set(slot.path, digest(file.sha256));
    }
  }
  return adopted;
}

export function compareArtwork(
  images: ReadonlyMap<string, Buffer>,
  baseline: unknown,
) {
  const adopted = adoptedSlots(baseline);
  if (images.size !== storeSlots.length)
    throw new Error("Unexpected store inventory");
  return storeSlots.map((slot) => {
    const bytes = images.get(slot.path);
    if (!bytes) throw new Error(`Missing ${slot.path}`);
    verifyStorePng(bytes, slot);
    const sha256 = createHash("sha256").update(bytes).digest("hex");
    const previous = adopted.get(slot.path);
    const status = !previous
      ? "unverified"
      : previous === sha256
        ? "unchanged"
        : "changed";
    return { ...slot, sha256, status };
  });
}

export function readStoreImages(root: string) {
  const dir = join(root, ".reports/store");
  refuseLink(join(root, ".reports"));
  refuseLink(dir);
  const expected = new Set(storeSlots.map((s) => s.path));
  const images = new Map<string, Buffer>();
  for (const prefix of ["", ...LOCALES.map((locale) => `${locale}/`)]) {
    const folder = join(dir, prefix);
    if (!refuseLink(folder)?.isDirectory())
      throw new Error("Missing store gallery");
    for (const name of readdirSync(folder)) {
      if (!prefix && LOCALES.some((locale) => locale === name)) continue;
      const path = prefix + name;
      const file = join(dir, path);
      if (!expected.has(path) || !refuseLink(file)?.isFile())
        throw new Error(`Unexpected store output: ${path}`);
      images.set(path, readFileSync(file));
    }
  }
  return images;
}

export function readBaseline() {
  return JSON.parse(readFileSync("docs/evidences/store-artwork.json", "utf8"));
}

export function localManifest(
  images: ReadonlyMap<string, Buffer>,
  baseline: unknown,
) {
  return {
    schemaVersion: 1,
    tag: `v${APP_VERSION}`,
    files: compareArtwork(images, baseline),
  };
}

export function reportPaths(root: string) {
  refuseLink(join(root, ".reports"));
  const dir = join(root, ".reports/store-report");
  if (refuseLink(dir)) {
    for (const name of readdirSync(dir)) {
      if (
        !["manifest.json", "summary.md"].includes(name) ||
        !refuseLink(join(dir, name))?.isFile()
      )
        throw new Error("Unexpected store report output");
    }
  }
  return {
    dir,
    manifest: join(dir, "manifest.json"),
    summary: join(dir, "summary.md"),
  };
}

export function writeReport(
  root: string,
  local: ReturnType<typeof localManifest>,
  source?: ReturnType<typeof artworkSource>,
) {
  const paths = reportPaths(root);
  const summary = [
    `## Store artwork for ${local.tag}`,
    "",
    ...(source
      ? [
          `Release ${source.releaseId} at \`${source.sha}\`, run ${source.runId}, attempt ${source.runAttempt}.`,
          `Store artifact ${source.artifactId}, SHA-256 \`${source.artifactSha256}\`.`,
          "",
        ]
      : []),
    statuses
      .map(
        (status) =>
          `${local.files.filter((f) => f.status === status).length} ${status}`,
      )
      .join(", "),
    "",
    "Compare unverified files with the listing before choosing any replacements. Review the shared tile separately.",
    "",
    "| File | Compared with adopted source |",
    "| --- | --- |",
    ...local.files.map((f) => `| \`${f.path}\` | ${f.status} |`),
    "",
  ].join("\n");
  mkdirSync(paths.dir, { recursive: true });
  writeFileSync(
    paths.manifest,
    `${JSON.stringify({ ...local, ...source }, null, 2)}\n`,
  );
  writeFileSync(paths.summary, summary);
  return summary;
}

export function renderReport(
  root: string,
  rendered: ReadonlyMap<string, Buffer>,
  baseline: unknown,
) {
  const staged = readStoreImages(root);
  for (const [path, bytes] of rendered)
    if (!staged.get(path)?.equals(bytes))
      throw new Error(`Stale store image: ${path}`);
  return writeReport(root, localManifest(staged, baseline));
}
