import { createHash } from "node:crypto";
import { mkdtempSync, readFileSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { expect, it, onTestFinished, vi } from "vitest";
import { APP_VERSION, LOCALES } from "../src/shared/constants.ts";
import { canonicalZip } from "./package.ts";
import { assetNames } from "./readme/assets.ts";
import {
  formatPrReport,
  type ReleaseApi,
  releasePr,
} from "./release-prepare.ts";
import { repository } from "./release-source.ts";

const exec = vi.hoisted(() => vi.fn());
vi.mock("node:child_process", () => ({ execFileSync: exec }));
vi.mock("node:fs", async (importOriginal) => ({
  ...(await importOriginal<typeof import("node:fs")>()),
}));

const tag = `v${APP_VERSION}`,
  base = "a".repeat(40),
  head = "b".repeat(40),
  source = "c".repeat(40);
// Exercise the browser limit without tying the fixture to a future release.
const target = "65535.65535.65535";
const branch = `release/${target}`,
  login = "github-actions[bot]";
const repo = { id: 1, full_name: repository };
const defaults = {
  GITHUB_REPOSITORY: repository,
  GITHUB_REF: "refs/heads/main",
  GITHUB_SHA: base,
  GITHUB_EVENT_NAME: "workflow_dispatch",
  GITHUB_RUN_ID: "20",
  GITHUB_JOB: "publish",
  GITHUB_WORKFLOW_REF: `${repository}/.github/workflows/prepare-release.yml@refs/heads/main`,
  GITHUB_ACTIONS: "true",
  RELEASE_OPERATION: "open-pr",
  RELEASE_VERSION: target,
  GITHUB_RUN_ATTEMPT: "1",
  ARTIFACT_ID: "31",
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
  run_attempt: 1,
  path: ".github/workflows/prepare-release.yml",
  repository: repo,
  head_repository: repo,
  head_sha: base,
  head_branch: "main",
  event: "workflow_dispatch",
  created_at: "2026-12-30T18:59:00Z",
};
const files = new Map(
  assetNames.map((name) => [name, readFileSync(`docs/assets/${name}`)]),
);
const images = await canonicalZip([...files]);
const digest = (data: Buffer) =>
  createHash("sha256").update(data).digest("hex");
const env = { ...defaults, ARTIFACT_DIGEST: digest(images) };
const preview = { ...env, GITHUB_JOB: "render", RELEASE_OPERATION: "preview" };
const notes = "### Changed\n\n- Sample user-facing change.";
const original = readFileSync("CHANGELOG.md", "utf8");
const history = original.slice(original.indexOf(`## [${APP_VERSION}] - `));
const changelog = (body: string) =>
  Buffer.from(`# Changelog\n\n## [Unreleased]\n\n${body}\n\n${history}`);
function fixture(archive = images) {
  const run = { ...art },
    latest = { ...release };
  const artifact = {
    id: 31,
    name: `release-readme-v${target}-${base}-20-1`,
    expired: false,
    workflow_run: { id: 20, head_sha: base },
    digest: `sha256:${digest(archive)}`,
  };
  const releases = [latest],
    tags = [{ name: tag }],
    branches = [{ name: "main" }];
  const calls: string[] = [];
  const local = new Map([["CHANGELOG.md", changelog(notes)]]);
  for (const locale of LOCALES) {
    for (const theme of ["dark", "light"])
      local.set(
        `docs/assets/${locale}/preview-${theme}.webp`,
        Buffer.from("previous version"),
      );
  }
  const committed = new Map<string, Buffer>();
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
    if (route === "releases") return releases;
    if (route === "tags") return tags;
    if (route === "branches") return branches;
    if (route === "commits/refs/heads/main") return { sha: current };
    if (route === "actions/runs/20") return run;
    if (route === "actions/runs/20/artifacts") return { artifacts: [artifact] };
    if (route === `commits/${head}`) return signed;
    if (route === `git/ref/heads/${branch}`) return { object: { sha: head } };
    if (route === "pulls") return [];
    if (route === "pulls/12") return pr;
    throw Error(`Unexpected read ${path}`);
  }
  const api: ReleaseApi = {
    get: async (path) => response(path),
    download: async (id) => {
      expect(id).toBe(31);
      return archive;
    },
    read: (path) => local.get(path) ?? readFileSync(path),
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
            headline: `chore(release): prepare version ${target}`,
          },
        });
        signed.files = input.fileChanges.additions.map(({ path, contents }) => {
          const bytes = Buffer.from(contents, "base64");
          committed.set(path, bytes);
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
    local,
    committed,
    releases,
    tags,
    branches,
    run,
    artifact,
    signed,
    calls,
    pr,
    latest,
    move: () => {
      current = head;
    },
  };
}
it("prepares version, dated notes, six overviews and changed images in one signed PR", async () => {
  const f = fixture();
  f.local.set("docs/assets/en/hero-dark.webp", Buffer.from("old"));
  const result = await releasePr(env, f.api);
  expect(result).toMatchObject({
    number: 12,
    head,
    count: 10 + LOCALES.length * 2,
  });
  expect(f.calls).toEqual(["POST git/refs", "POST graphql", "POST pulls"]);
  const text = (name: string) => f.committed.get(name)?.toString();
  expect(JSON.parse(text("package.json") ?? "{}").version).toBe(target);
  expect(text("src/shared/constants.ts")).toContain(
    `APP_VERSION = "${target}"`,
  );
  expect(text("CHANGELOG.md")).toBe(
    `# Changelog\n\n## [Unreleased]\n\n## [${target}] - 2026-12-31\n\n${notes}\n\n${history}`,
  );
  for (const path of pages) {
    expect(text(path)).toBe(
      readFileSync(path, "utf8")
        .replaceAll(
          `/releases/download/${tag}/`,
          `/releases/download/v${target}/`,
        )
        .replaceAll(
          `skindex-avatar-drawer-${tag}-`,
          `skindex-avatar-drawer-v${target}-`,
        ),
    );
    expect(text(path)?.split(`/releases/download/v${target}/`)).toHaveLength(6);
  }
  expect(f.committed.get("docs/assets/en/hero-dark.webp")).toEqual(
    files.get("en/hero-dark.webp"),
  );
  expect(formatPrReport(result)).toContain("Approve workflows to run");
  expect(formatPrReport(result)).toContain(
    `https://github.com/${repository}/pull/12`,
  );
});

