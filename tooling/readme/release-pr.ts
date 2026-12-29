import { createHash } from "node:crypto";
import { LOCALES } from "../../src/shared/constants.ts";
import { archives, verifiedRun } from "../actions-artifacts.ts";
import {
  object,
  paged,
  positive,
  type ReadApi,
  repository,
} from "../release-source.ts";
import { assetNames } from "./assets.ts";
import { updatePage, validateRelease } from "./downloads.ts";

export type ReleaseApi = {
  get: ReadApi;
  download: (id: number) => Promise<Buffer>;
  read: (path: string) => Buffer;
  post: (
    path: "git/refs" | "graphql" | "pulls",
    body: Record<string, unknown>,
  ) => Promise<unknown>;
};
const bot = "github-actions[bot]";
const review =
  "Select **Approve workflows to run** on the PR. Review the six READMEs and artwork, then use **Squash and merge** once all required checks pass.";
const oid = /^[a-f0-9]{40}$/;
const query = `mutation ($input: CreateCommitOnBranchInput!) {
 createCommitOnBranch(input: $input) { commit { oid } }
}`;

function origin(env: NodeJS.ProcessEnv) {
  const base = env.GITHUB_SHA;
  const manual = env.GITHUB_EVENT_NAME === "workflow_dispatch";
  const preview = manual && env.README_OPERATION === "preview";
  if (
    env.GITHUB_REPOSITORY !== repository ||
    env.GITHUB_REF !== "refs/heads/main" ||
    (manual
      ? !env.REQUESTED_TAG || (!preview && env.README_OPERATION !== "publish")
      : env.GITHUB_EVENT_NAME !== "workflow_run" ||
        env.README_OPERATION ||
        env.REQUESTED_TAG) ||
    env.GITHUB_RUN_ATTEMPT !== "1" ||
    !/^[1-9]\d*$/.test(env.ARTWORK_RUN ?? "") ||
    !/^[1-9]\d*$/.test(env.ARTWORK_ATTEMPT ?? "") ||
    !base ||
    !oid.test(base)
  )
    throw Error("Expected an authorized first run on main");
  return {
    base,
    preview,
    manual,
    id: positive(Number(env.ARTWORK_RUN)),
    attempt: positive(Number(env.ARTWORK_ATTEMPT)),
  };
}

function blob(bytes: Buffer) {
  return createHash("sha1")
    .update(`blob ${bytes.length}\0`)
    .update(bytes)
    .digest("hex");
}

async function plan(
  api: ReleaseApi,
  tag: string,
  sha: string,
  id: number,
  attempt: number,
) {
  const { read: load } = await archives(api.get, api.download, id, sha);
  const suffix = [tag, sha, id, attempt].join("-");
  const pages = LOCALES.map((l) =>
    l === "en" ? "README.md" : `.github/README.${l}.md`,
  );
  const { files: docs } = await load(`downloads-${suffix}`, [
    ...pages,
    "README.patch",
  ]);
  const { files: images } = await load(`readme-${suffix}`, assetNames);
  const changes = new Map<string, Buffer>();
  // Rebuild links from trusted main. The archive patch is never applied.
  for (const path of pages) {
    const old = api.read(path),
      text = old.toString("utf8");
    const previous = text.match(
      /\/releases\/download\/(v\d+\.\d+\.\d+)\//,
    )?.[1];
    if (!previous) throw Error(`Missing version in ${path}`);
    const next = Buffer.from(updatePage(text, previous, tag));
    if (!docs.get(path)?.equals(next))
      throw Error(`Unexpected README edits in ${path}`);
    if (!old.equals(next)) changes.set(path, next);
  }
  const tree = object(await api.get(`git/trees/${sha}?recursive=1`));
  if (tree.truncated !== false || !Array.isArray(tree.tree))
    throw Error("Incomplete release tree");
  const originals = new Map(
    tree.tree
      .map(object)
      .filter((r) => r.type === "blob")
      .map((r) => [r.path, r.sha]),
  );
  for (const [name, bytes] of images) {
    const path = `docs/assets/${name}`;
    const old = api.read(path);
    if (bytes.equals(old)) continue;
    if (originals.get(path) !== blob(old))
      throw Error(`Artwork changed on main since release: ${path}`);
    // SVG badges are already tracked and validated by the overview suite.
    if (
      !name.endsWith(".webp") ||
      bytes.toString("ascii", 0, 4) !== "RIFF" ||
      bytes.toString("ascii", 8, 12) !== "WEBP" ||
      bytes.readUInt32LE(4) !== bytes.length - 8
    )
      throw Error(`Unexpected artwork change in ${name}`);
    changes.set(path, bytes);
  }
  return changes;
}

function verifyCommit(
  raw: unknown,
  head: string,
  base: string,
  changes: Map<string, Buffer>,
) {
  const c = object(raw);
  if (
    c.sha !== head ||
    object(c.author).login !== bot ||
    object(object(c.commit).verification).verified !== true ||
    !Array.isArray(c.parents) ||
    c.parents.length !== 1 ||
    object(c.parents[0]).sha !== base ||
    !Array.isArray(c.files) ||
    c.files.length !== changes.size
  )
    throw Error("Unverified GitHub Actions commit or unexpected parent");
  const expected = new Map(changes);
  for (const file of c.files.map(object)) {
    const name = String(file.filename);
    const bytes = expected.get(name);
    if (!bytes || file.status !== "modified" || file.sha !== blob(bytes))
      throw Error("Unexpected commit contents");
    expected.delete(name);
  }
}

