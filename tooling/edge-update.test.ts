import { createHash } from "node:crypto";
import { readFileSync } from "node:fs";
import { expect, it, vi } from "vitest";
import { parse } from "yaml";
import { updateEdge } from "./edge-update.ts";
import { buildFixture } from "./fixtures/release-source.ts";

const sha = (data: string) => createHash("sha256").update(data).digest("hex");
const zip = "verified package",
  tag = "v1.2.3",
  hash = sha(zip);
const chromium = `skindex-avatar-drawer-${tag}-chromium.zip`;
const firefox = chromium.replace("chromium", "firefox");
const sums = `${hash}  ${chromium}\n${sha("firefox")}  ${firefox}\n`;
const tagSha = "a".repeat(40);
const env = {
  GITHUB_SHA: "b".repeat(40),
  GITHUB_REPOSITORY: "Cirnouo/skindex-avatar-drawer",
  GITHUB_WORKFLOW_REF:
    "Cirnouo/skindex-avatar-drawer/.github/workflows/edge-update.yml@refs/heads/main",
  GITHUB_RUN_ID: "42",
  GITHUB_RUN_ATTEMPT: "1",
  GITHUB_EVENT_NAME: "workflow_dispatch",
  GITHUB_REF: "refs/heads/main",
  EDGE_TAG: tag,
  EDGE_SHA256: hash,
  EDGE_CLIENT_ID: "test-client",
  EDGE_API_KEY: "test-secret",
  GH_TOKEN: "test-github",
};
function fixture() {
  const build = buildFixture(tagSha, hash, sha("firefox"));
  const ref = {
    ref: `refs/tags/${tag}`,
    object: { type: "commit", sha: tagSha },
  };
  const annotation = { tag, sha: "c".repeat(40), object: ref.object };
  const release = {
    id: 301,
    immutable: true,
    draft: false,
    prerelease: false,
    published_at: "2026-05-04T04:00:00Z",
    tag_name: tag,
    assets: [
      [chromium, zip],
      [firefox, "firefox"],
      ["SHA256SUMS.txt", sums],
    ].map(([name, data], i) => ({
      id: i + 1,
      name,
      size: data?.length,
      state: "uploaded",
      digest: `sha256:${sha(data ?? "")}`,
    })),
  };
  const config = {
    approved: true,
    environment: "edge-submit",
    pending: 0,
    status: "Succeeded",
    location: "ab12-3456",
    body: zip,
    checksum: sums,
    post: 202,
    redirect: "",
    pollId: "ab12-3456",
  };
  const posts: string[] = [];
  const request = vi.fn(async (url: string, init: RequestInit) => {
    const hdr = new Headers(init.headers);
    expect(init.redirect).toBe(
      url.includes("/releases/assets/") ? "manual" : "error",
    );
    if (url.startsWith("https://release-assets.githubusercontent.com/")) {
      expect(hdr.has("authorization")).toBe(false);
      return new Response(config.body);
    }
    if (
      url.startsWith(
        "https://api.github.com/repos/Cirnouo/skindex-avatar-drawer/",
      )
    ) {
      expect(hdr.get("authorization")).toBe("Bearer test-github");
      if (url.endsWith("/releases/latest")) return Response.json(release);
      if (url.endsWith("/releases/assets/1"))
        return config.redirect
          ? new Response(null, {
              status: 302,
              headers: { location: config.redirect },
            })
          : new Response(config.body);
      if (url.endsWith("/releases/assets/3"))
        return new Response(config.checksum);
      if (url.endsWith("/actions/runs/42/approvals"))
        return Response.json([
          {
            state: config.approved ? "approved" : "rejected",
            environments: [{ name: config.environment }],
          },
        ]);
      if (url.endsWith(`/git/ref/tags/${tag}`)) return Response.json(ref);
      if (url.endsWith(`/git/tags/${annotation.sha}`))
        return Response.json(annotation);
      const path = url.split(`/repos/${env.GITHUB_REPOSITORY}/`)[1] ?? "";
      return Response.json(await build.get(path));
    }
    expect(url).toMatch(
      /^https:\/\/api\.addons\.microsoftedge\.microsoft\.com\/v1\/products\/bf4b3b91-e17b-4a09-9c37-39d6ea54b108\/submissions/,
    );
    expect(hdr.get("Authorization")).toBe("ApiKey test-secret");
    expect(hdr.get("X-ClientID")).toBe("test-client");
    if (init.method === "POST") {
      posts.push(url);
      if (url.endsWith("/draft/package")) {
        expect(hdr.get("content-type")).toBe("application/zip");
        expect(Buffer.from(init.body as Uint8Array).toString()).toBe(zip);
      } else {
        expect(url.endsWith("/submissions")).toBe(true);
        expect(hdr.get("content-type")).toBe("application/json");
        expect(JSON.parse(String(init.body))).toEqual({
          notes: expect.stringContaining(`Skindex Avatar Drawer ${tag}.`),
        });
      }
      return new Response(null, {
        status: config.post,
        headers: { location: config.location },
      });
    }
    expect(url).toBe(`${posts[0]}/operations/ab12-3456`);
    expect(init.method ?? "GET").toBe("GET");
    if (config.pending > 0) {
      config.pending--;
      return Response.json({ id: config.pollId, status: "InProgress" });
    }
    return Response.json({ id: config.pollId, status: config.status });
  });
  const run = (phase: "upload" | "submit" = "upload", overrides = {}) =>
    updateEdge(phase, { ...env, ...overrides }, request, async () => {});
  return { release, config, request, posts, run, ref, annotation, build };
}
it("checks the annotated release tag and its main push after main advances", async () => {
  const s = fixture();
  s.ref.object = { type: "tag", sha: s.annotation.sha };
  await s.run();
  const paths = s.request.mock.calls.map(([url]) => url);
  expect(paths).toContainEqual(
    expect.stringContaining(`git/tags/${s.annotation.sha}`),
  );
  for (const file of ["ci.yml", "codeql.yml"])
    expect(paths).toContainEqual(
      expect.stringContaining(
        `workflows/${file}/runs?event=push&branch=main&head_sha=${tagSha}`,
      ),
    );
  expect(paths.some((url) => url.includes("git/ref/heads/main"))).toBe(false);
  expect(s.posts).toHaveLength(1);
});
it.each([
  "ref",
  "annotation",
  "target",
  "commit",
  "branch",
  "origin",
  "CodeQL",
  "expired",
  "missing",
])(
  "refuses invalid published provenance before upload or submission (%s)",
  async (reason) => {
    for (const phase of ["upload", "submit"] as const) {
      const s = fixture();
      switch (reason) {
        case "ref":
          s.ref.ref = "refs/tags/v2.0.0";
          break;
        case "annotation":
          s.ref.object = { type: "tag", sha: s.annotation.sha };
          s.annotation.tag = "v2.0.0";
          break;
        case "target":
          s.ref.object.type = "tree";
          break;
        case "commit":
          s.ref.object.sha = env.GITHUB_SHA;
          break;
        case "branch":
          s.build.run.head_branch = "topic";
          break;
        case "origin":
          s.build.run.head_repository = { full_name: "fork/project", id: 99 };
          break;
        case "CodeQL":
          s.build.qlJobs.pop();
          break;
        case "expired":
          for (const file of s.build.artifacts) file.expired = true;
          break;
        case "missing":
          s.build.artifacts.pop();
          break;
      }
      await expect(s.run(phase)).rejects.toThrow();
      expect(s.posts).toEqual([]);
    }
  },
);
it.each(["chrome", "edge", "firefox"])(
  "refuses a different inner %s ZIP even when the release hashes agree",
  async (browser) => {
    const s = fixture();
    for (const file of s.build.artifacts)
      if (file.name.startsWith(`${browser}-`))
        file.name = file.name.slice(0, -64) + sha("different build");
    await expect(s.run()).rejects.toThrow();
    expect(s.posts).toEqual([]);
  },
);
it("downloads the verified Chromium release without forwarding credentials to the CDN", async () => {
  const s = fixture();
  s.config.redirect = "https://release-assets.githubusercontent.com/test";
  await s.run();
  expect(s.posts).toHaveLength(1);
  expect(s.posts[0]).toMatch(/draft\/package$/);
});
it("requires approval for the submit environment in this run", async () => {
  const s = fixture();
  s.config.approved = false;
  await expect(s.run("submit")).rejects.toThrow(/approval/i);
  expect(s.posts).toHaveLength(0);
  s.config.approved = true;
  s.config.environment = "edge-upload";
  await expect(s.run("submit")).rejects.toThrow(/approval/i);
  expect(s.posts).toHaveLength(0);
  s.config.environment = "edge-submit";
  s.config.pending = 1;
  await s.run("submit");
  expect(s.posts).toHaveLength(1);
  expect(s.posts[0]).toMatch(/submissions$/);
});
it("checks the reviewed digest before allowing a package upload", async () => {
  const s = fixture();
  await expect(
    s.run("upload", { EDGE_SHA256: sha("another valid ZIP") }),
  ).rejects.toThrow(/digest/);
  expect(s.posts).toHaveLength(0);
});
it.each([
  { GITHUB_WORKFLOW_REF: "other" },
  { GITHUB_REF: "refs/heads/topic" },
  { GITHUB_RUN_ATTEMPT: "2" },
  { GITHUB_EVENT_NAME: "push" },
  { GITHUB_REPOSITORY: "fork/project" },
  { EDGE_TAG: "v1.2.3-rc" },
  { EDGE_TAG: "v0.0.0" },
  { EDGE_TAG: "v1.0.65536" },
  { EDGE_SHA256: "123" },
  { EDGE_API_KEY: "" },
])("rejects unsafe input %j", async (overrides) => {
  const s = fixture();
  await expect(s.run("upload", overrides)).rejects.toThrow();
  expect(s.request).not.toHaveBeenCalled();
});
it.each([
  { id: 0 },
  { immutable: false },
  { draft: true },
  { prerelease: true },
  { tag_name: "v1.2.2" },
  { assets: [] },
])("rejects invalid releases %j", async (change) => {
  const s = fixture();
  Object.assign(s.release, change);
  await expect(s.run()).rejects.toThrow();
  expect(s.posts).toHaveLength(0);
});
it.each([
  { body: "tampered package" },
  { checksum: "tampered" },
  { redirect: "https://example.com/file" },
])("fails before upload %j", async (change) => {
  const s = fixture();
  Object.assign(s.config, change);
  await expect(s.run()).rejects.toThrow();
  expect(s.posts).toHaveLength(0);
});
it.each([
  { post: 503 },
  { location: "https://example.com/" },
  { status: "Failed" },
  { status: "Unknown" },
  { pollId: "bad" },
  { status: "InProgress" },
])("never repeats a write on uncertain responses %j", async (change) => {
  const s = fixture();
  Object.assign(s.config, change);
  await expect(s.run()).rejects.toThrow();
  expect(s.posts).toHaveLength(1);
});
it("limits Edge updates to a manually started run on main and separates submission", () => {
  const wf = parse(readFileSync(".github/workflows/edge-update.yml", "utf8"));
  expect(Object.keys(wf.on)).toEqual(["workflow_dispatch"]);
  expect(wf.permissions).toEqual({ contents: "read", actions: "read" });
  expect(wf.concurrency).toEqual({
    group: "edge-store-update",
    "cancel-in-progress": false,
  });
  expect(wf.jobs.submit.needs).toBe("upload");
  for (const phase of ["upload", "submit"]) {
    const job = wf.jobs[phase];
    expect(job.environment).toBe(`edge-${phase}`);
    expect(job.if).toContain("refs/heads/main");
    expect(job.steps[0].with["persist-credentials"]).toBe(false);
    expect(job.steps.at(-1).run).toBe(`mise run store:edge ${phase}`);
    expect(JSON.stringify(job.steps.slice(0, -1))).not.toContain("secrets.");
  }
});