it("stages a reviewable candidate in the read-only job without publishing", async () => {
  const f = fixture();
  const result = await releasePr(
    { ...preview, RELEASE_OPERATION: "open-pr" },
    f.api,
  );
  if (!("staged" in result) || !result.staged) throw Error("No files");
  expect(result.staged.size).toBe(9);
  expect(result.artifact).toBe(f.artifact.name);
  expect(result.staged.get("CHANGELOG.md")?.toString()).toContain(notes);
  expect(f.calls).toEqual([]);
});

it("allows an image preview without notes but blocks both PR stages", async () => {
  const f = fixture();
  f.local.set("CHANGELOG.md", changelog(""));
  const result = await releasePr(preview, f.api);
  expect(formatPrReport(result)).toContain("Unreleased");
  expect(formatPrReport(result)).not.toContain("Sample user-facing change");
  for (const job of ["render", "publish"])
    await expect(releasePr({ ...env, GITHUB_JOB: job }, f.api)).rejects.toThrow(
      /Unreleased/,
    );
  expect(f.calls).toEqual([]);
});

it.each([
  { GITHUB_REPOSITORY: "fork/other" },
  { GITHUB_ACTIONS: "false" },
  { GITHUB_REF: `refs/tags/v${target}` },
  { GITHUB_SHA: "bad" },
  { GITHUB_EVENT_NAME: "workflow_run" },
  { GITHUB_RUN_ATTEMPT: "2" },
  { GITHUB_WORKFLOW_REF: "elsewhere" },
  { GITHUB_JOB: "other" },
  { GITHUB_RUN_ID: "" },
  { RELEASE_OPERATION: "preview" },
  { RELEASE_OPERATION: "" },
  { RELEASE_VERSION: `v${target}` },
  { RELEASE_VERSION: APP_VERSION },
  { RELEASE_VERSION: "7.08.9" },
  { RELEASE_VERSION: "7.8.9\nextra" },
  { RELEASE_VERSION: "65536.0.0" },
  { ARTIFACT_DIGEST: "" },
  { ARTIFACT_DIGEST: "a".repeat(64) },
  { ARTIFACT_ID: "32" },
])("rejects invalid workflow input %o without writing", async (override) => {
  const f = fixture();
  await expect(releasePr({ ...env, ...override }, f.api)).rejects.toThrow();
  expect(f.calls).toEqual([]);
});
it.each([
  "tag",
  "draft",
  "branch",
  "unpublished",
  "newer release",
  "missing asset",
  "changed changelog",
  "package",
  "constant",
  "links",
  "run",
  "fork",
  "wrong attempt",
  "digest",
  "expired",
  "date",
  "archive origin",
  "image name",
])("stops before writes on %s", async (reason) => {
  const f = fixture();
  if (reason === "tag") f.tags.push({ name: `v${target}` });
  if (reason === "draft")
    f.releases.push({ ...release, tag_name: `v${target}`, draft: true });
  if (reason === "branch") f.branches.push({ name: branch });
  if (reason === "unpublished") f.latest.immutable = false;
  if (reason === "newer release")
    f.releases.push({ ...release, tag_name: "v7.8.8" });
  if (reason === "missing asset") f.latest.assets = f.latest.assets.slice(1);
  if (reason === "changed changelog")
    f.local.set("CHANGELOG.md", changelog("### Bug\n\n- Something"));
  if (reason === "package")
    f.local.set("package.json", Buffer.from('{"version":"0.0.1"}'));
  if (reason === "constant")
    f.local.set(
      "src/shared/constants.ts",
      Buffer.from('export const APP_VERSION = "0.1.1"'),
    );
  if (reason === "links")
    f.local.set(".github/README.ru.md", Buffer.from("unrelated"));
  if (reason === "run") f.run.head_sha = source;
  if (reason === "fork")
    f.run.head_repository = { ...repo, full_name: "other/fork" };
  if (reason === "wrong attempt") f.run.run_attempt = 2;
  if (reason === "date") f.run.created_at = "invalid";
  if (reason === "expired") f.artifact.expired = true;
  if (reason === "digest") f.artifact.digest = "sha256:wrong";
  if (reason === "archive origin")
    f.artifact.workflow_run = { id: 30, head_sha: base };
  if (reason === "image name") f.artifact.name = "old";
  await expect(releasePr(env, f.api)).rejects.toThrow();
  expect(f.calls).toEqual([]);
});

