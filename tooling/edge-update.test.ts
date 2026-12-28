import { spawnSync } from "node:child_process";
import { createHash } from "node:crypto";
import {
  existsSync,
  mkdirSync,
  mkdtempSync,
  readFileSync,
  rmSync,
  writeFileSync,
} from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { expect, it, onTestFinished, vi } from "vitest";
import { parse } from "yaml";
import { updateEdge } from "./edge-update.ts";
import { buildFixture } from "./fixtures/release-source.ts";
import { expression } from "./fixtures/workflow.ts";
import { canonicalZip } from "./package.ts";

const sha = (data: string) => createHash("sha256").update(data).digest("hex");
const zip = "verified package",
  tag = "v1.2.3",
  hash = sha(zip);
const chromium = `skindex-avatar-drawer-${tag}-chromium.zip`;
const firefox = chromium.replace("chromium", "firefox");
const sums = `${hash}  ${chromium}\n${sha("firefox")}  ${firefox}\n`;
const tagSha = "a".repeat(40);
const env = {
  GITHUB_ACTIONS: "true",
  GITHUB_REPOSITORY_ID: "8",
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
function fixture(runId = 42) {
  const root = mkdtempSync(join(tmpdir(), "edge-fixture-"));
  onTestFinished(() => rmSync(root, { recursive: true, force: true }));
  const files = {
    RUNNER_TEMP: root,
    GITHUB_OUTPUT: join(root, "output"),
    GITHUB_STEP_SUMMARY: join(root, "summary"),
  };
  const receiptPath = join(root, "edge-receipt", "receipt.json");
  const receipt = {
    productId: "bf4b3b91-e17b-4a09-9c37-39d6ea54b108",
    releaseId: 301,
    tag,
    tagSha,
    assetId: 1,
    sha256: hash,
    runId: 42,
    runAttempt: 1,
    workflowSha: env.GITHUB_SHA,
    operationId: "ab12-3456",
    status: "Succeeded",
  };
  const current = {
    id: 42,
    run_attempt: 1,
    path: ".github/workflows/edge-update.yml",
    repository: { id: 8, full_name: env.GITHUB_REPOSITORY },
    head_repository: { id: 8, full_name: env.GITHUB_REPOSITORY },
    head_sha: env.GITHUB_SHA,
    head_branch: "main",
    event: "workflow_dispatch",
    status: "in_progress",
    conclusion: null,
    actor: { id: 17 },
  };
  const rule = {
    type: "required_reviewers",
    prevent_self_review: false,
    reviewers: [{ type: "User", reviewer: { id: 17, type: "User" } }],
  };
  const environment = {
    id: 72,
    name: "edge-submit",
    protection_rules: [rule],
  };
  const review = {
    state: "approved",
    user: { id: 17, type: "User" },
    environments: [{ id: 72, name: "edge-submit" }],
  };
  const history = [review];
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
    missing: false,
    superseded: false,
    cancelledDuringReview: false,
    timeout: false,
    uploadStatus: "Succeeded",
    pending: 0,
    status: "Succeeded",
    location: "ab12-3456",
    body: zip,
    checksum: sums,
    post: 202,
    readStatus: 200,
    retryAfter: "6",
    redirect: "",
    pollId: "ab12-3456",
  };
  let latest = 0;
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
      if (url.endsWith("/releases/latest"))
        return Response.json(
          ++latest > 1 && config.superseded
            ? { ...release, id: 302, tag_name: "v2.0.0" }
            : release,
        );
      if (url.endsWith("/releases/assets/1"))
        return config.redirect
          ? new Response(null, {
              status: 302,
              headers: { location: config.redirect },
            })
          : new Response(config.body);
      if (url.endsWith("/releases/assets/3"))
        return new Response(config.checksum);
      if (url.endsWith(`/actions/runs/${runId}`)) return Response.json(current);
      if (url.endsWith("/environments/edge-submit"))
        return Response.json(environment);
      if (url.endsWith("/actions/runs/42/approvals"))
        return Response.json(history);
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
      if (config.timeout) throw new Error("response lost");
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
    if (
      !posts[0]?.endsWith("/draft/package") &&
      url.includes("/draft/package/operations/")
    ) {
      if (config.cancelledDuringReview) current.status = "completed";
      expect(url).toMatch(/\/draft\/package\/operations\/ab12-3456$/);
      return Response.json(
        { id: receipt.operationId, status: config.uploadStatus },
        { status: config.readStatus },
      );
    }
    expect(url).toBe(`${posts[0]}/operations/ab12-3456`);
    expect(init.method ?? "GET").toBe("GET");
    if (config.pending > 0) {
      config.pending--;
      return Response.json(
        { id: config.pollId, status: "InProgress" },
        {
          status: config.readStatus,
          headers: { "retry-after": config.retryAfter },
        },
      );
    }
    return Response.json(
      {
        id: config.pollId,
        status: config.status,
        message: "private vendor message",
      },
      { status: config.readStatus },
    );
  });
  const acceptedPath = join(root, "edge-accepted", "accepted.json");
  const delays: number[] = [];
  const run = async (
    phase: "upload" | "submit" | "start" | "confirm" = "upload",
    overrides: NodeJS.ProcessEnv = {},
  ) => {
    const body = JSON.stringify(receipt);
    if (phase === "submit" && !config.missing && !existsSync(receiptPath)) {
      mkdirSync(join(root, "edge-receipt"), { recursive: true });
      writeFileSync(receiptPath, body);
    }
    const invoke = (step: "upload" | "confirm" | "submit") =>
      updateEdge(
        step,
        {
          ...env,
          ...files,
          GITHUB_JOB: step === "confirm" ? "upload" : step,
          EDGE_RECEIPT_SHA256: step === "submit" ? sha(body) : undefined,
          ...(step === "upload"
            ? { GITHUB_OUTPUT: join(root, "start-output") }
            : {}),
          ...(step === "confirm" && !overrides.EDGE_RECOVER_FROM_RUN
            ? {
                EDGE_ACCEPTED_SHA256: readFileSync(
                  join(root, "start-output"),
                  "utf8",
                )
                  .trim()
                  .split("=")[1],
              }
            : {}),
          ...overrides,
        },
        request,
        async (ms) => {
          delays.push(ms);
        },
      );
    if (phase === "submit" || phase === "confirm") return invoke(phase);
    await invoke("upload");
    if (phase === "upload") await invoke("confirm");
  };
  return {
    delays,
    acceptedPath,
    release,
    config,
    request,
    posts,
    run,
    ref,
    annotation,
    build,
    files,
    receiptPath,
    receipt,
    current,
    environment,
    rule,
    review,
    history,
  };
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
  s.review.state = "rejected";
  await expect(s.run("submit")).rejects.toThrow(/approval/i);
  expect(s.posts).toHaveLength(0);
  s.review.state = "approved";
  s.review.environments = [{ id: 71, name: "edge-upload" }];
  await expect(s.run("submit")).rejects.toThrow(/approval/i);
  expect(s.posts).toHaveLength(0);
  s.review.environments = [{ id: 72, name: "edge-submit" }];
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
  { GITHUB_ACTIONS: "false" },
  { GITHUB_JOB: "submit" },
  { GITHUB_SHA: "bad" },
  { GITHUB_RUN_ID: "0" },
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
  { timeout: true },
  { post: 503 },
  { location: "https://example.com/" },
  { location: "test-secret", pollId: "test-secret" },
  { status: "Failed" },
  { status: "Unknown" },
  { pollId: "bad" },
  { status: "InProgress" },
])("never repeats a write on uncertain responses %j", async (change) => {
  const s = fixture();
  Object.assign(s.config, change);
  await expect(s.run()).rejects.toThrow();
  expect(s.posts).toHaveLength(1);
  expect(existsSync(s.receiptPath)).toBe(false);
  if (existsSync(s.files.GITHUB_STEP_SUMMARY))
    expect(readFileSync(s.files.GITHUB_STEP_SUMMARY, "utf8")).not.toMatch(
      /test-secret|test-client|test-github|https:/,
    );
});
it.each(["upload", "submit"] as const)(
  "does not repeat an ambiguous %s in the same job",
  async (phase) => {
    const s = fixture();
    s.config.timeout = true;
    await expect(s.run(phase)).rejects.toThrow();
    await expect(s.run(phase)).rejects.toThrow();
    expect(s.posts).toHaveLength(1);
  },
);
it("publishes only the confirmed upload identity and binds the file digest to the job output", async () => {
  const s = fixture();
  s.config.redirect =
    "https://release-assets.githubusercontent.com/test?signature=private";
  await s.run();
  const contents = readFileSync(s.receiptPath, "utf8");
  expect(JSON.parse(contents)).toEqual(s.receipt);
  expect(readFileSync(s.files.GITHUB_OUTPUT, "utf8")).toBe(
    `receipt_sha256=${sha(contents)}\n`,
  );
  expect(readFileSync(s.files.GITHUB_STEP_SUMMARY, "utf8")).not.toMatch(
    /test-secret|test-client|test-github|signature|private vendor/,
  );
});
it.each([
  { productId: "wrong" },
  { releaseId: 300 },
  { tag: "v1.2.2" },
  { tagSha: env.GITHUB_SHA },
  { assetId: 2 },
  { sha256: sha("different") },
  { runId: 41 },
  { runAttempt: 2 },
  { workflowSha: tagSha },
  { operationId: "https://example.com" },
  { status: "Failed" },
  { extra: "unexpected data" },
])(
  "rejects inconsistent upload evidence even with a matching file digest %j",
  async (change) => {
    const s = fixture();
    Object.assign(s.receipt, change);
    await expect(s.run("submit")).rejects.toThrow();
    expect(s.posts).toEqual([]);
  },
);
it.each(["missing", "digest", "operation", "superseded", "cancelled"])(
  "refuses submission after a failed final check (%s)",
  async (reason) => {
    const s = fixture();
    s.config.missing = reason === "missing";
    s.config.superseded = reason === "superseded";
    s.config.cancelledDuringReview = reason === "cancelled";
    if (reason === "operation") s.config.uploadStatus = "InProgress";
    await expect(
      s.run(
        "submit",
        reason === "digest"
          ? {
              EDGE_SOURCE_DIGEST: expression(
                "needs.upload.outputs.source_digest",
              ),
              EDGE_RECEIPT_SHA256: sha("wrong"),
            }
          : {},
      ),
    ).rejects.toThrow();
    expect(s.posts).toEqual([]);
  },
);
it.each([
  { id: 41 },
  { run_attempt: 2 },
  { head_sha: tagSha },
  { event: "push" },
  { head_branch: "topic" },
  { head_repository: { id: 9, full_name: "fork/project" } },
  { path: ".github/workflows/other.yml" },
  { status: "completed", conclusion: "cancelled" },
])("rejects an inactive or unrelated run %j", async (change) => {
  const s = fixture();
  Object.assign(s.current, change);
  await expect(s.run("submit")).rejects.toThrow();
  expect(s.posts).toEqual([]);
});
it.each([
  "missing",
  "rule",
  "environment",
  "reviewer",
  "team",
  "bot",
  "self",
  "conflict",
  "duplicate",
])("rejects an ineligible or ambiguous approval (%s)", async (reason) => {
  const s = fixture();
  switch (reason) {
    case "missing":
      s.history.pop();
      break;
    case "rule":
      s.environment.protection_rules.pop();
      break;
    case "environment":
      s.environment.id++;
      break;
    case "reviewer":
      s.review.user.id++;
      break;
    case "team":
      s.rule.reviewers = [{ type: "Team", reviewer: { id: 17, type: "Team" } }];
      break;
    case "bot":
      s.review.user.type = "Bot";
      break;
    case "self":
      s.rule.prevent_self_review = true;
      break;
    case "conflict":
      s.history.push({ ...s.review, state: "rejected" });
      break;
    case "duplicate":
      s.history.push(s.review);
      break;
  }
  await expect(s.run("submit")).rejects.toThrow();
  expect(s.posts).toEqual([]);
});
it("rechecks the successful upload and the exact run before the only submit attempt", async () => {
  const s = fixture();
  s.current.actor.id++;
  s.rule.prevent_self_review = true;
  s.config.timeout = true;
  await expect(s.run("submit")).rejects.toThrow();
  const paths = s.request.mock.calls.map(([url]) => url);
  expect(paths).toContainEqual(
    expect.stringContaining("/actions/runs/42/approvals"),
  );
  expect(paths).toContainEqual(
    expect.stringContaining("/draft/package/operations/ab12-3456"),
  );
  expect(paths.at(-1)).toMatch(/\/submissions$/);
  expect(s.posts).toHaveLength(1);
});
it("exits without exposing service errors or credentials", () => {
  const s = fixture();
  const mock =
    'globalThis.fetch = async () => { throw Error("signed.example/response?token=test-secret") }';
  const result = spawnSync(
    process.execPath,
    [
      "--import",
      `data:text/javascript,${encodeURIComponent(mock)}`,
      "tooling/edge-cli.ts",
      "upload",
    ],
    {
      encoding: "utf8",
      env: { ...env, ...s.files, GITHUB_JOB: "upload" },
    },
  );
  expect(result.status).toBe(1);
  expect(result.stderr).toContain("could not be confirmed");
  expect(result.stderr).toContain("stage=release-verification");
  expect(result.stderr + result.stdout).not.toMatch(
    /signed\.example|test-secret|test-github|test-client/,
  );
  expect(existsSync(s.receiptPath)).toBe(false);
});
it("records a sanitized stage for an ambiguous POST", async () => {
  const s = fixture();
  s.config.timeout = true;
  await expect(s.run()).rejects.toThrow();
  expect(s.posts).toHaveLength(1);
  const summary = readFileSync(s.files.GITHUB_STEP_SUMMARY, "utf8");
  expect(summary).toContain("stage=request");
  expect(summary).not.toMatch(
    /response lost|test-secret|test-client|test-github|https:/,
  );
});
it.each([
  [{ post: 503 }, "stage=request code=http http=503 attempts=0"],
  [
    { location: "https://example.org/test-secret" },
    "stage=acceptance code=invalid-location http=202 attempts=0",
  ],
  [{ status: "Failed" }, "stage=status code=failed http=200 attempts=1"],
  [{ pollId: "private" }, "stage=status code=id-mismatch http=200 attempts=1"],
  [
    { status: "unknown-private" },
    "stage=status code=unexpected-status http=200 attempts=1",
  ],
] as const)(
  "limits diagnostics to known stages and codes for %j",
  async (change, expected) => {
    const s = fixture();
    Object.assign(s.config, change);
    await expect(s.run()).rejects.toThrow();
    const summary = readFileSync(s.files.GITHUB_STEP_SUMMARY, "utf8");
    expect(summary).toContain(expected);
    expect(summary).not.toMatch(
      /private|example|test-secret|test-github|test-client/,
    );
    expect(s.posts).toHaveLength(1);
  },
);
it("keeps acceptance separate and recovers a transient status read without reposting", async () => {
  const s = fixture();
  const accepted = join(s.files.RUNNER_TEMP, "edge-accepted", "accepted.json");
  const original = s.request.getMockImplementation();
  let reads = 0;
  s.request.mockImplementation(async (url, init) => {
    if (url.includes("/draft/package/operations/")) {
      expect(JSON.parse(readFileSync(accepted, "utf8"))).toEqual({
        ...s.receipt,
        status: "Accepted",
      });
      expect(existsSync(s.receiptPath)).toBe(false);
      if (++reads === 1) return new Response("private", { status: 503 });
    }
    if (!original) throw Error("Missing fixture");
    return original(url, init);
  });
  await s.run();
  expect(reads).toBe(2);
  expect(s.posts).toHaveLength(1);
  expect(JSON.parse(readFileSync(s.receiptPath, "utf8"))).toEqual(s.receipt);
});
it.each([408, 429, 500, 502, 503, 504, "timeout"] as const)(
  "bounds transient status retries for %s",
  async (status) => {
    const s = fixture();
    const original = s.request.getMockImplementation();
    if (!original) throw Error("Missing fixture");
    s.request.mockImplementation(async (url, init) => {
      if (url.includes("/draft/package/operations/")) {
        if (status === "timeout")
          throw new DOMException("private", "TimeoutError");
        return new Response("private", { status });
      }
      return original(url, init);
    });
    await expect(s.run()).rejects.toThrow();
    expect(s.posts).toHaveLength(1);
    expect(s.delays).toEqual([6000, 1000, 2000, 4000, 8000]);
    expect(existsSync(s.receiptPath)).toBe(false);
    expect(readFileSync(s.files.GITHUB_STEP_SUMMARY, "utf8")).toMatch(
      /code=retry-limit .*attempts=5/,
    );
  },
);
it("confirms a matching 202 success on the first status read", async () => {
  const s = fixture();
  s.config.readStatus = 202;
  await s.run();
  expect(s.delays).toEqual([6000]);
  expect(s.posts).toHaveLength(1);
  expect(JSON.parse(readFileSync(s.receiptPath, "utf8"))).toEqual(s.receipt);
});
it("honors Retry-After only while the operation is in progress", async () => {
  const s = fixture();
  Object.assign(s.config, { readStatus: 202, pending: 5, retryAfter: "8" });
  await s.run();
  expect(s.delays).toEqual([6000, 8000, 8000, 8000, 8000, 8000]);
  expect(s.posts).toHaveLength(1);
});
it.each([
  [{ status: "Failed" }, "failed"],
  [{ status: "Unknown" }, "unexpected-status"],
  [{ pollId: "wrong-id" }, "id-mismatch"],
  [{ pending: 1, retryAfter: "600" }, "timeout"],
] as const)("stops on an unsafe 202 response %o", async (change, code) => {
  const s = fixture();
  Object.assign(s.config, { readStatus: 202 }, change);
  await expect(s.run()).rejects.toThrow();
  expect(s.posts).toHaveLength(1);
  expect(s.delays).toEqual([6000]);
  expect(existsSync(s.receiptPath)).toBe(false);
  const diagnostic = readFileSync(s.files.GITHUB_STEP_SUMMARY, "utf8");
  expect(diagnostic).toContain(`code=${code} http=202 attempts=1`);
  expect(diagnostic).not.toContain("private vendor message");
});
it("does not submit when a 202 recheck regresses to InProgress", async () => {
  const s = fixture();
  s.config.readStatus = 202;
  s.config.uploadStatus = "InProgress";
  await expect(s.run("submit")).rejects.toThrow();
  expect(s.posts).toEqual([]);
  expect(s.delays).toEqual([]);
});
it.each([401, 403, 404, 400, 200, 202])(
  "rejects a permanent or malformed status response %i",
  async (status) => {
    const s = fixture();
    const original = s.request.getMockImplementation();
    if (!original) throw Error("Missing fixture");
    s.request.mockImplementation(async (url, init) =>
      url.includes("/operations/")
        ? new Response("private", { status })
        : original(url, init),
    );
    await expect(s.run()).rejects.toThrow();
    expect(s.delays).toEqual([6000]);
    expect(s.posts).toHaveLength(1);
    expect(existsSync(s.receiptPath)).toBe(false);
  },
);
it("does not wait past the poll deadline for a rate limit", async () => {
  const s = fixture();
  const original = s.request.getMockImplementation();
  if (!original) throw Error("Missing fixture");
  s.request.mockImplementation(async (url, init) =>
    url.includes("/operations/")
      ? new Response(null, { status: 429, headers: { "retry-after": "600" } })
      : original(url, init),
  );
  await expect(s.run()).rejects.toThrow();
  expect(s.delays).toEqual([6000]);
  expect(s.posts).toHaveLength(1);
  expect(readFileSync(s.files.GITHUB_STEP_SUMMARY, "utf8")).toContain(
    "code=timeout",
  );
});
it("finishes the write step before polling and refuses altered acceptance", async () => {
  const s = fixture();
  await s.run("start");
  expect(s.delays).toEqual([]);
  expect(
    s.request.mock.calls.some(([url]) => url.includes("/operations/")),
  ).toBe(false);
  expect(existsSync(s.receiptPath)).toBe(false);
  const bytes = readFileSync(s.acceptedPath, "utf8");
  expect(JSON.parse(bytes)).toEqual({ ...s.receipt, status: "Accepted" });
  expect(readFileSync(join(s.files.RUNNER_TEMP, "start-output"), "utf8")).toBe(
    `accepted_sha256=${sha(bytes)}\n`,
  );
  await expect(
    s.run("confirm", { EDGE_ACCEPTED_SHA256: sha("wrong") }),
  ).rejects.toThrow();
  const wrong = JSON.stringify({ ...s.receipt, runId: 41, status: "Accepted" });
  writeFileSync(s.acceptedPath, wrong);
  await expect(
    s.run("confirm", { EDGE_ACCEPTED_SHA256: sha(wrong) }),
  ).rejects.toThrow();
  expect(s.delays).toEqual([]);
  expect(s.posts).toHaveLength(1);
});
const operationPath =
  "/v1/products/bf4b3b91-e17b-4a09-9c37-39d6ea54b108/submissions/draft/package/operations/ab12-3456";
