import { createHash } from "node:crypto";
import { isDeepStrictEqual } from "node:util";
import { crc32, inflateRawSync } from "node:zlib";
import { verifyUploadReceipt } from "./edge-receipt.ts";
import { product } from "./edge-update.ts";
import { storeSlots } from "./readme/assets.ts";
import { artworkSource, compareArtwork } from "./readme/store-manifest.ts";
import { checkProgress } from "./release.ts";
import {
  object,
  paged,
  positive,
  type ReadApi,
  repository,
} from "./release-source.ts";

const digest = (data: Buffer) =>
  createHash("sha256").update(data).digest("hex");
const limit = 64 * 1024 * 1024;

// Read the small, closed inventory of regular files emitted by upload-artifact.
// No archive name is ever used as a filesystem path. Bound both compressed
// input and inflated output, even when the central directory lies about size.
export function readArchive(bytes: Buffer, inventory: readonly string[]) {
  const fail = () => {
    throw Error("Invalid or unexpected artifact ZIP");
  };
  const u16 = (i: number) => bytes.readUInt16LE(i);
  const u32 = (i: number) => bytes.readUInt32LE(i);
  const end = bytes.length - 22;
  if (
    bytes.length > limit ||
    end < 0 ||
    u32(end) !== 0x06054b50 ||
    u32(end + 4) !== 0 ||
    u16(end + 20) !== 0
  )
    fail();
  let offset = u32(end + 16),
    bound = end;
  // Small archives may still include a ZIP64 end record.
  if (end >= 76 && u32(end - 20) === 0x07064b50) {
    bound = Number(bytes.readBigUInt64LE(end - 12));
    if (
      bound + 76 !== end ||
      u32(bound) !== 0x06064b50 ||
      bytes.readBigUInt64LE(bound + 32) !== BigInt(inventory.length)
    )
      fail();
    offset = Number(bytes.readBigUInt64LE(bound + 48));
  } else if (
    u16(end + 10) !== inventory.length ||
    u16(end + 8) !== inventory.length
  )
    fail();
  const files = new Map<string, Buffer>(),
    start = offset;
  let total = 0;
  for (let index = 0; index < inventory.length; index++) {
    if (u32(offset) !== 0x02014b50) fail();
    const flags = u16(offset + 8),
      method = u16(offset + 10),
      packed = u32(offset + 20),
      size = u32(offset + 24);
    const n = u16(offset + 28),
      name = bytes.toString("latin1", offset + 46, offset + 46 + n),
      local = u32(offset + 42);
    if (
      !inventory.includes(name) ||
      files.has(name) ||
      flags & 1 ||
      ![0, 8].includes(method) ||
      u32(offset + 38) >>> 28 === 10 ||
      u32(local) !== 0x04034b50 ||
      u16(local + 6) !== flags ||
      u16(local + 8) !== method ||
      u16(local + 26) !== n ||
      bytes.toString("latin1", local + 30, local + 30 + n) !== name
    )
      fail();
    const pos = local + 30 + n + u16(local + 28);
    total += size;
    if (
      size === 0 ||
      size > 8 * 1024 * 1024 ||
      total > limit ||
      pos + packed > start
    )
      fail();
    const raw = bytes.subarray(pos, pos + packed);
    const data =
      method === 8 ? inflateRawSync(raw, { maxOutputLength: size }) : raw;
    if (data.length !== size || crc32(data) !== u32(offset + 16)) fail();
    files.set(name, data);
    offset += 46 + n + u16(offset + 30) + u16(offset + 32);
  }
  if (offset !== bound) fail();
  return files;
}

function only(rows: Record<string, unknown>[], name: string) {
  const selected = rows.filter((row) => row.name === name);
  if (selected.length !== 1 || !selected[0])
    throw Error("Missing or ambiguous evidence");
  return selected[0];
}
function verifiedRun(raw: unknown, id: number, file: string) {
  const r = object(raw),
    repo = object(r.repository),
    head = object(r.head_repository);
  if (
    r.id !== id ||
    r.path !== ".github/workflows/" + file + ".yml" ||
    head.full_name !== repository ||
    repo.full_name !== repository ||
    positive(repo.id) !== head.id ||
    typeof r.head_sha !== "string" ||
    !/^[0-9a-f]{40}$/.test(r.head_sha)
  )
    throw Error("Unexpected workflow source");
  return { sha: r.head_sha, attempt: positive(r.run_attempt), run: r };
}

async function archives(
  get: ReadApi,
  download: (id: number) => Promise<Buffer>,
  run: number,
  sha: string,
) {
  const rows = await paged(
    get,
    "actions/runs/" + run + "/artifacts",
    "artifacts",
  );
  return async (name: string, paths: string[]) => {
    const artifact = only(rows, name);
    const origin = object(artifact.workflow_run);
    if (
      artifact.expired !== false ||
      origin.id !== run ||
      origin.head_sha !== sha
    )
      throw Error("Artifact is expired or from a different run");
    const id = positive(artifact.id);
    const data = await download(id),
      sha256 = digest(data);
    if ("sha256:" + sha256 !== artifact.digest)
      throw Error("Artifact digest mismatch");
    return { id, sha256, files: readArchive(data, paths) };
  };
}