it.each(["en/install-chrome.svg", "open-dark.webp", "unexpected.txt"])(
  "rejects unexpected or invalid artwork %s",
  async (path) => {
    const bad = new Map(files);
    bad.set(path, Buffer.from("unexpected"));
    const zip = await canonicalZip([...bad]);
    const f = fixture(zip);
    await expect(
      releasePr({ ...env, ARTIFACT_DIGEST: digest(zip) }, f.api),
    ).rejects.toThrow();
    expect(f.calls).toEqual([]);
  },
);

it("rejects an incomplete WebP even with a valid RIFF header", async () => {
  const bad = new Map(files);
  bad.set(
    "en/preview-dark.webp",
    Buffer.from("524946460400000057454250", "hex"),
  );
  const zip = await canonicalZip([...bad]);
  const f = fixture(zip);
  await expect(
    releasePr({ ...env, ARTIFACT_DIGEST: digest(zip) }, f.api),
  ).rejects.toThrow(/artwork/);
  expect(f.calls).toEqual([]);
});

it("stops when a localized preview still shows the previous version", async () => {
  const f = fixture();
  f.local.delete("docs/assets/ja/preview-light.webp");
  await expect(releasePr(env, f.api)).rejects.toThrow(/preview-light/);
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
  "blocks overlapping changes to %s before branch creation",
  async (path, previous) => {
    const f = fixture();
    existingPr(f, path, previous);
    await expect(releasePr(env, f.api)).rejects.toThrow("#94");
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

it("rejects a concurrent release for any version", async () => {
  const f = fixture(),
    get = f.api.get;
  f.api.get = async (path) =>
    path.startsWith("pulls?")
      ? [{ number: 17, head: { ref: "release/7.8.8", repo } }]
      : get(path);
  await expect(releasePr(env, f.api)).rejects.toThrow("#17");
  expect(f.calls).toEqual([]);
});

it.each(["preview", "render", "publish"])(
  "runs the Actions CLI with only the built-in token for %s",
  async (mode) => {
    vi.resetModules();
    const f = fixture();
    const dir = mkdtempSync(join(tmpdir(), "release-pr-"));
    const output = join(dir, "output");
    const staged = new Map<string, Buffer>();
    if (mode === "preview") f.local.set("CHANGELOG.md", changelog(""));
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
      GITHUB_OUTPUT: output,
      GITHUB_JOB: mode === "publish" ? "publish" : "render",
      RELEASE_OPERATION: mode === "preview" ? "preview" : "open-pr",
      GITHUB_STEP_SUMMARY: summary,
      GH_TOKEN: "synthetic-token",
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
      return Response.json(
        await f.api.post(path, JSON.parse(String(init.body))),
      );
    });

    const fs = await import("node:fs");
    const read = fs.readFileSync;
    const spy = vi
      .spyOn(fs, "readFileSync")
      .mockImplementation(
        ((path: string, ...args: []) =>
          f.local.get(path) ?? read(path, ...args)) as typeof read,
      );
    const write = vi
      .spyOn(fs, "writeFileSync")
      .mockImplementation((file, bytes) => {
        if (typeof file !== "string" || !Buffer.isBuffer(bytes))
          throw Error("Unexpected file");
        staged.set(file, bytes);
      });
    onTestFinished(() => write.mockRestore());
    onTestFinished(() => spy.mockRestore());
    await import("./release-prepare-cli.ts");
    if (mode !== "publish") {
      expect(f.calls).toEqual([]);
      expect(readFileSync(output, "utf8")).toBe(
        `artifact=${f.artifact.name}\nready=${mode === "render"}\n`,
      );
      expect(staged.size).toBe(mode === "render" ? 9 : 8);
      expect(staged.has("CHANGELOG.md")).toBe(mode === "render");
      const writer = fixture();
      await releasePr(env, writer.api);
      for (const [path, bytes] of staged)
        expect(bytes).toEqual(writer.committed.get(path));
      expect(readFileSync(summary, "utf8")).toContain(
        mode === "preview" ? "Unreleased is empty" : "Prepared the changelog",
      );
      return;
    }
    expect(staged.size).toBe(0);
    expect(f.calls).toEqual(["POST git/refs", "POST graphql", "POST pulls"]);
    const report = readFileSync(summary, "utf8");
    expect(report).toContain("github-actions[bot]");
    expect(report).toContain(`https://github.com/${repository}/pull/12`);
    expect(report).toContain("Approve workflows to run");
    expect(report).not.toContain("synthetic-token");
    expect(log).toHaveBeenCalledWith(report.trimEnd());
  },
);
