import { createHash } from "node:crypto";
import { readFileSync } from "node:fs";
import { expect, it } from "vitest";
import { parse } from "yaml";
import { LOCALES } from "../../src/shared/constants.ts";
import { expression } from "../fixtures/workflow.ts";
import { canonicalZip } from "../package.ts";
import { repository } from "../release-source.ts";
import { assetNames } from "./assets.ts";
import { type ReleaseApi, releasePr } from "./release-pr.ts";

const tag = "v7.8.9",
  base = "a".repeat(40),
  head = "b".repeat(40),
  merge = "c".repeat(40);
const branch = "docs/readme-v7-8-9",
  login = "example-app[bot]";
const repo = { id: 1, full_name: repository };
const env = {
  GITHUB_REPOSITORY: repository,
  GITHUB_REF: "refs/heads/main",
  GITHUB_SHA: base,
  GITHUB_EVENT_NAME: "workflow_run",
  GITHUB_RUN_ATTEMPT: "1",
  README_AUTO_PR: "true",
  APP_SLUG: "example-app",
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
  head_sha: base,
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
const suites = [
  ["Commit messages", "Quality", "Browser E2E"],
  ["CodeQL (javascript-typescript)", "CodeQL (actions)"],
  ["Dependency Review"],
];
function fixture(markdown = links) {
  const run = { ...art },
    latest = { ...release };
  const artifacts = [images, markdown].map((bytes, i) => ({
    id: 31 + i,
    name: `${i ? "downloads" : "readme"}-${tag}-${base}-20-2`,
    expired: false,
    workflow_run: { id: 20, head_sha: base },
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
    mergeable_state: "clean",
    mergeable: true,
    merge_commit_sha: merge,
  };
  const workflows = ["ci", "codeql", "dependency-review"].map((file, i) => ({
    ...art,
    id: 50 + i,
    path: `.github/workflows/${file}.yml`,
    head_sha: head,
    event: "pull_request",
    head_branch: branch,
    run_number: 5,
    run_attempt: 1,
  }));
  let current = base;
  const api: ReleaseApi = {
    get: async (path) => {
      const route = path.split("?")[0];
      if (route === "releases/latest") return latest;
      if (route === `commits/refs/tags/${tag}`) return { sha: base };
      if (path === `git/trees/${base}?recursive=1`) return tree;
      if (route === "commits/refs/heads/main") return { sha: current };
      if (route === "actions/runs/20") return run;
      if (route === "actions/runs/20/artifacts") return { artifacts };
      if (route === `commits/${head}`) return signed;
      if (route === "pulls") return [];
      if (route === "pulls/12") return pr;
      if (route === "actions/runs") return { workflow_runs: workflows };
      if (route === "actions/runs/50/artifacts")
        return {
          artifacts: ["chrome", "edge", "firefox"].map((browser) => ({
            expired: false,
            name: `${browser}-extension-${merge}-50-1-${"f".repeat(64)}`,
            workflow_run: { id: 50, head_sha: head },
          })),
        };
      for (const [i, group] of suites.entries()) {
        const id = 50 + i;
        if (route === `actions/runs/${id}/attempts/1/jobs`)
          return {
            jobs: group.map((name) => ({
              name,
              run_id: id,
              run_attempt: 1,
              head_sha: head,
              status: "completed",
              conclusion: "success",
            })),
          };
      }
      throw Error(`Unexpected read ${path}`);
    },
    download: async (id) => (id === 31 ? images : markdown),
    read: (path) => readFileSync(path),
    wait: async () => {
      throw Error("Unexpected wait");
    },
    write: async (method, path, body) => {
      calls.push(`${method} ${path}`);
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
        expect(input.expectedHeadOid).toBe(base);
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
        pr.title = String(body.title);
        return pr;
      }
      if (path === "pulls/12/merge") {
        expect(body).toMatchObject({
          sha: head,
          merge_method: "squash",
          commit_title: `${pr.title} (#12)`,
        });
        return { merged: true, sha: merge };
      }
      throw Error("Unexpected write");
    },
  };
  return {
    api,
    tree,
    run,
    artifacts,
    signed,
    calls,
    pr,
    latest,
    workflows,
    move: () => {
      current = head;
    },
  };
}
it("creates one signed, bounded update and squashes only the checked revision", async () => {
  const f = fixture();
  await releasePr(env, f.api);
  expect(f.calls).toEqual([
    "POST git/refs",
    "POST graphql",
    "POST pulls",
    "PUT pulls/12/merge",
  ]);
  expect(f.signed.files.map((x) => x.filename).sort()).toEqual(
    [...pages].sort(),
  );
});
it("does nothing after the exact documents have landed", async () => {
  const f = fixture();
  const read = f.api.read;
  f.api.read = (path) => new Map(docs).get(path) ?? read(path);
  await releasePr(env, f.api);
  expect(f.calls).toEqual([]);
});
it.each([
  "disabled",
  "rerun",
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
  if (reason === "disabled") ctx.README_AUTO_PR = "false";
  if (reason === "rerun") ctx.GITHUB_RUN_ATTEMPT = "2";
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
it.each([
  "unsigned",
  "author",
  "parent",
  "stale main",
  "bad head",
  "failed",
  "push",
  "unknown",
])("leaves %s for human review", async (reason) => {
  const f = fixture();
  if (reason === "unsigned") f.signed.commit.verification.verified = false;
  if (reason === "author") f.signed.author.login = "another";
  if (reason === "parent") f.signed.parents = [{ sha: head }];
  if (reason === "bad head") f.pr.head.sha = base;
  const [ci, analysis] = f.workflows;
  if (!ci || !analysis) throw Error("Missing fixture");
  if (reason === "failed") analysis.conclusion = "failure";
  if (reason === "push") ci.event = "push";
  if (reason === "stale main" || reason === "unknown") {
    const write = f.api.write;
    f.api.write = async (method, path, body) => {
      const result = await write(method, path, body);
      if (path === "pulls") {
        if (reason === "unknown") throw Error("Connection lost");
        f.move();
      }
      return result;
    };
  }
  await expect(releasePr(env, f.api)).rejects.toThrow();
  expect(f.calls).not.toContain("PUT pulls/12/merge");
  expect(f.calls.filter((x) => x === "POST pulls").length).toBeLessThanOrEqual(
    1,
  );
});
it("includes an updated WebP and waits for a pending PR workflow before merging", async () => {
  const f = fixture();
  const old = f.tree.tree.find((r) => r.path === "docs/assets/open-dark.webp");
  if (!old) throw Error("Missing fixture");
  old.sha = createHash("sha1").update("blob 8\0previous").digest("hex");
  const read = f.api.read;
  f.api.read = (path) =>
    path === "docs/assets/open-dark.webp"
      ? Buffer.from("previous")
      : read(path);
  const [ci] = f.workflows;
  if (!ci) throw Error("Missing fixture");
  ci.status = "in_progress";
  let polls = 0;
  f.api.wait = async () => {
    expect(f.calls).not.toContain("PUT pulls/12/merge");
    ci.status = "completed";
    polls++;
  };
  expect(await releasePr(env, f.api)).toBe(merge);
  expect(polls).toBe(1);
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
  "missing check",
  "wrong merge",
  "branch conflict",
  "API errors",
])("stops safely on %s", async (reason) => {
  const f = fixture();
  const read = f.api.get,
    write = f.api.write;
  f.api.get = async (path) => {
    if (reason === "missing check" && path.includes("/jobs?"))
      return { jobs: [] };
    if (
      reason === "wrong merge" &&
      path.startsWith("actions/runs/50/artifacts")
    )
      return { artifacts: [] };
    return read(path);
  };
  f.api.write = async (method, path, body) => {
    const result = await write(method, path, body);
    if (reason === "branch conflict" && path === "git/refs")
      throw Error("Already exists");
    if (reason === "API errors" && path === "graphql") return { errors: [{}] };
    if (reason === "commit SHA" && path === "graphql") f.signed.sha = base;
    if (reason === "blob" && path === "graphql")
      for (const file of f.signed.files) file.sha = base;
    if (reason === "new release" && path === "pulls") f.latest.id++;
    return result;
  };
  await expect(releasePr(env, f.api)).rejects.toThrow();
  expect(f.calls).not.toContain("PUT pulls/12/merge");
});

const manual = {
  ...env,
  GITHUB_EVENT_NAME: "workflow_dispatch",
  REQUESTED_TAG: tag,
  README_OPERATION: "preview",
};

function existingPr(
  f: ReturnType<typeof fixture>,
  path: string,
  bytes: Buffer,
) {
  const read = f.api.get;
  f.api.get = async (route) => {
    if (route.startsWith("pulls?state=open&base=main&"))
      return [{ number: 94, head: { ref: "docs/readme-v789", repo } }];
    if (route.startsWith("pulls/94/files?"))
      return [
        {
          filename: path,
          status: "modified",
          sha: createHash("sha1")
            .update(`blob ${bytes.length}\0`)
            .update(bytes)
            .digest("hex"),
        },
      ];
    return read(route);
  };
}

function readmeBytes() {
  const bytes = new Map(docs).get("README.md");
  if (!bytes) throw Error("Missing README fixture");
  return bytes;
}

it("reports an overlapping PR in preview and stops automatic duplicate updates", async () => {
  const f = fixture();
  existingPr(f, "README.md", readmeBytes());
  expect(await releasePr(manual, f.api)).toMatchObject({ overlaps: [94] });
  await expect(releasePr(env, f.api)).rejects.toThrow("#94");
  expect(f.calls).toEqual([]);
});

it("allows an explicit replacement only if the overlapping file matches", async () => {
  const f = fixture(),
    publish = { ...manual, README_OPERATION: "publish" };
  existingPr(f, "README.md", Buffer.from("other edits"));
  await expect(releasePr(publish, f.api)).rejects.toThrow("#94");
  expect(f.calls).toEqual([]);
  existingPr(f, "README.md", readmeBytes());
  expect(await releasePr(publish, f.api)).toBe(merge);
});

it("allows unrelated changes and rechecks overlapping PRs before merging", async () => {
  const f = fixture(),
    write = f.api.write;
  existingPr(f, "mise.toml", Buffer.from("independent"));
  f.api.write = async (method, path, body) => {
    const result = await write(method, path, body);
    if (path === "pulls") existingPr(f, "README.md", Buffer.from("new edits"));
    return result;
  };
  await expect(releasePr(env, f.api)).rejects.toThrow("#94");
  expect(f.calls).toContain("POST pulls");
  expect(f.calls).not.toContain("PUT pulls/12/merge");
});

it("previews a specific published run without an App, secret or writes", async () => {
  const f = fixture();
  const result = await releasePr(
    { ...manual, README_AUTO_PR: "false", APP_SLUG: "" },
    f.api,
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
  ).toBe(merge);
  expect(f.pr.title).toBe(
    "docs(i18n): refresh six README downloads and artwork for v7.8.9",
  );
});

it.each([
  { REQUESTED_TAG: "v0.1.4" },
  { README_OPERATION: "other" },
  { README_OPERATION: "publish", README_AUTO_PR: "false" },
  { GITHUB_REF: "refs/heads/other" },
])("blocks unsafe manual input %o", async (overrides) => {
  const f = fixture();
  await expect(releasePr({ ...manual, ...overrides }, f.api)).rejects.toThrow();
  expect(f.calls).toEqual([]);
});

it("limits the App credential to a protected, opt-in default-branch workflow", () => {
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
  const preview = wf.jobs.preview;
  expect(preview.environment).toBeUndefined();
  expect(preview.if).toContain("inputs.operation == 'preview'");
  expect(JSON.stringify(preview)).not.toMatch(
    /secrets\.|APP_TOKEN|create-github-app-token/,
  );
  expect(preview.steps.at(-1).env.README_OPERATION).toBe("preview");
  expect(preview.steps.at(-1).run).toBe("mise run tools:readme:pr");
  expect(wf.jobs.update.environment).toBe("readme-update");
  expect(wf.jobs.update.if).not.toContain("inputs.operation == 'preview'");
  expect(wf.jobs.update.if).toContain("vars.README_AUTO_PR == 'true'");
  expect(wf.jobs.update.if).toContain(
    "github.event.workflow_run.event == 'release'",
  );
  const [checkout, , app, update] = wf.jobs.update.steps;
  expect(app.if).toContain("inputs.operation == 'publish'");
  expect(update.env.REQUESTED_TAG).toBe(expression("inputs.tag"));
  expect(checkout.with).toEqual({
    ref: expression("github.sha"),
    "persist-credentials": false,
  });
  expect(app.with).toMatchObject({
    "permission-contents": "write",
    "permission-pull-requests": "write",
  });
  expect(app.with.owner).toBeUndefined();
  expect(update.run).toBe("mise run tools:readme:pr");
});
