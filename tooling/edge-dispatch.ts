import { setTimeout as pause } from "node:timers/promises";
import { checkProgress } from "./release.ts";
import {
  object,
  paged,
  positive,
  type ReadApi,
  repository,
} from "./release-source.ts";

const workflow = "edge-update.yml";
const releaseTag = /^v(?:0|[1-9]\d*)\.(?:0|[1-9]\d*)\.(?:0|[1-9]\d*)$/;

function stable(raw: unknown, id: number, tag: string) {
  const release = object(raw);
  if (
    release.id !== id ||
    release.tag_name !== tag ||
    release.draft !== false ||
    release.prerelease !== false ||
    release.immutable !== true ||
    !release.published_at ||
    !Array.isArray(release.assets)
  )
    throw Error("Expected a published immutable stable release");
  const packages = release.assets
    .map(object)
    .filter(
      (asset) =>
        asset.name === "skindex-avatar-drawer-" + tag + "-chromium.zip",
    );
  const file = packages[0];
  if (
    packages.length !== 1 ||
    !file ||
    file.state !== "uploaded" ||
    typeof file.digest !== "string" ||
    !/^sha256:[a-f0-9]{64}$/.test(file.digest)
  )
    throw Error("Expected one versioned Chromium ZIP and digest");
  return {
    id: positive(file.id),
    size: positive(file.size),
    sha256: file.digest.slice(7),
  };
}

export async function dispatchEdge(
  env: NodeJS.ProcessEnv,
  payload: unknown,
  get: ReadApi,
  write: (body: unknown) => Promise<unknown>,
  wait: (ms: number) => Promise<void> = pause,
) {
  const event = object(payload),
    release = object(event.release),
    tag = release.tag_name,
    id = positive(release.id);
  if (
    env.EDGE_AUTO_UPLOAD !== "true" ||
    env.GITHUB_REPOSITORY !== repository ||
    object(event.repository).full_name !== repository ||
    env.GITHUB_EVENT_NAME !== "release" ||
    event.action !== "published" ||
    env.GITHUB_RUN_ATTEMPT !== "1" ||
    typeof tag !== "string" ||
    !releaseTag.test(tag) ||
    env.GITHUB_REF !== "refs/tags/" + tag ||
    !env.GITHUB_SHA ||
    !/^[a-f0-9]{40}$/.test(env.GITHUB_SHA) ||
    env.GITHUB_WORKFLOW_REF !==
      repository + "/.github/workflows/edge-dispatch.yml@" + env.GITHUB_REF
  )
    throw Error("Unexpected Edge publication event");
  checkProgress(tag.slice(1), "0.1.1");

  // A published event can precede the immutable flag and asset list on reads.
  // Resolve the authoritative release by ID and require the same latest release.
  if (
    release.draft !== false ||
    release.prerelease !== false ||
    !release.published_at
  )
    throw Error("Not a stable publication");
  const runs = await paged(
    get,
    "actions/workflows/" +
      workflow +
      "/runs?branch=main&event=workflow_dispatch",
    "workflow_runs",
  );
  if (runs.some((run) => run.display_title === "Edge store update for " + tag))
    throw Error(
      "Existing Edge run for this release. Inspect it before manual recovery.",
    );
  for (const delay of [0, 1000, 2000, 4000, 8000, 16000]) {
    if (delay) await wait(delay);
    const current = object(await get("releases/" + id)),
      latest = object(await get("releases/latest"));
    if (current.id !== id || current.tag_name !== tag)
      throw Error("Release identity mismatch");
    if (
      latest.id !== id ||
      current.immutable !== true ||
      latest.immutable !== true
    )
      continue;
    const file = stable(current, id, tag),
      live = stable(latest, id, tag);
    if (
      live.id !== file.id ||
      live.size !== file.size ||
      file.sha256 !== live.sha256 ||
      object(await get("commits/refs/tags/" + tag)).sha !== env.GITHUB_SHA
    )
      throw Error("Release evidence changed");
    const result = object(
      await write({ ref: "main", inputs: { tag, sha256: file.sha256 } }),
    );
    const link =
      "https://github.com/" +
      repository +
      "/actions/runs/" +
      positive(result.workflow_run_id);
    if (result.html_url !== link) throw Error("Unknown dispatch outcome");
    return link;
  }
  throw Error("Could not verify the latest stable release");
}

export async function dispatchPublication(
  env: NodeJS.ProcessEnv,
  event: unknown,
  request: typeof fetch = fetch,
) {
  const token = env.GH_TOKEN;
  if (!token) throw Error("Missing GitHub authorization");
  async function api(path: string, body?: unknown) {
    const response = await request(
      "https://api.github.com/repos/" + repository + "/" + path,
      {
        method: body ? "POST" : "GET",
        redirect: "error",
        signal: AbortSignal.timeout(20000),
        headers: {
          Authorization: "Bearer " + token,
          Accept: "application/vnd.github+json",
          "X-GitHub-Api-Version": "2026-03-10",
          "Content-Type": "application/json",
        },
        body: body ? JSON.stringify(body) : undefined,
      },
    );
    if (response.status !== 200)
      throw Error(
        "GitHub request failed. Inspect existing runs before manual recovery.",
      );
    return response.json();
  }
  return dispatchEdge(env, event, api, (body) =>
    api("actions/workflows/" + workflow + "/dispatches", body),
  );
}
