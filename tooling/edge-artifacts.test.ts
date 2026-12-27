import { createHash } from "node:crypto";
import { expect, it } from "vitest";
import { png } from "../e2e/fixtures/png.ts";
import { prepareScreenshots, readArchive } from "./edge-artifacts.ts";
import { canonicalZip } from "./package.ts";
import { storeSlots } from "./readme/assets.ts";
import { compareArtwork } from "./readme/store-manifest.ts";
import { repository } from "./release-source.ts";

const baseline = { schemaVersion: 1, sources: [] };
const hash = (bytes: Buffer) =>
  createHash("sha256").update(bytes).digest("hex");
const tag = "v1.2.3",
  sha = "a".repeat(40),
  main = "b".repeat(40),
  zipHash = "c".repeat(64);
const screen = png({ width: 1280, height: 800 });
const images = new Map(
  storeSlots.map((s) => [
    s.path,
    s.locale ? screen : png({ width: 440, height: 280 }),
  ]),
);
const packageBytes = await canonicalZip([...images]);
const manifest = {
  schemaVersion: 1,
  releaseId: 12,
  tag,
  sha,
  runId: 21,
  runAttempt: 2,
  artifactId: 31,
  artifactSha256: hash(packageBytes),
  files: compareArtwork(images, baseline),
};
const receipt = {
  productId: "bf4b3b91-e17b-4a09-9c37-39d6ea54b108",
  releaseId: 12,
  tag,
  tagSha: sha,
  assetId: 53,
  sha256: zipHash,
  runId: 24,
  runAttempt: 1,
  workflowSha: main,
  operationId: "ab12-3456",
  status: "Succeeded",
};

it("never extracts untrusted archive paths or accepts damaged data", async () => {
  const name = "receipt.json";
  const zip = await canonicalZip([[name, Buffer.from("ok")]]);
  expect(readArchive(zip, [name]).get(name)?.toString()).toBe("ok");
  for (const path of ["../receipt.json", "extra", "/receipt.json", "a\\b"]) {
    const bad = await canonicalZip([[path, Buffer.from("bad")]]);
    expect(() => readArchive(bad, [name])).toThrow();
  }
  const corrupt = Buffer.from(zip);
  corrupt[30 + name.length] = 0xff;
  expect(() => readArchive(corrupt, [name])).toThrow();
  expect(() => readArchive(zip.subarray(1), [name])).toThrow();
});
async function fixture() {
  const archive = new Map([
    [31, packageBytes],
    [
      32,
      await canonicalZip([
        ["manifest.json", Buffer.from(JSON.stringify(manifest))],
        ["summary.md", Buffer.from("summary")],
      ]),
    ],
    [
      33,
      await canonicalZip([
        ["receipt.json", Buffer.from(JSON.stringify(receipt))],
      ]),
    ],
  ]);
  const source = { full_name: repository, id: 7 };
  const make = (
    id: number,
    file: string,
    head_sha: string,
    run_attempt: number,
  ) => ({
    id,
    head_sha,
    run_attempt,
    repository: source,
    head_repository: source,
    path: ".github/workflows/" + file + ".yml",
    event: "workflow_dispatch",
    head_branch: "main",
    status: "completed",
    conclusion: "success",
  });
  const artwork = make(21, "artwork", main, 2);
  const edge = {
    ...make(24, "edge-update", main, 1),
    status: "waiting",
    conclusion: null,
    display_title: "Edge store update for " + tag,
  };
  const release = {
    immutable: true,
    id: 12,
    tag_name: tag,
    published_at: "2026-03-04",
    draft: false,
    prerelease: false,
    assets: [
      {
        name: "skindex-avatar-drawer-" + tag + "-chromium.zip",
        digest: "sha256:" + zipHash,
        state: "uploaded",
        id: 53,
      },
    ],
  };
  const config = { waiting: true, wrongReceipt: false };
  const suffix = tag + "-" + sha + "-21-2";
  const artifact = (id: number, name: string, run: number) => ({
    id,
    name,
    expired: false,
    digest: "sha256:" + hash(archive.get(id) ?? Buffer.alloc(0)),
    workflow_run: { id: run, head_sha: main },
  });
  const art = [
    artifact(31, "store-" + suffix, 21),
    artifact(32, "store-report-" + suffix, 21),
  ];
  const edgeArtifacts = [artifact(33, "edge-receipt-24-1", 24)];
  const get = async (path: string) => {
    switch (path.split("?")[0]) {
      case "releases/latest":
        return release;
      case "commits/refs/tags/" + tag:
        return { sha };
      case "actions/runs/24":
        return edge;
      case "actions/runs/21":
        return artwork;
      case "actions/runs/24/pending_deployments":
        return config.waiting
          ? [{ environment: { name: "edge-submit", id: 97 } }]
          : [];
      case "actions/runs/24/artifacts":
        return { artifacts: edgeArtifacts };
      case "actions/runs/21/artifacts":
        return { artifacts: art };
      default:
        throw Error("Unexpected read: " + path);
    }
  };
  const run = () =>
    prepareScreenshots(
      { edge: 24, artwork: 21 },
      get,
      async (id: number) => archive.get(id) ?? Buffer.alloc(0),
      baseline,
    );
  return { run, config, art, edge, archive, release, artwork, edgeArtifacts };
}
it("never treats acceptance as the receipt authorizing screenshot review", async () => {
  const f = await fixture();
  const bytes = Buffer.from(JSON.stringify({ ...receipt, status: "Accepted" }));
  const provisional = await canonicalZip([["accepted.json", bytes]]);
  f.archive.set(34, provisional);
  const first = f.edgeArtifacts[0];
  if (!first) throw Error("Missing fixture");
  f.edgeArtifacts.push({
    ...first,
    name: "edge-accepted-24-1",
    id: 34,
    digest: "sha256:" + hash(provisional),
  });
  expect((await f.run()).operationId).toBe(receipt.operationId);
  const forged = await canonicalZip([["receipt.json", bytes]]);
  f.archive.set(33, forged);
  first.digest = "sha256:" + hash(forged);
  await expect(f.run()).rejects.toThrow(/upload evidence/);
});
it("binds the exact two runs and checks waiting status again", async () => {
  const f = await fixture();
  const plan = await f.run();
  expect(plan.files).toHaveLength(24);
  expect(plan.version).toBe("1.2.3");
  expect(plan.files[0]?.status).toBe("unverified");
  f.config.waiting = false;
  await expect(plan.recheck()).rejects.toThrow();
});
it.each([
  "expired",
  "damaged",
  "rerun",
  "repo",
  "version",
  "premature",
  "duplicate",
  "differentTag",
  "receipt",
] as const)("refuses %s evidence", async (failure) => {
  const f = await fixture();
  switch (failure) {
    case "expired":
      for (const a of f.art) a.expired = true;
      break;
    case "damaged":
      f.archive.set(31, Buffer.from("bad"));
      break;
    case "rerun":
      f.edge.run_attempt = 2;
      break;
    case "repo":
      f.edge.head_repository.full_name = "not/upstream";
      break;
    case "version":
      f.release.id = 33;
      break;
    case "premature":
      f.config.waiting = false;
      break;
    case "duplicate":
      f.art.push(...f.art);
      break;
    case "differentTag":
      f.artwork.event = "release";
      break;
    case "receipt":
      f.archive.set(33, packageBytes);
      break;
  }
  await expect(f.run()).rejects.toThrow();
});