const operationUrl = `https://api.addons.microsoftedge.microsoft.com${operationPath}`;
it.each([operationPath, operationUrl])(
  "recognizes only the exact operation path %s",
  async (location) => {
    const s = fixture();
    s.config.location = location;
    await s.run();
    expect(s.posts).toHaveLength(1);
    expect(JSON.parse(readFileSync(s.receiptPath, "utf8"))).toEqual(s.receipt);
  },
);
it.each([
  `${operationPath}?private`,
  `${operationUrl}#private`,
  operationPath.replace("package", "private"),
  operationUrl.replace("https://", "https://private@"),
  operationUrl.replace("https://", "//"),
  operationPath.replace("ab12-3456", "test-secret"),
  operationPath.replace("/draft/package", ""),
])("never follows untrusted location %s", async (location) => {
  const s = fixture();
  s.config.location = location;
  await expect(s.run()).rejects.toThrow();
  expect(s.delays).toEqual([]);
  expect(existsSync(s.acceptedPath)).toBe(false);
  expect(readFileSync(s.files.GITHUB_STEP_SUMMARY, "utf8")).not.toMatch(
    /private|test-secret|https:|operations/,
  );
});
it("never uploads a package when recovery evidence is missing", async () => {
  const s = fixture();
  await expect(
    s.run("upload", { EDGE_RECOVER_FROM_RUN: "41" }),
  ).rejects.toThrow();
  expect(s.posts).toHaveLength(0);
  expect(existsSync(s.receiptPath)).toBe(false);
});
async function recovery(change: Record<string, unknown> = {}) {
  const s = fixture();
  const title = `Edge store update for ${tag}`;
  const origin = {
    ...s.current,
    display_title: title,
    repository: { ...s.current.repository },
    head_repository: { ...s.current.head_repository },
    id: 41,
    head_sha: "f".repeat(40),
    run_number: 11,
    status: "completed",
    conclusion: "failure",
  };
  const runs = [{ ...s.current, display_title: title, run_number: 12 }, origin];
  const operation = {
    ...s.receipt,
    runId: 41,
    workflowSha: origin.head_sha,
    status: "Accepted",
    ...change,
  };
  const bytes = await canonicalZip([
    ["accepted.json", Buffer.from(JSON.stringify(operation))],
  ]);
  const digest = createHash("sha256").update(bytes).digest("hex");
  const folder = join(s.files.RUNNER_TEMP, "edge-recovery");
  mkdirSync(folder);
  const path = join(folder, "acceptance.zip");
  writeFileSync(path, bytes);
  const artifact = {
    name: "edge-accepted-41-1",
    id: 56,
    expired: false,
    size_in_bytes: bytes.length,
    digest: `sha256:${digest}`,
    workflow_run: {
      id: 41,
      head_sha: origin.head_sha,
      head_branch: "main",
      repository_id: 8,
      head_repository_id: 8,
    },
  };
  const artifacts = [artifact];
  const job = {
    run_id: 41,
    run_attempt: 1,
    head_sha: origin.head_sha,
    status: "completed",
  };
  const upload = {
    ...job,
    name: "Upload the verified Chromium ZIP to the Edge draft",
    conclusion: "failure",
  };
  const submit = {
    ...job,
    name: "Submit the reviewed Partner Center draft for certification",
    conclusion: "skipped",
  };
  const approvals: unknown[] = [],
    pending: unknown[] = [];
  const original = s.request.getMockImplementation();
  if (!original) throw Error("Missing fixture");
  s.request.mockImplementation(async (url, init) => {
    if (url.includes("/actions/workflows/edge-update.yml/runs?"))
      return Response.json({ workflow_runs: runs });
    if (url.includes("/actions/runs/41")) {
      expect(new Headers(init.headers).get("authorization")).toBe(
        "Bearer test-github",
      );
      expect(init.method ?? "GET").toBe("GET");
      const route = url.split("/actions/runs/41")[1]?.split("?")[0];
      switch (route) {
        case "":
          return Response.json(origin);
        case "/approvals":
          return Response.json(approvals);
        case "/pending_deployments":
          return Response.json(pending);
        case "/attempts/1/jobs":
          return Response.json({ jobs: [upload, submit] });
        case "/artifacts":
          return Response.json({ artifacts });
        default:
          throw Error("Unexpected recovery route");
      }
    }
    return original(url, init);
  });
  const input = { EDGE_RECOVER_FROM_RUN: "41", EDGE_SOURCE_DIGEST: digest };
  const source = () =>
    updateEdge(
      "source",
      {
        ...env,
        ...s.files,
        GITHUB_JOB: "upload",
        EDGE_RECOVER_FROM_RUN: "41",
        EDGE_API_KEY: "",
        EDGE_CLIENT_ID: "",
        GITHUB_OUTPUT: join(s.files.RUNNER_TEMP, "source-output"),
      },
      s.request,
    );
  const confirm = () => s.run("confirm", input);
  return {
    ...s,
    source,
    input,
    confirm,
    path,
    origin,
    artifact,
    artifacts,
    approvals,
    pending,
    runs,
    submit,
    upload,
  };
}
it("recovers a verified operation read-only and still requires a fresh approval", async () => {
  const s = await recovery();
  s.config.readStatus = 202;
  await s.source();
  expect(readFileSync(join(s.files.RUNNER_TEMP, "source-output"), "utf8")).toBe(
    `source_artifact=56\nsource_digest=${s.input.EDGE_SOURCE_DIGEST}\n`,
  );
  await s.confirm();
  expect(s.posts).toEqual([]);
  expect(s.request.mock.calls.some(([url]) => url === operationUrl)).toBe(true);
  const body = readFileSync(s.receiptPath, "utf8");
  expect(JSON.parse(body)).toEqual(s.receipt);
  expect(readFileSync(s.files.GITHUB_OUTPUT, "utf8")).toBe(
    `receipt_sha256=${sha(body)}\n`,
  );
  expect(readFileSync(s.files.GITHUB_STEP_SUMMARY, "utf8")).toContain("41");
  s.history.pop();
  await expect(s.run("submit", s.input)).rejects.toThrow(/approval/i);
  expect(s.posts).toEqual([]);
  s.history.push(s.review);
  await s.run("submit", s.input);
  expect(s.posts).toHaveLength(1);
  expect(s.posts[0]).toMatch(/\/submissions$/);
});
it.each([
  { runId: 42 },
  { workflowSha: env.GITHUB_SHA },
  { runAttempt: 2 },
  { productId: "wrong" },
  { tag: "v1.2.2" },
  { tagSha: env.GITHUB_SHA },
  { sha256: sha("wrong") },
  { assetId: 2 },
  { releaseId: 99 },
  { status: "Succeeded" },
  { operationId: "test-secret" },
  { operationId: "https://example.org" },
  { extra: true },
])(
  "rejects unbound acceptance %j even when its archive digest matches",
  async (change) => {
    const s = await recovery(change);
    await expect(s.confirm()).rejects.toThrow();
    expect(s.posts).toEqual([]);
    expect(s.delays).toEqual([]);
    expect(existsSync(s.receiptPath)).toBe(false);
  },
);
it.each([
  "rerun",
  "fork",
  "wrong-workflow",
  "branch",
  "title",
  "newer",
  "approval",
  "pending",
  "upload",
  "submit",
  "expired",
  "duplicate",
  "digest",
  "wrong-origin",
  "damaged",
  "operation",
  "superseded",
  "tampered-source",
  "invalid",
  "same-run",
])("stops unsafe recovery without a package POST (%s)", async (reason) => {
  const s = await recovery();
  switch (reason) {
    case "rerun":
      s.origin.run_attempt++;
      break;
    case "fork":
      s.origin.head_repository.id++;
      break;
    case "wrong-workflow":
      s.origin.path = ".github/workflows/other.yml";
      break;
    case "branch":
      s.origin.head_branch = "topic";
      break;
    case "title":
      s.origin.display_title += " stale";
      break;
    case "newer":
      s.runs.push({ ...s.origin, run_number: 13, id: 44 });
      break;
    case "approval":
      s.approvals.push(s.review);
      break;
    case "pending":
      s.pending.push({ environment: s.environment });
      break;
    case "upload":
      s.upload.conclusion = "success";
      break;
    case "submit":
      s.submit.conclusion = "failure";
      break;
    case "expired":
      s.artifact.expired = true;
      break;
    case "duplicate":
      s.artifacts.push(s.artifact);
      break;
    case "digest":
      s.artifact.digest = `sha256:${sha("wrong")}`;
      break;
    case "wrong-origin":
      s.artifact.workflow_run.repository_id++;
      break;
    case "damaged":
      writeFileSync(s.path, "broken");
      break;
    case "operation":
      s.config.uploadStatus = "Failed";
      break;
    case "superseded":
      s.config.superseded = true;
      break;
    case "tampered-source":
      s.input.EDGE_SOURCE_DIGEST = sha("wrong");
      break;
    case "invalid":
      s.input.EDGE_RECOVER_FROM_RUN = "41junk";
      break;
    case "same-run":
      s.input.EDGE_RECOVER_FROM_RUN = "42";
      break;
  }
  await expect(s.confirm()).rejects.toThrow();
  expect(s.posts).toEqual([]);
  expect(existsSync(s.receiptPath)).toBe(false);
});
it("rechecks the source before submission after the draft review", async () => {
  const s = await recovery();
  await s.confirm();
  s.artifact.expired = true;
  await expect(s.run("submit", s.input)).rejects.toThrow();
  expect(s.posts).toEqual([]);
});
it("recovers an interrupted upload and retries only the submission status read", async () => {
  const first = fixture(41);
  const workflowSha = "f".repeat(40);
  Object.assign(first.current, { id: 41, head_sha: workflowSha });
  first.config.readStatus = 202;
  first.config.pollId = "wrong-id";
  await expect(
    first.run("upload", { GITHUB_RUN_ID: "41", GITHUB_SHA: workflowSha }),
  ).rejects.toThrow(/Mismatched operation/);
  expect(first.posts).toEqual([expect.stringMatching(/\/draft\/package$/)]);
  expect(existsSync(first.receiptPath)).toBe(false);

  const s = await recovery(
    JSON.parse(readFileSync(first.acceptedPath, "utf8")),
  );
  s.config.readStatus = 202;
  await s.source();
  await s.confirm();
  expect(s.posts).toEqual([]);
  const receipt = readFileSync(s.receiptPath, "utf8");
  expect(JSON.parse(receipt)).toEqual(s.receipt);
  const original = s.request.getMockImplementation();
  if (!original) throw Error("Missing fixture");
  const submission = "cd34-7890";
  s.config.location = submission;
  let reads = 0;
  s.request.mockImplementation(async (url, init) => {
    const statusUrl = operationUrl.replace(
      "/draft/package/operations/ab12-3456",
      `/operations/${submission}`,
    );
    if (url === statusUrl) {
      expect(init.method ?? "GET").toBe("GET");
      expect(init.redirect).toBe("error");
      const headers = new Headers(init.headers);
      expect(headers.get("authorization")).toBe("ApiKey test-secret");
      expect(headers.get("X-ClientID")).toBe("test-client");
      if (++reads === 1)
        throw new TypeError("private connection details", {
          cause: { code: "ECONNRESET" },
        });
      return Response.json(
        { id: submission, status: "Succeeded" },
        { status: 202 },
      );
    }
    return original(url, init);
  });
  await s.run("submit", { ...s.input, EDGE_RECEIPT_SHA256: sha(receipt) });
  expect(reads).toBe(2);
  expect(s.delays).toEqual([6000, 6000, 1000]);
  expect(s.posts).toEqual([expect.stringMatching(/\/submissions$/)]);
  expect(readFileSync(s.files.GITHUB_STEP_SUMMARY, "utf8")).not.toMatch(
    /private|test-secret|test-github/,
  );
});