async function checkOpenPrs(
  get: ReadApi,
  changes: Map<string, Buffer>,
  preview: boolean,
) {
  const overlaps: number[] = [];
  if (!changes.size) return overlaps;
  for (const pr of await paged(get, "pulls?state=open&base=main")) {
    const number = positive(pr.number);
    const repo = object(pr.head).repo;
    if (!repo || object(repo).full_name !== repository) continue;
    const files = await paged(get, `pulls/${number}/files`);
    if (
      files.some(
        (file) =>
          changes.has(String(file.filename)) ||
          changes.has(String(file.previous_filename)),
      )
    ) {
      if (!preview)
        throw Error(`Review overlapping README changes in PR #${number}`);
      overlaps.push(number);
    }
  }
  return overlaps;
}

export async function releasePr(env: NodeJS.ProcessEnv, api: ReleaseApi) {
  const { base, id, attempt, preview, manual } = origin(env);
  const current = object(await api.get("releases/latest"));
  const tag = current.tag_name;
  if (typeof tag !== "string") throw Error("Missing release tag");
  validateRelease(tag, current);
  if (manual && env.REQUESTED_TAG !== tag)
    throw Error("Expected the latest release tag");
  const release = positive(current.id);
  const runPath = `actions/runs/${id}`;
  const sha = object(await api.get(`commits/refs/tags/${tag}`)).sha;
  if (typeof sha !== "string" || !oid.test(sha))
    throw Error("Missing tag commit");
  async function recheck() {
    const source = verifiedRun(await api.get(runPath), id, "artwork");
    const latest = object(await api.get("releases/latest"));
    validateRelease(String(tag), latest);
    if (
      latest.id !== release ||
      source.attempt !== attempt ||
      source.sha !== sha ||
      source.run.event !== "release" ||
      source.run.status !== "completed" ||
      source.run.conclusion !== "success" ||
      source.run.head_branch !== tag ||
      object(await api.get("commits/refs/heads/main")).sha !== base
    )
      throw Error("Release, artwork attempt or main changed");
  }
  await recheck();
  const changes = await plan(api, tag, sha, id, attempt);
  const overlaps = await checkOpenPrs(api.get, changes, preview);
  const title = `docs(i18n): refresh six README downloads and artwork for ${tag}`;
  if (preview)
    return {
      tag,
      title,
      count: changes.size,
      overlaps,
      files: [...changes.keys()].sort(),
    };
  if (!changes.size) return;
  await recheck();
  const branch = `docs/readme-${tag.replaceAll(".", "-")}`;
  const ref = `refs/heads/${branch}`;
  // Create only. A conflicting ref or an uncertain write needs manual inspection.
  const created = object(await api.post("git/refs", { ref, sha: base }));
  if (created.ref !== ref || object(created.object).sha !== base)
    throw Error("Unexpected branch");
  const input = {
    branch: { repositoryNameWithOwner: repository, branchName: branch },
    expectedHeadOid: base,
    message: { headline: title },
    fileChanges: {
      additions: Array.from(changes, ([path, bytes]) => ({
        path,
        contents: bytes.toString("base64"),
      })),
    },
  };
  const result = object(
    await api.post("graphql", { query, variables: { input } }),
  );
  if (result.errors) throw Error("Commit creation failed");
  const commit = object(
    object(object(result.data).createCommitOnBranch).commit,
  );
  const head = commit.oid;
  if (typeof head !== "string" || !oid.test(head))
    throw Error("Missing signed commit");
  verifyCommit(await api.get(`commits/${head}`), head, base, changes);
  await checkOpenPrs(api.get, changes, false);
  await recheck();
  const tip = object(await api.get(`git/ref/heads/${branch}`));
  if (object(tip.object).sha !== head)
    throw Error("Branch changed before PR creation");
  const link = `https://github.com/${repository}/actions/runs/${id}/attempts/${attempt}`;
  const opened = object(
    await api.post("pulls", {
      title,
      base: "main",
      head: branch,
      body: `## Problem and result\n\nRefresh the six overviews for ${tag} from [Release artwork](${link}). Only versioned downloads and managed images are eligible.\n\n## Verification\n\nVerified both archive digests and inventories, reconstructed the links from main and checked all ${changes.size} changed files against signed commit ${head}. CI requires maintainer approval.\n\n## Review notes\n\nNo changes to extension behavior or permissions. ${review}`,
    }),
  );
  const number = positive(opened.number);
  // CI can still be waiting for human approval when this job finishes.
  const pr = object(await api.get(`pulls/${number}`));
  const baseRef = object(pr.base),
    headRef = object(pr.head);
  if (
    pr.number !== number ||
    pr.state !== "open" ||
    pr.draft !== false ||
    pr.title !== title ||
    object(pr.user).login !== bot ||
    headRef.sha !== head ||
    headRef.ref !== branch ||
    baseRef.ref !== "main" ||
    baseRef.sha !== base ||
    object(headRef.repo).full_name !== repository ||
    object(baseRef.repo).full_name !== repository
  )
    throw Error(`Pull request changed. Inspect PR #${number} before recovery.`);
  return { number, head, tag, title, count: changes.size };
}

export function formatPrReport(result: Awaited<ReturnType<typeof releasePr>>) {
  if (!result) return "All release files already match.";
  if ("number" in result)
    return [
      `## [README PR #${result.number} for ${result.tag}](https://github.com/${repository}/pull/${result.number})`,
      "",
      `Verified ${result.count} files in the signed commit ${result.head} by ${bot}.`,
      "",
      review,
    ].join("\n");
  return [
    `## Preview of ${result.title}`,
    "",
    `${result.count} changed files. No branch, commit or pull request created.`,
    "",
    ...result.overlaps.map((n) => `Overlapping changes in PR #${n}.`),
    "",
    ...result.files.map((name) => `- ${name}`),
  ].join("\n");
}
