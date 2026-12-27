import { createHash } from "node:crypto";
import { readdirSync, readFileSync, statSync } from "node:fs";
import { join } from "node:path";
import { readArchive } from "./edge-archive.ts";
import { type UploadIdentity, verifyAcceptedUpload } from "./edge-receipt.ts";
import {
  object,
  paged,
  positive,
  type ReadApi,
  repository,
} from "./release-source.ts";

const upload = "Upload the verified Chromium ZIP to the Edge draft";
const submit = "Submit the reviewed Partner Center draft for certification";
const limit = 64 * 1024;

// Require the immediate predecessor for this release. A later attempt might
// have changed the draft even if GitHub never recorded a successful receipt.
export async function recoverySource(
  get: ReadApi,
  raw: string,
  currentId: number,
  repositoryId: number,
  tag: string,
) {
  if (!/^[1-9]\d*$/.test(raw)) throw Error("Invalid source run");
  const id = positive(Number(raw));
  if (id === currentId) throw Error("Cannot recover this run");
  const path = "actions/runs/" + id;
  const source = object(await get(path));
  const title = "Edge store update for " + tag;
  const sha = source.head_sha;
  if (
    source.id !== id ||
    source.run_attempt !== 1 ||
    source.path !== ".github/workflows/edge-update.yml" ||
    source.event !== "workflow_dispatch" ||
    source.head_branch !== "main" ||
    source.display_title !== title ||
    source.status !== "completed" ||
    source.conclusion !== "failure" ||
    typeof sha !== "string" ||
    !/^[a-f0-9]{40}$/.test(sha) ||
    [object(source.repository), object(source.head_repository)].some(
      (repo) => repo.id !== repositoryId || repo.full_name !== repository,
    )
  )
    throw Error("Unexpected recovery source");
  const runs = await paged(
    get,
    "actions/workflows/edge-update.yml/runs?branch=main&event=workflow_dispatch",
    "workflow_runs",
  );
  const sequence = positive(source.run_number);
  const recent = runs.filter(
    (run) =>
      run.display_title === title && positive(run.run_number) >= sequence,
  );
  if (
    recent.length !== 2 ||
    !recent.some(
      (run) => run.id === currentId && positive(run.run_number) > sequence,
    ) ||
    !recent.some(
      (run) =>
        run.id === id &&
        run.run_number === sequence &&
        run.run_attempt === 1 &&
        run.head_sha === sha,
    )
  )
    throw Error("Source superseded or ambiguous");

  const jobs = await paged(get, path + "/attempts/1/jobs", "jobs");
  if (
    jobs.length !== 2 ||
    jobs.some(
      (job) =>
        job.run_id !== id ||
        job.run_attempt !== 1 ||
        job.head_sha !== sha ||
        job.status !== "completed",
    ) ||
    !jobs.some((job) => job.name === upload && job.conclusion === "failure") ||
    !jobs.some((job) => job.name === submit && job.conclusion === "skipped")
  )
    throw Error("Expected failed upload and skipped submission");
  for (const endpoint of ["approvals", "pending_deployments"]) {
    const list = await get(path + "/" + endpoint);
    if (!Array.isArray(list) || list.length !== 0)
      throw Error("Source review is not empty");
  }

  const files = await paged(get, path + "/artifacts", "artifacts");
  const file = files[0];
  if (
    files.length !== 1 ||
    !file ||
    file.name !== "edge-accepted-" + id + "-1" ||
    file.expired !== false ||
    positive(file.size_in_bytes) > limit ||
    typeof file.digest !== "string" ||
    !/^sha256:[a-f0-9]{64}$/.test(file.digest)
  )
    throw Error("Expected one unexpired acceptance archive");
  const origin = object(file.workflow_run);
  if (
    origin.id !== id ||
    origin.head_sha !== sha ||
    origin.head_branch !== "main" ||
    origin.repository_id !== repositoryId ||
    origin.head_repository_id !== repositoryId
  )
    throw Error("Acceptance archive origin mismatch");
  return {
    id,
    sha,
    artifact: positive(file.id),
    digest: file.digest.slice(7),
    size: file.size_in_bytes,
  };
}

export function recoveredOperation(
  temp: string,
  source: Awaited<ReturnType<typeof recoverySource>>,
  identity: UploadIdentity,
) {
  const folder = join(temp, "edge-recovery");
  const entries = readdirSync(folder, { withFileTypes: true });
  const entry = entries[0];
  if (entries.length !== 1 || !entry?.isFile())
    throw Error("Expected the original archive");
  const file = join(folder, entry.name);
  if (statSync(file).size !== source.size)
    throw Error("Acceptance size mismatch");
  const zip = readFileSync(file);
  if (createHash("sha256").update(zip).digest("hex") !== source.digest)
    throw Error("Acceptance archive digest mismatch");
  const bytes = readArchive(zip, ["accepted.json"]).get("accepted.json");
  if (!bytes || bytes.length > limit) throw Error("Missing acceptance record");
  return verifyAcceptedUpload(JSON.parse(bytes.toString("utf8")), {
    ...identity,
    runId: source.id,
    workflowSha: source.sha,
  });
}