it.each([
  ["recovery archive", /Recovery evidence changed/],
  ["archive digest", /Recovery evidence changed/],
  ["release", /Release changed/],
  ["Chromium asset", /Release changed/],
  ["actor", /actor changed/],
  ["approval", /approval/i],
] as const)(
  "stops before POST if the %s changes during the upload recheck",
  async (change, error) => {
    const s = await recovery();
    await s.confirm();
    const original = s.request.getMockImplementation();
    if (!original) throw Error("Missing fixture");
    s.request.mockImplementation(async (url, init) => {
      const result = await original(url, init);
      if (url === operationUrl) {
        switch (change) {
          case "recovery archive":
            s.artifact.id++;
            break;
          case "archive digest":
            s.artifact.digest = `sha256:${sha("changed")}`;
            break;
          case "release":
            s.release.id++;
            break;
          case "Chromium asset":
            Object.assign(s.release.assets[0] ?? {}, { id: 77 });
            break;
          case "actor":
            s.current.actor.id++;
            break;
          case "approval":
            s.history.pop();
            break;
        }
      }
      return result;
    });
    await expect(s.run("submit", s.input)).rejects.toThrow(error);
    expect(s.posts).toEqual([]);
    expect(existsSync(join(s.files.RUNNER_TEMP, "edge-submit-started"))).toBe(
      false,
    );
  },
);

