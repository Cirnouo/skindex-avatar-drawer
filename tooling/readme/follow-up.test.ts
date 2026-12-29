import { createHash } from "node:crypto";
import { readFileSync } from "node:fs";
import { expect, it } from "vitest";
import { parse } from "yaml";
import { LOCALES } from "../../src/shared/constants.ts";
import { canonicalZip } from "../package.ts";
import { repository } from "../release-source.ts";
import { assetNames } from "./assets.ts";
import {
  checkReadmes,
  formatReport,
  publishReport,
  reportExit,
} from "./follow-up.ts";

const tag = "v7.8.9";
const sha = "a".repeat(40);
const main = "b".repeat(40);
const source = { id: 10, full_name: repository };
const archive = await canonicalZip(
  assetNames.map((name) => [name, Buffer.from(name)]),
);
const release = {
  tag_name: tag,
  id: 100,
  immutable: true,
  draft: false,
  prerelease: false,
  published_at: "2026-01-02T00:00:00Z",
  assets: [
    "SHA256SUMS.txt",
    ...["chromium", "firefox"].map(
      (browser) => `skindex-avatar-drawer-${tag}-${browser}.zip`,
    ),
  ].map((name) => ({
    name,
    state: "uploaded",
    size: 123,
    browser_download_url: `https://github.com/${repository}/releases/download/${tag}/${name}`,
  })),
};

function fixture() {
  const files = new Map(
    assetNames.map((name) => [`docs/assets/${name}`, Buffer.from(name)]),
  );
  for (const locale of LOCALES) {
    const file = locale === "en" ? "README.md" : `.github/README.${locale}.md`;
    files.set(
      file,
      Buffer.from(
        readFileSync(file, "utf8").replaceAll(/v\d+\.\d+\.\d+/g, tag),
      ),
    );
  }
  const art = {
    id: 20,
    head_sha: sha,
    path: ".github/workflows/artwork.yml",
    run_attempt: 2,
    run_number: 5,
    status: "completed",
    conclusion: "success",
    event: "release",
    head_branch: tag,
    repository: source,
    head_repository: source,
  };
  const edge = {
    ...art,
    id: 22,
    event: "workflow_dispatch",
    head_branch: "main",
    head_sha: main,
    path: ".github/workflows/edge-update.yml",
    run_attempt: 1,
    display_title: `Edge store update for ${tag}`,
  };
  const artifact = {
    name: `readme-${tag}-${sha}-20-2`,
    id: 88,
    expired: false,
    workflow_run: { id: 20, head_sha: sha },
    digest: `sha256:${createHash("sha256").update(archive).digest("hex")}`,
  };
  const latest = structuredClone(release);
  const get = async (path: string) => {
    const route = path.split("?")[0];
    switch (route) {
      case "releases/latest":
        return latest;
      case `commits/refs/tags/${tag}`:
        return { sha };
      case "actions/workflows/artwork.yml/runs":
        return { workflow_runs: [art] };
      case "actions/workflows/edge-update.yml/runs":
        return { workflow_runs: [edge] };
      case "actions/runs/20/artifacts":
        return { artifacts: [artifact] };
      default:
        throw Error(`Unexpected request ${path}`);
    }
  };
  const check = () =>
    checkReadmes(
      get,
      async (id) => {
        expect(id).toBe(88);
        return archive;
      },
      (file) => files.get(file),
    );
  return { art, edge, artifact, files, latest, check };
}

it("checks the latest release independently of the checkout version and verifies all images", async () => {
  const { check } = fixture();
  const result = await check();
  expect(result).toMatchObject({
    tag,
    links: [],
    images: [],
    submitted: true,
    run: 20,
  });
  expect(reportExit(result)).toBe(0);
  expect(formatReport(result)).toContain("104");
  expect(formatReport(result)).toContain("/actions/runs/20/attempts/2");
});

it("warns on artwork-only drift in Actions and returns nonzero for a local check", async () => {
  const { files, check } = fixture();
  files.delete("docs/assets/ru/hero-dark.webp");
  const result = await check();
  const summaries: string[] = [];
  const local = publishReport(result);
  const action = publishReport(result, (body) => summaries.push(body));
  expect(local.exit).toBe(1);
  expect(local.output).not.toContain("::warning::");
  expect(action.exit).toBe(0);
  expect(action.output).toContain("::warning::");
  expect(summaries).toEqual([formatReport(result)]);
  expect(summaries[0]).toContain("ru/hero-dark.webp");
  expect(summaries[0]).toContain("github-actions[bot]");
  expect(summaries[0]).toContain("Approve workflows to run");
  expect(summaries[0]).not.toContain("open a locally signed");
});

