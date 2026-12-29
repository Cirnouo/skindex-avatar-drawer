import { createHash } from "node:crypto";
import { APP_VERSION, LOCALES } from "../src/shared/constants.ts";
import { archives, verifiedRun } from "./actions-artifacts.ts";
import { assetNames, themes } from "./readme/assets.ts";
import { updatePage, validateRelease } from "./readme/downloads.ts";
import { checkProgress, releaseNotes } from "./release.ts";
import { checkBaseline } from "./release-draft.ts";
import {
  object,
  paged,
  positive,
  type ReadApi,
  repository,
} from "./release-source.ts";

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
  "Select **Approve workflows to run** on the PR. Review the version, changelog, six READMEs and artwork, then use **Squash and merge** once all required checks pass.";
const oid = /^[a-f0-9]{40}$/;
const query = `mutation ($input: CreateCommitOnBranchInput!) {
 createCommitOnBranch(input: $input) { commit { oid } }
}`;

function origin(env: NodeJS.ProcessEnv) {
  const {
    GITHUB_SHA: base,
    RELEASE_VERSION: version,
    GITHUB_JOB: job,
    RELEASE_OPERATION: operation,
  } = env;
  const preview = operation === "preview";
  if (
    env.GITHUB_ACTIONS !== "true" ||
    env.GITHUB_REPOSITORY !== repository ||
    env.GITHUB_WORKFLOW_REF !==
      `${repository}/.github/workflows/prepare-release.yml@refs/heads/main` ||
    env.GITHUB_REF !== "refs/heads/main" ||
    env.GITHUB_EVENT_NAME !== "workflow_dispatch" ||
    env.GITHUB_RUN_ATTEMPT !== "1" ||
    !/^[1-9]\d*$/.test(env.GITHUB_RUN_ID ?? "") ||
    (job !== "render" && job !== "publish") ||
    (preview ? job !== "render" : operation !== "open-pr") ||
    !base ||
    !oid.test(base) ||
    !version
  )
    throw Error("Expected the first Prepare release dispatch on main");
  checkProgress(version, APP_VERSION);
  return {
    base,
    version,
    id: positive(Number(env.GITHUB_RUN_ID)),
    preview,
    job,
  };
}

// Use the dispatch date for both checkouts even if rendering crosses midnight.
function runDate(created: unknown) {
  if (
    typeof created !== "string" ||
    !/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}Z$/.test(created)
  )
    throw Error("Missing release preparation time");
  return new Intl.DateTimeFormat("sv-SE", { timeZone: "Asia/Shanghai" }).format(
    new Date(created),
  );
}

function candidate(
  read: ReleaseApi["read"],
  version: string,
  date: string,
  preview: boolean,
) {
  const changes = new Map<string, Buffer>();
  const pkg = read("package.json").toString("utf8");
  const shared = "src/shared/constants.ts";
  const constants = read(shared).toString("utf8");
  const updated = pkg.replace(
    /^( {2}"version": )"[^"]+",$/m,
    `$1"${version}",`,
  );
  const from = `export const APP_VERSION = "${APP_VERSION}";`;
  if (
    JSON.parse(pkg).version !== APP_VERSION ||
    JSON.parse(updated).version !== version ||
    !constants.startsWith(`${from}\n`)
  )
    throw Error("Unexpected version in package or shared constants");
  changes.set("package.json", Buffer.from(updated));
  changes.set(
    shared,
    Buffer.from(
      constants.replace(from, `export const APP_VERSION = "${version}";`),
    ),
  );

  const history = read("CHANGELOG.md").toString("utf8");
  const heading = "## [Unreleased]\n";
  const start = history.indexOf(heading);
  const end = history.indexOf("\n## [", start + heading.length);
  if (
    start < 0 ||
    end < 0 ||
    !history.startsWith(`\n## [${APP_VERSION}] - `, end) ||
    history.indexOf(heading, start + 1) !== -1
  )
    throw Error("Unexpected changelog baseline");
  const body = history.slice(start + heading.length, end).trim();
  if (body) {
    const next = `${history.slice(0, start)}${heading}\n## [${version}] - ${date}\n\n${body}\n${history.slice(end)}`;
    releaseNotes(version, version, APP_VERSION, next);
    changes.set("CHANGELOG.md", Buffer.from(next));
  } else if (!preview)
    throw Error(
      "Add reviewed changes under Unreleased before opening a release PR",
    );

  for (const locale of LOCALES) {
    const path = locale === "en" ? "README.md" : `.github/README.${locale}.md`;
    const page = updatePage(
      read(path).toString("utf8"),
      `v${APP_VERSION}`,
      `v${version}`,
    );
    changes.set(path, Buffer.from(page));
  }
  return changes;
}

