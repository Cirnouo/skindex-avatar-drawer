import { execFileSync } from "node:child_process";
import { createHash } from "node:crypto";
import { readArchive } from "./edge-archive.ts";
import {
  object,
  paged,
  positive,
  type ReadApi,
  repository,
} from "./release-source.ts";
// Do not launch credential UI, pass credentials as arguments or stream gh errors.
export function github(path: string) {
  return execFileSync(
    "gh",
    [
      "api",
      "--hostname",
      "github.com",
      "--method",
      "GET",
      `repos/${repository}/${path}`,
    ],
    {
      windowsHide: true,
      timeout: 60000,
      maxBuffer: 64 * 1024 * 1024,
      stdio: ["ignore", "pipe", "pipe"],
      env: {
        ...process.env,
        GH_PROMPT_DISABLED: "1",
        GH_NO_UPDATE_NOTIFIER: "1",
        GIT_TERMINAL_PROMPT: "0",
        GH_DEBUG: "",
      },
    },
  );
}

const digest = (data: Buffer) =>
  createHash("sha256").update(data).digest("hex");

export function only(rows: Record<string, unknown>[], name: string) {
  const selected = rows.filter((row) => row.name === name);
  if (selected.length !== 1 || !selected[0])
    throw Error("Missing or ambiguous evidence");
  return selected[0];
}
export function verifiedRun(raw: unknown, id: number, file: string) {
  const r = object(raw),
    repo = object(r.repository),
    head = object(r.head_repository);
  if (
    r.id !== id ||
    r.path !== `.github/workflows/${file}.yml` ||
    head.full_name !== repository ||
    repo.full_name !== repository ||
    positive(repo.id) !== head.id ||
    typeof r.head_sha !== "string" ||
    !/^[0-9a-f]{40}$/.test(r.head_sha)
  )
    throw Error("Unexpected workflow source");
  return { sha: r.head_sha, attempt: positive(r.run_attempt), run: r };
}

export async function archives(
  get: ReadApi,
  download: (id: number) => Promise<Buffer>,
  run: number,
  sha: string,
) {
  const rows = await paged(get, `actions/runs/${run}/artifacts`, "artifacts");
  async function read(name: string, paths: string[]) {
    const artifact = only(rows, name);
    const origin = object(artifact.workflow_run);
    if (
      artifact.expired !== false ||
      origin.id !== run ||
      origin.head_sha !== sha
    )
      throw Error("Artifact is expired or from a different run");
    const id = positive(artifact.id);
    const data = await download(id),
      sha256 = digest(data);
    if (`sha256:${sha256}` !== artifact.digest)
      throw Error("Artifact digest mismatch");
    return { id, sha256, files: readArchive(data, paths) };
  }
  return { rows, read };
}
