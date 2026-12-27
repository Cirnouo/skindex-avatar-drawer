import { BROWSER_TARGETS } from "../src/shared/constants.ts";

export const repository = "Cirnouo/skindex-avatar-drawer";
export type ReadApi = (path: string) => Promise<unknown>;
export type Evidence = Awaited<ReturnType<typeof sourceEvidence>>;

export function positive(value: unknown): number {
  if (typeof value !== "number" || !Number.isSafeInteger(value) || value <= 0)
    throw new Error("Missing or invalid identifier");
  return value;
}
export function object(value: unknown): Record<string, unknown> {
  if (!value || typeof value !== "object" || Array.isArray(value))
    throw new Error("Expected a GitHub object");
  return value as Record<string, unknown>;
}
export async function paged(get: ReadApi, path: string, key?: string) {
  const result: Record<string, unknown>[] = [];
  const separator = path.includes("?") ? "&" : "?";
  for (let page = 1; page <= 100; page++) {
    const raw = await get(`${path + separator}per_page=100&page=${page}`);
    const data = key ? object(raw)[key] : raw;
    if (!Array.isArray(data)) throw new Error(`Invalid list response: ${path}`);
    result.push(...data.map(object));
    if (data.length < 100) {
      if (
        key &&
        object(raw).total_count !== undefined &&
        object(raw).total_count !== result.length
      )
        throw new Error(`Incomplete result set: ${path}`);
      return result;
    }
  }
  throw new Error("Pagination limit exceeded");
}

export function assertDispatch(env: NodeJS.ProcessEnv) {
  const sha = env.GITHUB_SHA;
  if (
    env.GITHUB_EVENT_NAME !== "workflow_dispatch" ||
    env.GITHUB_REPOSITORY !== repository ||
    env.GITHUB_REF !== "refs/heads/main" ||
    env.GITHUB_WORKFLOW_REF !==
      `${repository}/.github/workflows/release.yml@refs/heads/main` ||
    !sha ||
    !/^[a-f0-9]{40}$/.test(sha)
  )
    throw new Error(
      "Expected a manual draft request on the upstream main branch",
    );
  return sha;
}
async function latest(
  get: ReadApi,
  sha: string,
  file: string,
  required: string[],
) {
  const path = `actions/workflows/${file}`;
  const workflow = object(await get(path));
  const runs = await paged(
    get,
    `${path}/runs?event=push&branch=main&head_sha=${sha}`,
    "workflow_runs",
  );
  // Pick the newest run before inspecting its conclusion. A partial rerun is not a full pass.
  const [run, second] = runs.sort(
    (a, b) => positive(b.run_number) - positive(a.run_number),
  );
  if (
    !run ||
    positive(run.run_number) === second?.run_number ||
    workflow.path !== `.github/workflows/${file}` ||
    run.workflow_id !== positive(workflow.id) ||
    run.path !== workflow.path ||
    run.event !== "push" ||
    run.head_branch !== "main" ||
    run.head_sha !== sha ||
    run.status !== "completed" ||
    run.conclusion !== "success"
  )
    throw new Error(`No complete successful main push: ${file}`);
  const repo = object(run.repository);
  const head = object(run.head_repository);
  if (
    repo.full_name !== repository ||
    head.full_name !== repository ||
    positive(repo.id) !== head.id
  )
    throw new Error("Unexpected workflow repository");
  const id = positive(run.id),
    attempt = positive(run.run_attempt);
  const jobs = await paged(
    get,
    `actions/runs/${id}/attempts/${attempt}/jobs`,
    "jobs",
  );
  for (const name of required) {
    const found = jobs.filter((job) => job.name === name);
    const job = found[0];
    if (
      !job ||
      found.length !== 1 ||
      job.run_id !== id ||
      job.run_attempt !== attempt ||
      job.head_sha !== sha ||
      job.status !== "completed" ||
      job.conclusion !== "success"
    )
      throw new Error(`Missing or unsuccessful job on this attempt: ${name}`);
  }
  return { run: { id, attempt }, repoId: repo.id };
}
// Published tags retain the evidence for their push even after main advances.
export async function buildEvidence(get: ReadApi, sha: string) {
  if (!/^[a-f0-9]{40}$/.test(sha)) throw new Error("Expected a full commit");
  const { run: ci, repoId } = await latest(get, sha, "ci.yml", [
    "Commit messages",
    "Quality",
    "Browser E2E",
  ]);
  const analysis = await latest(get, sha, "codeql.yml", [
    "CodeQL (javascript-typescript)",
    "CodeQL (actions)",
  ]);
  if (analysis.repoId !== repoId) throw new Error("Mismatched CodeQL origin");
  const artifacts = await paged(
    get,
    `actions/runs/${ci.id}/artifacts`,
    "artifacts",
  );
  const packages = BROWSER_TARGETS.map((browser) => {
    const prefix = `${browser}-extension-${sha}-${ci.id}-${ci.attempt}-`;
    const found = artifacts.filter(
      (a) => typeof a.name === "string" && a.name.startsWith(prefix),
    );
    const a = found[0];
    if (
      !a ||
      found.length !== 1 ||
      typeof a.name !== "string" ||
      !/^[\da-f]{64}$/.test(a.name.slice(prefix.length)) ||
      a.expired !== false ||
      typeof a.digest !== "string" ||
      !/^sha256:[\da-f]{64}$/.test(a.digest)
    )
      throw new Error(
        `Missing, duplicate, expired or malformed artifact: ${browser}`,
      );
    const run = object(a.workflow_run);
    if (
      run.id !== ci.id ||
      run.head_sha !== sha ||
      run.head_branch !== "main" ||
      run.repository_id !== repoId ||
      run.head_repository_id !== repoId
    )
      throw new Error(`Artifact origin mismatch: ${browser}`);
    return {
      browser,
      id: positive(a.id),
      name: a.name,
      container: a.digest,
      sha256: a.name.slice(prefix.length),
    };
  });
  if (new Set(packages.map((p) => p.id)).size !== packages.length)
    throw new Error("Duplicate artifact ID");
  return { sha, ci, codeql: analysis.run, packages };
}

export async function sourceEvidence(get: ReadApi, sha: string) {
  const evidence = await buildEvidence(get, sha);
  const branch = object(object(await get("git/ref/heads/main")).object);
  if (branch.type !== "commit" || branch.sha !== sha)
    throw new Error("main has changed");
  return evidence;
}