export type RunPair = { edge: number; artwork: number };
export type ScreenshotPlan = Awaited<ReturnType<typeof prepareScreenshots>>;
export async function prepareScreenshots(
  ids: RunPair,
  get: ReadApi,
  download: (id: number) => Promise<Buffer>,
  baseline: unknown,
) {
  const edge = positive(ids.edge),
    artwork = positive(ids.artwork);
  const release = object(await get("releases/latest")),
    releaseId = positive(release.id),
    tag = release.tag_name;
  if (
    typeof tag !== "string" ||
    !tag.startsWith("v") ||
    !Array.isArray(release.assets)
  )
    throw Error("Invalid release");
  const version = tag.slice(1);
  checkProgress(version, "0.1.1");
  const name = "skindex-avatar-drawer-" + tag + "-chromium.zip";
  const asset = only(release.assets.map(object), name);
  if (
    typeof asset.digest !== "string" ||
    !/^sha256:[0-9a-f]{64}$/.test(asset.digest)
  )
    throw Error("Missing package digest");
  const sha256 = asset.digest.slice(7),
    assetId = positive(asset.id);
  const tagSha = object(await get("commits/refs/tags/" + tag)).sha;
  if (typeof tagSha !== "string" || !/^[0-9a-f]{40}$/.test(tagSha))
    throw Error("Missing tag commit");
  const edgeRun = async () => {
    const { run, sha, attempt } = verifiedRun(
      await get("actions/runs/" + edge),
      edge,
      "edge-update",
    );
    if (
      run.event !== "workflow_dispatch" ||
      run.head_branch !== "main" ||
      attempt !== 1 ||
      run.display_title !== "Edge store update for " + tag ||
      !["waiting", "in_progress"].includes(String(run.status)) ||
      run.conclusion !== null
    )
      throw Error("Expected a pending Edge upload review");
    return sha;
  };
  const workflowSha = await edgeRun();
  const submission = async () => {
    const pending = await get("actions/runs/" + edge + "/pending_deployments");
    if (!Array.isArray(pending) || pending.length !== 1)
      throw Error("Expected one pending deployment");
    const environment = object(object(pending[0]).environment);
    if (environment.name !== "edge-submit") throw Error("Expected edge-submit");
    return positive(environment.id);
  };
  const environment = await submission();
  const { run, sha, attempt } = verifiedRun(
    await get("actions/runs/" + artwork),
    artwork,
    "artwork",
  );
  if (
    run.status !== "completed" ||
    run.conclusion !== "success" ||
    !(
      (run.event === "release" && sha === tagSha) ||
      (run.event === "workflow_dispatch" && run.head_branch === "main")
    )
  )
    throw Error("Artwork source is not eligible");
  const edgeFiles = await archives(get, download, edge, workflowSha);
  const receipt = await edgeFiles("edge-receipt-" + edge + "-1", [
    "receipt.json",
  ]);
  const operationId = verifyUploadReceipt(
    JSON.parse(receipt.files.get("receipt.json")?.toString() ?? ""),
    {
      productId: product,
      releaseId,
      tag,
      tagSha,
      assetId,
      sha256,
      runId: edge,
      runAttempt: 1,
      workflowSha,
    },
  );
  const artFiles = await archives(get, download, artwork, sha);
  const suffix = [tag, tagSha, artwork, attempt].join("-");
  const report = await artFiles("store-report-" + suffix, [
    "manifest.json",
    "summary.md",
  ]);
  const manifest = object(
    JSON.parse(report.files.get("manifest.json")?.toString() ?? ""),
  );
  const source = artworkSource(manifest);
  const store = await artFiles(
    "store-" + suffix,
    storeSlots.map((s) => s.path),
  );
  if (
    manifest.schemaVersion !== 1 ||
    source.releaseId !== releaseId ||
    source.tag !== tag ||
    source.sha !== tagSha ||
    source.runId !== artwork ||
    source.runAttempt !== attempt ||
    source.artifactId !== store.id ||
    source.artifactSha256 !== store.sha256
  )
    throw Error("Mismatched artwork evidence");
  const expected = compareArtwork(store.files, baseline);
  if (!isDeepStrictEqual(manifest.files, expected))
    throw Error("Gallery or adopted baseline changed");
  const groups = object(baseline).sources;
  if (!Array.isArray(groups)) throw Error("Invalid baseline");
  const prior = groups.flatMap((group) => object(group).files).map(object);
  const files = expected.flatMap((f) => {
    if (f.locale === null || f.slot === null) return [];
    const bytes = store.files.get(f.path);
    if (!bytes) throw Error("Missing screenshot");
    const old = prior.find((row) => row.path === f.path)?.sha256;
    return [
      {
        ...f,
        locale: f.locale,
        slot: f.slot,
        bytes,
        adoptedSha256: typeof old === "string" ? old : undefined,
      },
    ];
  });
  async function recheck() {
    const current = object(await get("releases/latest"));
    if (
      current.id !== releaseId ||
      current.tag_name !== tag ||
      current.immutable !== true ||
      current.draft !== false ||
      current.prerelease !== false ||
      !current.published_at ||
      !Array.isArray(current.assets)
    )
      throw Error("Release changed");
    const latest = only(current.assets.map(object), name);
    if (
      latest.id !== assetId ||
      latest.digest !== asset.digest ||
      latest.state !== "uploaded" ||
      (await edgeRun()) !== workflowSha ||
      (await submission()) !== environment ||
      verifiedRun(await get("actions/runs/" + artwork), artwork, "artwork")
        .attempt !== attempt
    )
      throw Error("Review is stale");
  }
  await recheck();
  return {
    version,
    productId: product,
    files,
    sha256,
    tagSha,
    operationId,
    recheck,
    environment,
    manifestDigest: report.sha256,
    tile: expected.find((f) => f.locale === null)?.status,
  };
}