it("distinguishes unavailable Edge evidence from a release with no submission", async () => {
  const { edge, check } = fixture();
  edge.head_repository = { ...source, full_name: "other/repo" };
  const result = await check();
  expect(result.submitted).toBeUndefined();
  expect(result.images).toEqual([]);
  const summary: string[] = [];
  expect(publishReport(result, (body) => summary.push(body)).exit).toBe(2);
  expect(summary[0]).toContain("Edge submission unverified");
  expect(summary[0]).not.toContain("No successful Edge");
});

it("catches six consistently stale pages even after Edge submission", async () => {
  const { files, check } = fixture();
  for (const [name, data] of files) {
    if (name.endsWith(".md"))
      files.set(name, Buffer.from(data.toString().replaceAll(tag, "v1.2.3")));
  }
  const result = await check();
  expect(result.links).toHaveLength(6);
  expect(formatReport(result)).toContain("Edge submitted");
  expect(formatReport(result)).toContain("README.md");
  expect(reportExit(result)).toBe(1);
});

it("identifies partial links, shared images and a missing local file without misreporting an older Edge run", async () => {
  const { files, edge, check } = fixture();
  const ja = ".github/README.ja.md";
  files.set(
    ja,
    Buffer.from(files.get(ja)?.toString().replace(tag, "v1.2.3") ?? ""),
  );
  files.delete("docs/assets/ko/hero-dark.webp");
  files.set("docs/assets/open-light.webp", Buffer.from("old"));
  edge.display_title = "Edge store update for v1.2.3";
  const result = await check();
  expect(result.links).toEqual([ja]);
  expect(result.images?.sort()).toEqual([
    "ko/hero-dark.webp",
    "open-light.webp",
  ]);
  expect(result.submitted).toBe(false);
  expect(reportExit(result)).toBe(1);
});

it("accepts an exact-tag recovery rendered on a different main commit", async () => {
  const { art, artifact, check } = fixture();
  Object.assign(art, {
    event: "workflow_dispatch",
    head_branch: "main",
    head_sha: main,
  });
  artifact.workflow_run.head_sha = main;
  expect(reportExit(await check())).toBe(0);
});

it.each([
  "expired",
  "attempt",
  "digest",
  "upstream",
  "failed",
  "tag",
  "origin",
])(
  "keeps link diagnostics when %s prevents artwork verification",
  async (reason) => {
    const { files, art, artifact, check } = fixture();
    files.delete("README.md");
    if (reason === "expired") artifact.expired = true;
    if (reason === "attempt") art.run_attempt++;
    if (reason === "digest") artifact.digest = `sha256:${"0".repeat(64)}`;
    if (reason === "upstream")
      art.head_repository = { ...source, full_name: "other/repo" };
    if (reason === "failed") art.conclusion = "failure";
    if (reason === "tag") artifact.name = artifact.name.replace(tag, "v9.9.9");
    if (reason === "origin") artifact.workflow_run.id++;
    const result = await check();
    expect(result.links).toEqual(["README.md"]);
    expect(result.images).toBeUndefined();
    expect(reportExit(result)).toBe(2);
    expect(formatReport(result)).toContain("unverified");
  },
);

it("refuses a draft or incomplete stable release", async () => {
  const f = fixture();
  f.latest.draft = true;
  await expect(f.check()).rejects.toThrow();
  f.latest.draft = false;
  f.latest.assets.pop();
  await expect(f.check()).rejects.toThrow();
});

it("rechecks main in a separate read-only workflow after artwork, Edge and README merges", () => {
  const wf = parse(
    readFileSync(".github/workflows/readme-follow-up.yml", "utf8"),
  );
  expect(wf.permissions).toEqual({ actions: "read", contents: "read" });
  expect(wf.on.workflow_run).toEqual({
    workflows: ["Release artwork", "Edge store update"],
    types: ["completed"],
  });
  expect(wf.on.push.branches).toEqual(["main"]);
  expect(wf.on.push.paths).toEqual(
    expect.arrayContaining([
      "README.md",
      ".github/README.*.md",
      "docs/assets/**",
    ]),
  );
  expect(wf.on).toHaveProperty("workflow_dispatch");
  const job = wf.jobs.check;
  expect(job.if).toContain(
    "github.event.workflow_run.head_repository.full_name == github.repository",
  );
  expect(job.steps[0].with).toEqual({
    ref: "refs/heads/main",
    "persist-credentials": false,
  });
  expect(job.steps.at(-1).run).toBe("mise run tools:readme:check --report");
  expect(JSON.stringify(wf)).not.toContain("secrets.");
});
