import { createHash } from "node:crypto";
import { mkdtempSync, readFileSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { expect, it, onTestFinished, vi } from "vitest";
import { parse } from "yaml";
import { LOCALES } from "../../src/shared/constants.ts";
import { expression } from "../fixtures/workflow.ts";
import { canonicalZip } from "../package.ts";
import { repository } from "../release-source.ts";
import { assetNames } from "./assets.ts";
import { formatPrReport, type ReleaseApi, releasePr } from "./release-pr.ts";

const exec = vi.hoisted(() => vi.fn());
vi.mock("node:child_process", () => ({ execFileSync: exec }));

const tag = "v7.8.9",
  base = "a".repeat(40),
  head = "b".repeat(40),
  source = "c".repeat(40);
const branch = "docs/readme-v7-8-9",
  login = "github-actions[bot]";
const repo = { id: 1, full_name: repository };
const env = {
  GITHUB_REPOSITORY: repository,
  GITHUB_REF: "refs/heads/main",
  GITHUB_SHA: base,
  GITHUB_EVENT_NAME: "workflow_run",
  GITHUB_RUN_ATTEMPT: "1",
  ARTWORK_RUN: "20",
  ARTWORK_ATTEMPT: "2",
};
const pages = LOCALES.map((l) =>
  l === "en" ? "README.md" : `.github/README.${l}.md`,
);
const release = {
  id: 87,
  tag_name: tag,
  immutable: true,
  draft: false,
  prerelease: false,
  published_at: "2026-01-01T00:00:00Z",
  assets: [
    "SHA256SUMS.txt",
    ...["chromium", "firefox"].map(
      (b) => `skindex-avatar-drawer-${tag}-${b}.zip`,
    ),
  ].map((name) => ({
    name,
    state: "uploaded",
    size: 12,
    browser_download_url: `https://github.com/${repository}/releases/download/${tag}/${name}`,
  })),
};
const art = {
  id: 20,
  run_attempt: 2,
  path: ".github/workflows/artwork.yml",
  repository: repo,
  head_repository: repo,
  head_sha: source,
  head_branch: tag,
  event: "release",
  status: "completed",
  conclusion: "success",
};
const files = new Map(
  assetNames.map((name) => [name, readFileSync(`docs/assets/${name}`)]),
);
const images = await canonicalZip([...files]);
const docs = pages.map((path): [string, Buffer] => [
  path,
  Buffer.from(readFileSync(path, "utf8").replaceAll(/v\d+\.\d+\.\d+/g, tag)),
]);
const zipPages = (entries: [string, Buffer][] = docs) =>
  canonicalZip([
    ...entries,
    ["README.patch", Buffer.from("never apply an artifact patch")],
  ]);
const links = await zipPages();
function fixture(markdown = links) {
  const run = { ...art },
    latest = { ...release };
  const artifacts = [images, markdown].map((bytes, i) => ({
    id: 31 + i,
    name: `${i ? "downloads" : "readme"}-${tag}-${source}-20-2`,
    expired: false,
    workflow_run: { id: 20, head_sha: source },
    digest: `sha256:${createHash("sha256").update(bytes).digest("hex")}`,
  }));
  const calls: string[] = [];
  const tree = {
    truncated: false,
    tree: [...files].map(([name, data]) => ({
      type: "blob",
      path: `docs/assets/${name}`,
      sha: createHash("sha1")
        .update(`blob ${data.length}\0`)
        .update(data)
        .digest("hex"),
    })),
  };
  const signed = {
    sha: head,
    author: { login },
    parents: [{ sha: base }],
    commit: { verification: { verified: true } },
    files: [] as { filename: string; sha: string; status: string }[],
  };
  const pr = {
    number: 12,
    user: { login },
    title: "",
    draft: false,
    state: "open",
    head: { ref: branch, sha: head, repo },
    base: { ref: "main", sha: base, repo },
    mergeable_state: "blocked",
    mergeable: null,
  };
  let current = base;
  function response(path: string) {
    const route = path.split("?")[0];
    if (route === "releases/latest") return latest;
    if (route === `commits/refs/tags/${tag}`) return { sha: source };
    if (path === `git/trees/${source}?recursive=1`) return tree;
    if (route === "commits/refs/heads/main") return { sha: current };
    if (route === "actions/runs/20") return run;
    if (route === "actions/runs/20/artifacts") return { artifacts };
    if (route === `commits/${head}`) return signed;
    if (route === `git/ref/heads/${branch}`) return { object: { sha: head } };
    if (route === "pulls") return [];
    if (route === "pulls/12") return pr;
    throw Error(`Unexpected read ${path}`);
  }
  const api: ReleaseApi = {
    get: async (path) => response(path),
    download: async (id) => (id === 31 ? images : markdown),
    read: (path) => readFileSync(path),
    post: async (path, body) => {
      calls.push(`POST ${path}`);
      if (path === "git/refs") {
        expect(body).toEqual({ ref: `refs/heads/${branch}`, sha: base });
        return { ref: body.ref, object: { sha: base } };
      }
      if (path === "graphql") {
        const { input } = body.variables as {
          input: {
            expectedHeadOid: string;
            fileChanges: { additions: { path: string; contents: string }[] };
          };
        };
        expect(body.query).toContain("createCommitOnBranch");
        expect(input).toMatchObject({
          branch: { repositoryNameWithOwner: repository, branchName: branch },
          expectedHeadOid: base,
          message: {
            headline:
              "docs(i18n): refresh six README downloads and artwork for v7.8.9",
          },
        });
        signed.files = input.fileChanges.additions.map(({ path, contents }) => {
          const bytes = Buffer.from(contents, "base64");
          return {
            filename: path,
            status: "modified",
            sha: createHash("sha1")
              .update(`blob ${bytes.length}\0`)
              .update(bytes)
              .digest("hex"),
          };
        });
        return { data: { createCommitOnBranch: { commit: { oid: head } } } };
      }
      if (path === "pulls") {
        expect(body.head).toBe(branch);
        expect(body.base).toBe("main");
        expect(body.body).toContain("Approve workflows to run");
        expect(body.body).toContain("Squash and merge");
        pr.title = String(body.title);
        return pr;
      }
      throw Error("Unexpected write");
    },
  };
  return {
    api,
    response,
    tree,
    run,
    artifacts,
    signed,
    calls,
    pr,
    latest,
    move: () => {
      current = head;
    },
  };
}
it("runs the Actions CLI with only the built-in token and reports the open PR", async () => {
  const f = fixture();
  const dir = mkdtempSync(join(tmpdir(), "readme-pr-"));
  const summary = join(dir, "summary.md");
  const log = vi.spyOn(console, "log").mockImplementation(() => {});
  onTestFinished(() => {
    vi.unstubAllGlobals();
    vi.unstubAllEnvs();
    log.mockRestore();
    exec.mockReset();
    rmSync(dir, { recursive: true, force: true });
  });
  for (const [key, value] of Object.entries({
    ...env,
    GITHUB_ACTIONS: "true",
    GITHUB_WORKFLOW_REF: `${repository}/.github/workflows/readme-release-pr.yml@refs/heads/main`,
    GITHUB_STEP_SUMMARY: summary,
    GH_TOKEN: "synthetic-token",
    APP_TOKEN: undefined,
    APP_SLUG: undefined,
    README_AUTO_PR: "false",
    README_OPERATION: "",
    REQUESTED_TAG: "",
  }))
    vi.stubEnv(key, value);

  const prefix = `repos/${repository}/`;
  exec.mockImplementation((command: string, args: string[]) => {
    expect(command).toBe("gh");
    expect(args.slice(0, -1)).toEqual([
      "api",
      "--hostname",
      "github.com",
      "--method",
      "GET",
    ]);
    const endpoint = String(args.at(-1));
    expect(endpoint.startsWith(prefix)).toBe(true);
    const path = endpoint.slice(prefix.length);
    if (path === "actions/artifacts/31/zip") return images;
    if (path === "actions/artifacts/32/zip") return links;
    return Buffer.from(JSON.stringify(f.response(path)));
  });
  const endpoints = new Map<string, Parameters<ReleaseApi["post"]>[0]>([
    [`https://api.github.com/${prefix}git/refs`, "git/refs"],
    ["https://api.github.com/graphql", "graphql"],
    [`https://api.github.com/${prefix}pulls`, "pulls"],
  ]);
  vi.stubGlobal("fetch", async (url: string, init: RequestInit) => {
    expect(init.method).toBe("POST");
    expect(init.redirect).toBe("error");
    expect(new Headers(init.headers).get("authorization")).toBe(
      "Bearer synthetic-token",
    );
    const path = endpoints.get(url);
    if (!path) throw Error(`Unexpected write to ${url}`);
    return Response.json(await f.api.post(path, JSON.parse(String(init.body))));
  });

  await import("./release-pr-cli.ts");
  expect(f.calls).toEqual(["POST git/refs", "POST graphql", "POST pulls"]);
  const report = readFileSync(summary, "utf8");
  expect(report).toContain("github-actions[bot]");
  expect(report).toContain(`https://github.com/${repository}/pull/12`);
  expect(report).toContain("Approve workflows to run");
  expect(report).not.toContain("synthetic-token");
  expect(log).toHaveBeenCalledWith(report.trimEnd());
});

it("hands the verified PR to a maintainer while CI still needs approval", async () => {
  const f = fixture();
  const result = await releasePr(env, f.api);
  expect(f.calls).toEqual(["POST git/refs", "POST graphql", "POST pulls"]);
  expect(result).toMatchObject({ number: 12, head, count: 6, tag });
  const report = formatPrReport(result);
  expect(report).toContain(`https://github.com/${repository}/pull/12`);
  expect(report).toContain("Approve workflows to run");
  expect(report).toContain("Squash and merge");
  expect(f.signed.files.map((x) => x.filename).sort()).toEqual(
    [...pages].sort(),
  );
});
it("does nothing after the exact documents have landed", async () => {
  const f = fixture();
  const read = f.api.read;
  f.api.read = (path) => new Map(docs).get(path) ?? read(path);
  expect(formatPrReport(await releasePr(env, f.api))).toContain(
    "already match",
  );
  expect(f.calls).toEqual([]);
});
it.each([
  "non-main",
  "rerun",
  "wrong workflow",
  "failed artwork",
  "fork",
  "draft",
  "wrong version",
  "digest",
  "expired",
  "attempt",
  "manual",
  "older release",
])("refuses %s before writing", async (reason) => {
  const f = fixture(),
    ctx = { ...env };
  if (reason === "non-main") ctx.GITHUB_REF = "refs/heads/other";
  if (reason === "rerun") ctx.GITHUB_RUN_ATTEMPT = "2";
  if (reason === "wrong workflow") f.run.path = ".github/workflows/ci.yml";
  if (reason === "failed artwork") f.run.conclusion = "failure";
  if (reason === "fork")
    f.run.head_repository = { ...repo, full_name: "other/repo" };
  if (reason === "draft") f.latest.draft = true;
  if (reason === "wrong version") f.latest.tag_name = "v0.0.1";
  const [media, downloads] = f.artifacts;
  if (!media || !downloads) throw Error("Missing fixture");
  if (reason === "digest") media.digest = "sha256:bad";
  if (reason === "expired") downloads.expired = true;
  if (reason === "attempt") ctx.ARTWORK_ATTEMPT = "3";
  if (reason === "manual") f.run.event = "workflow_dispatch";
  if (reason === "older release") f.run.head_sha = head;
  await expect(releasePr(ctx, f.api)).rejects.toThrow();
  expect(f.calls).toEqual([]);
});
it("rejects valid ZIPs that include unrelated README edits", async () => {
  const altered = docs.map(([path, bytes]): [string, Buffer] => [
    path,
    Buffer.concat([bytes, Buffer.from("extra")]),
  ]);
  const f = fixture(await zipPages(altered));
  await expect(releasePr(env, f.api)).rejects.toThrow();
  expect(f.calls).toEqual([]);
});
it.each(["unsigned", "author", "parent", "extra parent"])(
  "rejects an invalid signed commit (%s) before opening a PR",
  async (reason) => {
    const f = fixture();
    if (reason === "unsigned") f.signed.commit.verification.verified = false;
    if (reason === "author") f.signed.author.login = "example-app[bot]";
    if (reason === "parent") f.signed.parents = [{ sha: source }];
    if (reason === "extra parent") f.signed.parents.push({ sha: source });
    await expect(releasePr(env, f.api)).rejects.toThrow();
    expect(f.calls).toEqual(["POST git/refs", "POST graphql"]);
  },
);

it("refuses to open a PR when the branch has moved away from the verified commit", async () => {
  const f = fixture();
  const get = f.api.get;
  f.api.get = async (path) =>
    path === `git/ref/heads/${branch}`
      ? { object: { sha: source } }
      : get(path);
  await expect(releasePr(env, f.api)).rejects.toThrow("Branch changed");
  expect(f.calls).toEqual(["POST git/refs", "POST graphql"]);
});

it.each(["author", "head", "base", "closed", "draft", "repository", "title"])(
  "reports a PR with an unexpected %s without further writes",
  async (reason) => {
    const f = fixture();
    const get = f.api.get;
    f.api.get = async (path) => {
      if (path === "pulls/12") {
        if (reason === "author") f.pr.user.login = "example-app[bot]";
        if (reason === "head") f.pr.head.sha = base;
        if (reason === "base") f.pr.base.sha = source;
        if (reason === "closed") f.pr.state = "closed";
        if (reason === "draft") f.pr.draft = true;
        if (reason === "repository")
          f.pr.head.repo = { ...repo, full_name: "other/repo" };
        if (reason === "title") f.pr.title = "edited";
      }
      return get(path);
    };
    await expect(releasePr(env, f.api)).rejects.toThrow("Pull request changed");
    expect(f.calls).toEqual(["POST git/refs", "POST graphql", "POST pulls"]);
  },
);

it("includes verified changed WebP artwork alongside the six pages", async () => {
  const f = fixture();
  const old = f.tree.tree.find((r) => r.path === "docs/assets/open-dark.webp");
  if (!old) throw Error("Missing fixture");
  old.sha = createHash("sha1").update("blob 8\0previous").digest("hex");
  const read = f.api.read;
  f.api.read = (path) =>
    path === "docs/assets/open-dark.webp"
      ? Buffer.from("previous")
      : read(path);
  expect(await releasePr(env, f.api)).toMatchObject({ count: 7 });
  expect(f.signed.files.map((x) => x.filename)).toContain(
    "docs/assets/open-dark.webp",
  );
});

it("keeps a maintainer's newer artwork on main", async () => {
  const f = fixture(),
    read = f.api.read;
  f.api.read = (path) =>
    path === "docs/assets/open-dark.webp"
      ? Buffer.from("new artwork")
      : read(path);
  await expect(releasePr(env, f.api)).rejects.toThrow("open-dark.webp");
  expect(f.calls).toEqual([]);
});

it.each([
  "commit SHA",
  "blob",
  "new release",
  "stale main",
  "branch conflict",
  "API errors",
  "lost PR response",
])("stops safely on %s", async (reason) => {
  const f = fixture();
  const post = f.api.post;
  f.api.post = async (path, body) => {
    const result = await post(path, body);
    if (reason === "branch conflict" && path === "git/refs")
      throw Error("Already exists");
    if (reason === "API errors" && path === "graphql") return { errors: [{}] };
    if (reason === "commit SHA" && path === "graphql") f.signed.sha = base;
    if (reason === "blob" && path === "graphql")
      for (const file of f.signed.files) file.sha = base;
    if (reason === "new release" && path === "graphql") f.latest.id++;
    if (reason === "stale main" && path === "graphql") f.move();
    if (reason === "lost PR response" && path === "pulls")
      throw Error("Connection lost");
    return result;
  };
  await expect(releasePr(env, f.api)).rejects.toThrow();
  const writes = ["POST git/refs", "POST graphql", "POST pulls"];
  expect(f.calls).toEqual(
    writes.slice(
      0,
      reason === "branch conflict" ? 1 : reason === "lost PR response" ? 3 : 2,
    ),
  );
});

const manual = {
  ...env,
  GITHUB_EVENT_NAME: "workflow_dispatch",
  REQUESTED_TAG: tag,
  README_OPERATION: "preview",
};

function existingPr(
  f: ReturnType<typeof fixture>,
  filename: string,
  previous_filename?: string,
) {
  const read = f.api.get;
  f.api.get = async (route) => {
    if (route.startsWith("pulls?state=open&base=main&"))
      return [{ number: 94, head: { ref: "docs/readme-v789", repo } }];
    if (route.startsWith("pulls/94/files?"))
      return [{ filename, previous_filename }];
    return read(route);
  };
}

it.each([
  ["README.md", undefined],
  ["renamed.md", "README.md"],
])(
  "reports overlap with %s in preview and blocks both creation paths",
  async (path, previous) => {
    const f = fixture();
    existingPr(f, path, previous);
    const result = await releasePr(manual, f.api);
    expect(result).toMatchObject({ overlaps: [94] });
    expect(formatPrReport(result)).toContain("#94");
    await expect(releasePr(env, f.api)).rejects.toThrow("#94");
    await expect(
      releasePr({ ...manual, README_OPERATION: "publish" }, f.api),
    ).rejects.toThrow("#94");
    expect(f.calls).toEqual([]);
  },
);

it("allows unrelated changes and rechecks overlapping PRs before opening", async () => {
  const f = fixture(),
    post = f.api.post;
  existingPr(f, "mise.toml");
  f.api.post = async (path, body) => {
    const result = await post(path, body);
    if (path === "graphql") existingPr(f, "README.md");
    return result;
  };
  await expect(releasePr(env, f.api)).rejects.toThrow("#94");
  expect(f.calls).toEqual(["POST git/refs", "POST graphql"]);
});

it("previews a specific published run without an App, secret or writes", async () => {
  const f = fixture();
  const result = await releasePr(manual, f.api);
  expect(formatPrReport(result)).toContain(
    "No branch, commit or pull request created.",
  );
  expect(result).toMatchObject({
    tag,
    count: 6,
    title: "docs(i18n): refresh six README downloads and artwork for v7.8.9",
  });
  expect(f.calls).toEqual([]);
});

it("allows explicit publication of the latest original release attempt", async () => {
  const f = fixture();
  expect(
    await releasePr({ ...manual, README_OPERATION: "publish" }, f.api),
  ).toMatchObject({ number: 12, head });
  expect(f.calls).toEqual(["POST git/refs", "POST graphql", "POST pulls"]);
  expect(f.pr.title).toBe(
    "docs(i18n): refresh six README downloads and artwork for v7.8.9",
  );
});

it.each([
  { REQUESTED_TAG: "v0.1.4" },
  { README_OPERATION: "other" },
  { README_OPERATION: "" },
  { GITHUB_EVENT_NAME: "workflow_run" },
  { GITHUB_EVENT_NAME: "pull_request" },
  { GITHUB_REF: "refs/heads/other" },
])("blocks unsafe manual input %o", async (overrides) => {
  const f = fixture();
  await expect(releasePr({ ...manual, ...overrides }, f.api)).rejects.toThrow();
  expect(f.calls).toEqual([]);
});

it("allows writes only in the trusted Actions job without a deployment", () => {
  const wf = parse(
    readFileSync(".github/workflows/readme-release-pr.yml", "utf8"),
  );
  expect(wf.on.workflow_run).toEqual({
    workflows: ["Release artwork"],
    types: ["completed"],
  });
  expect(wf.on.workflow_dispatch.inputs.operation).toMatchObject({
    type: "choice",
    default: "preview",
    options: ["preview", "publish"],
  });
  expect(wf.permissions).toEqual({
    contents: "read",
    actions: "read",
    "pull-requests": "read",
  });
  expect(Object.keys(wf.jobs).sort()).toEqual(["preview", "update"]);
  expect(JSON.stringify(wf)).not.toMatch(
    /secrets\.|APP_TOKEN|APP_SLUG|README_AUTO_PR|create-github-app-token|environment|deployments/,
  );
  const { preview, update } = wf.jobs;
  expect(preview.permissions).toBeUndefined();
  expect(preview.if).toContain("inputs.operation == 'preview'");
  expect(preview.steps.at(-1).env.README_OPERATION).toBe("preview");
  expect(update.permissions).toEqual({
    contents: "write",
    actions: "read",
    "pull-requests": "write",
  });
  for (const job of [preview, update]) {
    expect(job.if).toContain(`github.repository == '${repository}'`);
    expect(job.if).toContain("github.ref == 'refs/heads/main'");
    expect(job.if).toContain("github.run_attempt == '1'");
    expect(job.steps).toHaveLength(3);
    const [checkout, mise, step] = job.steps;
    expect(checkout.uses).toMatch(/^actions\/checkout@[a-f0-9]{40}$/);
    expect(checkout.with).toEqual({
      ref: expression("github.sha"),
      "persist-credentials": false,
    });
    expect(mise.uses).toMatch(/^jdx\/mise-action@[a-f0-9]{40}$/);
    expect(step.env.GH_TOKEN).toBe(expression("github.token"));
    expect(step.env.REQUESTED_TAG).toBe(expression("inputs.tag"));
    expect(step.run).toBe("mise run tools:readme:pr");
  }
  expect(update.if).not.toContain("inputs.operation == 'preview'");
  for (const condition of [
    "github.event_name == 'workflow_dispatch' && inputs.operation == 'publish'",
    "github.event_name == 'workflow_run'",
    "github.event.workflow_run.head_repository.full_name == github.repository",
    "github.event.workflow_run.path == '.github/workflows/artwork.yml'",
    "github.event.workflow_run.event == 'release'",
    "github.event.workflow_run.conclusion == 'success'",
  ])
    expect(update.if).toContain(condition);
  expect(update.steps.at(-1).env).toMatchObject({
    ARTWORK_RUN: expression("inputs.run_id || github.event.workflow_run.id"),
    ARTWORK_ATTEMPT: expression(
      "inputs.attempt || github.event.workflow_run.run_attempt",
    ),
    README_OPERATION: expression("inputs.operation"),
  });
});