async function addImages(
  env: NodeJS.ProcessEnv,
  api: ReleaseApi,
  id: number,
  base: string,
  name: string,
  changes: Map<string, Buffer>,
) {
  const { read } = await archives(api.get, api.download, id, base);
  const archive = await read(name, assetNames);
  if (
    String(archive.id) !== env.ARTIFACT_ID ||
    archive.sha256 !== env.ARTIFACT_DIGEST
  )
    throw Error("Image archive differs from the render job");
  for (const [file, bytes] of archive.files) {
    const path = `docs/assets/${file}`;
    if (bytes.equals(api.read(path))) continue;
    if (
      !file.endsWith(".webp") ||
      bytes.length < 21 ||
      bytes.toString("latin1", 0, 4) !== "RIFF" ||
      bytes.toString("latin1", 8, 12) !== "WEBP" ||
      bytes.readUInt32LE(4) !== bytes.length - 8 ||
      !["VP8 ", "VP8L", "VP8X"].includes(bytes.toString("latin1", 12, 16)) ||
      bytes.readUInt32LE(16) === 0 ||
      bytes.readUInt32LE(16) > bytes.length - 20
    )
      throw Error(`Unexpected artwork change in ${file}`);
    changes.set(path, bytes);
  }
  // The renderer checks that the version label is visible in each popup.
  for (const locale of LOCALES) {
    for (const theme of themes) {
      const path = `docs/assets/${locale}/preview-${theme}.webp`;
      if (!changes.has(path))
        throw Error(`Unchanged versioned preview: ${path}`);
    }
  }
}

function blob(bytes: Buffer) {
  return createHash("sha1")
    .update(`blob ${bytes.length}\0`)
    .update(bytes)
    .digest("hex");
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

async function checkOpenPrs(get: ReadApi, changes: Map<string, Buffer>) {
  for (const pr of await paged(get, "pulls?state=open&base=main")) {
    const head = object(pr.head);
    if (!head.repo || object(head.repo).full_name !== repository) continue;
    const number = positive(pr.number);
    if (String(head.ref).startsWith("release/"))
      throw Error(`Review open release PR #${number}`);
    const files = await paged(get, `pulls/${number}/files`);
    if (
      files.some(
        (file) =>
          changes.has(String(file.filename)) ||
          changes.has(String(file.previous_filename)),
      )
    )
      throw Error(`Review overlapping changes in PR #${number}`);
  }
}

export async function releasePr(env: NodeJS.ProcessEnv, api: ReleaseApi) {
  const { base, version, id, preview, job } = origin(env);
  const run = verifiedRun(
    await api.get(`actions/runs/${id}`),
    id,
    "prepare-release",
  );
  if (
    run.sha !== base ||
    run.attempt !== 1 ||
    run.run.event !== "workflow_dispatch" ||
    run.run.head_branch !== "main"
  )
    throw Error("Unexpected release preparation run");
  const date = runDate(run.run.created_at);
  const tag = `v${version}`,
    branch = `release/${version}`;
  const artifact = `release-readme-${tag}-${base}-${id}-1`;
  const title = `chore(release): prepare version ${version}`;
  const changes = candidate(api.read, version, date, preview);
  const baseline = `v${APP_VERSION}`;
  async function recheck(expectedId?: number) {
    const latest = object(await api.get("releases/latest"));
    validateRelease(baseline, latest);
    const releases = await paged(api.get, "releases");
    checkBaseline(releases, APP_VERSION);
    if (
      (expectedId !== undefined && latest.id !== expectedId) ||
      releases.some((r) => r.tag_name === tag) ||
      (await paged(api.get, "tags")).some((t) => t.name === tag) ||
      object(await api.get("commits/refs/heads/main")).sha !== base
    )
      throw Error("Release, target tag or main changed");
    return positive(latest.id);
  }
  const release = await recheck();
  if ((await paged(api.get, "branches")).some((b) => b.name === branch))
    throw Error(`Branch ${branch} already exists`);
  if (job === "render") {
    if (!preview) await checkOpenPrs(api.get, changes);
    return { staged: changes, artifact, title, tag, preview };
  }
  await addImages(env, api, id, base, artifact, changes);
  await checkOpenPrs(api.get, changes);
  await recheck(release);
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
  await checkOpenPrs(api.get, changes);
  await recheck(release);
  const tip = object(await api.get(`git/ref/heads/${branch}`));
  if (object(tip.object).sha !== head)
    throw Error("Branch changed before PR creation");
  const link = `https://github.com/${repository}/actions/runs/${id}`;
  const opened = object(
    await api.post("pulls", {
      title,
      base: "main",
      head: branch,
      body: [
        "## Problem and result",
        `Prepare ${tag} relative to [${baseline}](https://github.com/${repository}/releases/tag/${baseline}). This changes the package version, shared constant, changelog, six localized download sections and generated README images.`,
        "## Verification",
        `[Prepare release](${link}) rendered the candidate on ${base}. Checked the image archive and all ${changes.size} files in signed commit ${head}. CI still needs maintainer approval.`,
        "## Review notes",
        review,
        `Downloads for ${tag} will be unavailable between merge and publication. Wait for main CI, review the merged SHA and prepare the Release draft separately.`,
      ].join("\n\n"),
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
  if (result.staged) {
    return [
      `## ${result.preview ? "Preview" : "Render"} · ${result.tag}`,
      result.staged.has("CHANGELOG.md")
        ? "Prepared the changelog from Unreleased."
        : "Unreleased is empty. This preview cannot become a PR until release notes are ready.",
      `Planned commit · ${result.title}`,
      ...[...result.staged.keys()].map((path) => `- ${path}`),
      "",
      `The render job stages the six-language artwork in \`${result.artifact}\`.`,
      result.preview
        ? "No branch, commit, PR, tag or release is created."
        : "The next job will verify the images and open the PR.",
    ].join("\n");
  }
  return [
    `## [Release PR #${result.number} for ${result.tag}](https://github.com/${repository}/pull/${result.number})`,
    "",
    `Verified ${result.count} files in signed commit ${result.head} by ${bot}.`,
    "",
    review,
    "",
    "The versioned downloads will become available after publication. Prepare the draft from the merged main commit.",
  ].join("\n");
}