it("rejects a modified recovered receipt before reading the upload or submitting", async () => {
  const s = await recovery();
  await s.confirm();
  const receipt = readFileSync(s.receiptPath, "utf8");
  writeFileSync(s.receiptPath, receipt.replace("ab12-3456", "cd34-7890"));
  s.request.mockClear();
  await expect(
    s.run("submit", { ...s.input, EDGE_RECEIPT_SHA256: sha(receipt) }),
  ).rejects.toThrow(/receipt digest mismatch/);
  expect(
    s.request.mock.calls.every(
      ([url]) => new URL(url).origin === "https://api.github.com",
    ),
  ).toBe(true);
  expect(s.posts).toEqual([]);
});

const workflow = readFileSync(".github/workflows/edge-update.yml", "utf8");
function checkWorkflow(text: string) {
  const wf = parse(text);
  expect(Object.keys(wf.on)).toEqual(["workflow_dispatch"]);
  expect(Object.keys(wf.on.workflow_dispatch.inputs)).toEqual([
    "tag",
    "sha256",
    "recover_from_run",
  ]);
  expect(wf.on.workflow_dispatch.inputs.recover_from_run).toMatchObject({
    type: "string",
    required: false,
    default: "",
  });
  expect(wf["run-name"]).toBe(
    `Edge store update for ${expression("inputs.tag")}`,
  );
  expect(wf.permissions).toEqual({ contents: "read", actions: "read" });
  expect(wf.concurrency).toEqual({
    group: "edge-store-update",
    "cancel-in-progress": false,
  });
  expect(Object.keys(wf.jobs)).toEqual(["upload", "submit"]);
  expect(wf.jobs.submit.needs).toBe("upload");
  expect(wf.jobs.upload.outputs).toEqual({
    receipt_sha256: expression("steps.edge.outputs.receipt_sha256"),
    source_digest: expression("steps.source.outputs.source_digest"),
  });
  const name = `edge-receipt-${expression("github.run_id")}-${expression("github.run_attempt")}`;
  const path = `${expression("runner.temp")}/edge-receipt`;
  expect(wf.jobs.upload.steps[2].id).toBe("accept");
  expect(wf.jobs.upload.steps[2].run).toBe("mise run store:edge upload");
  expect(wf.jobs.upload.steps[2].if).toBe("inputs.recover_from_run == ''");
  expect(wf.jobs.upload.steps[4]).toEqual({
    id: "source",
    if: "inputs.recover_from_run != ''",
    run: "mise run store:edge source",
    env: {
      EDGE_RECOVER_FROM_RUN: expression("inputs.recover_from_run"),
      EDGE_TAG: expression("inputs.tag"),
      GH_TOKEN: expression("github.token"),
    },
  });
  expect(wf.jobs.upload.steps[5]).toEqual({
    if: "inputs.recover_from_run != '' && steps.source.outputs.source_artifact != ''",
    uses: "actions/download-artifact@9000827ccba6bdab643e8b6fd33ac0654aef8333",
    with: {
      "github-token": expression("github.token"),
      "run-id": expression("inputs.recover_from_run"),
      "artifact-ids": expression("steps.source.outputs.source_artifact"),
      path: `${expression("runner.temp")}/edge-recovery`,
      "skip-decompress": true,
      "digest-mismatch": "error",
    },
  });
  expect(wf.jobs.upload.steps[6]).toEqual({
    id: "edge",
    run: "mise run store:edge confirm",
    env: {
      ...wf.jobs.upload.steps[2].env,
      EDGE_ACCEPTED_SHA256: expression("steps.accept.outputs.accepted_sha256"),
      EDGE_SOURCE_DIGEST: expression("steps.source.outputs.source_digest"),
    },
  });
  expect(wf.jobs.upload.steps[3]).toEqual({
    if: "inputs.recover_from_run == ''",
    uses: "actions/upload-artifact@cf430e030ddbb5b0abf93d22962f4752f3646cd9",
    with: {
      name: `edge-accepted-${expression("github.run_id")}-${expression("github.run_attempt")}`,
      path: `${expression("runner.temp")}/edge-accepted/accepted.json`,
      "if-no-files-found": "error",
      "retention-days": 30,
    },
  });
  expect(wf.jobs.upload.steps[7]).toEqual({
    uses: "actions/upload-artifact@cf430e030ddbb5b0abf93d22962f4752f3646cd9",
    with: {
      name,
      path: `${path}/receipt.json`,
      "if-no-files-found": "error",
      "retention-days": 30,
    },
  });
  expect(wf.jobs.submit.steps[2]).toEqual({
    uses: "actions/download-artifact@9000827ccba6bdab643e8b6fd33ac0654aef8333",
    with: { name, path, "digest-mismatch": "error" },
  });
  for (const phase of ["upload", "submit"]) {
    const job = wf.jobs[phase];
    expect(job.environment).toBe(`edge-${phase}`);
    expect(job.permissions).toBeUndefined();
    expect(job.if).toBe(
      "github.repository == 'Cirnouo/skindex-avatar-drawer' && github.ref == 'refs/heads/main' && github.run_attempt == '1'",
    );
    expect(job.steps).toHaveLength(phase === "submit" ? 4 : 8);
    expect(job.steps[0].with).toEqual({
      ref: expression("github.sha"),
      "persist-credentials": false,
    });
    const index = phase === "submit" ? 3 : 2;
    expect(job.steps[index].run).toBe(`mise run store:edge ${phase}`);
    expect(job.steps[index].env).toEqual({
      GH_TOKEN: expression("github.token"),
      EDGE_RECOVER_FROM_RUN: expression("inputs.recover_from_run"),
      EDGE_TAG: expression("inputs.tag"),
      EDGE_SHA256: expression("inputs.sha256"),
      EDGE_CLIENT_ID: expression("secrets.EDGE_CLIENT_ID"),
      EDGE_API_KEY: expression("secrets.EDGE_API_KEY"),
      ...(phase === "submit"
        ? {
            EDGE_SOURCE_DIGEST: expression(
              "needs.upload.outputs.source_digest",
            ),
            EDGE_RECEIPT_SHA256: expression(
              "needs.upload.outputs.receipt_sha256",
            ),
          }
        : {}),
    });
    expect(
      JSON.stringify(
        job.steps.filter((_: unknown, i: number) => i !== index && i !== 6),
      ),
    ).not.toContain("secrets.");
    expect(job.env).toBeUndefined();
  }
  expect(wf.env).toBeUndefined();
}
it("isolates the two environments and transfers a single same-run receipt", () => {
  checkWorkflow(workflow);
});
it.each([
  ["inputs.recover_from_run == ''", "always()"],
  ["run: mise run store:edge confirm", "run: mise run store:edge upload"],
  ["skip-decompress: true", "skip-decompress: false"],
  ["digest-mismatch: error", "digest-mismatch: warn"],
  ["environment: edge-submit", "environment: edge-upload"],
  ["actions: read", "actions: write"],
])("rejects a workflow that weakens %s", (condition, replacement) => {
  const changed = workflow.replace(condition, replacement);
  expect(changed).not.toBe(workflow);
  expect(() => checkWorkflow(changed)).toThrow();
});
