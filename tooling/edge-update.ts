import { createHash } from "node:crypto";
import { setTimeout as pause } from "node:timers/promises";
import { checkProgress } from "./release.ts";
import {
  buildEvidence,
  object,
  positive,
  type ReadApi,
  repository,
} from "./release-source.ts";

const product = "bf4b3b91-e17b-4a09-9c37-39d6ea54b108";
const submissions = `https://api.addons.microsoftedge.microsoft.com/v1/products/${product}/submissions`;
const api = `https://api.github.com/repos/${repository}/`;
const hex = /^[a-f0-9]{64}$/;
type Request = (url: string, init: RequestInit) => Promise<Response>;

function metadata(file: Record<string, unknown>) {
  const hash = String(file.digest).slice(7);
  if (
    file.state !== "uploaded" ||
    file.digest !== `sha256:${hash}` ||
    !hex.test(hash)
  )
    throw new Error("Missing release digest");
  return { id: positive(file.id), size: positive(file.size), hash };
}

async function download(
  request: Request,
  token: string,
  file: ReturnType<typeof metadata>,
) {
  let response = await request(`${api}releases/assets/${file.id}`, {
    headers: {
      Authorization: `Bearer ${token}`,
      Accept: "application/octet-stream",
    },
    redirect: "manual",
    signal: AbortSignal.timeout(30000),
  });
  if (response.status === 302) {
    const target = new URL(response.headers.get("location") ?? "");
    // The GitHub token must never follow the signed CDN URL.
    if (
      target.origin !== "https://release-assets.githubusercontent.com" ||
      target.username ||
      target.password
    )
      throw new Error("Unexpected asset redirect");
    response = await request(target.href, {
      redirect: "error",
      signal: AbortSignal.timeout(30000),
    });
  }
  if (response.status !== 200)
    throw new Error("Cannot download verified release asset");
  const data = Buffer.from(await response.arrayBuffer());
  if (
    data.length !== file.size ||
    createHash("sha256").update(data).digest("hex") !== file.hash
  )
    throw new Error("Release asset integrity check failed");
  return data;
}

async function tagCommit(get: ReadApi, tag: string) {
  const ref = object(await get(`git/ref/tags/${tag}`));
  if (ref.ref !== `refs/tags/${tag}`) throw new Error("Unexpected release ref");
  let target = object(ref.object);
  if (target.type === "tag") {
    if (typeof target.sha !== "string" || !/^[a-f0-9]{40}$/.test(target.sha))
      throw new Error("Invalid tag object ID");
    const annotation = object(await get(`git/tags/${target.sha}`));
    if (annotation.sha !== target.sha || annotation.tag !== tag)
      throw new Error("Mismatched annotated tag");
    target = object(annotation.object);
  }
  if (target.type !== "commit" || typeof target.sha !== "string")
    throw new Error("Release tag must resolve to a commit");
  return target.sha;
}

async function releasePackage(
  request: Request,
  token: string,
  tag: string,
  expected: string,
) {
  const get = (path: string) => github(request, token, path);
  const release = object(await get("releases/latest"));
  const releaseId = positive(release.id);
  const { assets } = release;
  if (
    release.tag_name !== tag ||
    !release.published_at ||
    release.immutable !== true ||
    release.prerelease !== false ||
    release.draft !== false ||
    !Array.isArray(assets) ||
    assets.length !== 3
  )
    throw new Error("Expected the latest immutable stable release");
  const files = assets.map(object);
  const find = (name: string) =>
    metadata(object(files.find((f) => f.name === name)));
  const chromiumName = `skindex-avatar-drawer-${tag}-chromium.zip`;
  const firefoxName = `skindex-avatar-drawer-${tag}-firefox.zip`;
  const chromium = find(chromiumName),
    firefox = find(firefoxName);
  if (chromium.hash !== expected)
    throw new Error("The reviewed ZIP digest does not match");
  const checksums = find("SHA256SUMS.txt");
  if (new Set([chromium.id, firefox.id, checksums.id]).size !== 3)
    throw new Error("Duplicate release asset ID");
  const tagSha = await tagCommit(get, tag);
  const { packages } = await buildEvidence(get, tagSha);
  for (const pkg of packages) {
    const published = pkg.browser === "firefox" ? firefox : chromium;
    if (pkg.sha256 !== published.hash)
      throw new Error("Published ZIP differs from the verified CI build");
  }
  const sums = await download(request, token, checksums);
  if (
    sums.toString() !==
    `${chromium.hash}  ${chromiumName}\n${firefox.hash}  ${firefoxName}\n`
  )
    throw new Error("Unexpected release checksums");
  const zip = await download(request, token, chromium);
  return { zip, releaseId, tagSha, assetId: chromium.id };
}

async function github(
  request: Request,
  token: string,
  path: string,
): Promise<unknown> {
  const response = await request(api + path, {
    headers: {
      Authorization: `Bearer ${token}`,
      Accept: "application/vnd.github+json",
    },
    redirect: "error",
    signal: AbortSignal.timeout(20000),
  });
  if (response.status !== 200)
    throw new Error("GitHub verification unavailable");
  return response.json();
}

async function requireApproval(request: Request, token: string, runId: string) {
  const history = await github(
    request,
    token,
    `actions/runs/${runId}/approvals`,
  );
  if (
    !Array.isArray(history) ||
    !history
      .map(object)
      .some(
        (review) =>
          review.state === "approved" &&
          Array.isArray(review.environments) &&
          review.environments.map(object).some((e) => e.name === "edge-submit"),
      )
  )
    throw new Error("Missing edge-submit approval in this run");
}

export async function updateEdge(
  phase: "upload" | "submit",
  env: NodeJS.ProcessEnv,
  request: Request = fetch,
  wait: (ms: number) => Promise<void> = pause,
) {
  const {
    EDGE_CLIENT_ID: client,
    EDGE_API_KEY: key,
    GH_TOKEN: token,
    EDGE_TAG: tag,
    EDGE_SHA256: expected,
    GITHUB_RUN_ID: run,
  } = env;
  if (
    (phase !== "upload" && phase !== "submit") ||
    env.GITHUB_EVENT_NAME !== "workflow_dispatch" ||
    env.GITHUB_REPOSITORY !== repository ||
    env.GITHUB_WORKFLOW_REF !==
      `${repository}/.github/workflows/edge-update.yml@refs/heads/main` ||
    env.GITHUB_REF !== "refs/heads/main" ||
    env.GITHUB_RUN_ATTEMPT !== "1" ||
    !run ||
    !/^\d+$/.test(run) ||
    !client ||
    !key ||
    !token ||
    !tag ||
    !tag.startsWith("v") ||
    !expected ||
    !hex.test(expected)
  )
    throw new Error(
      "Expected a fresh manual run on main with release evidence and Edge credentials",
    );
  checkProgress(tag.slice(1), "first");
  if (phase === "submit") await requireApproval(request, token, run);
  const { zip } = await releasePackage(request, token, tag, expected);
  const upload = phase === "upload";
  const endpoint = upload ? `${submissions}/draft/package` : submissions;
  const headers = { Authorization: `ApiKey ${key}`, "X-ClientID": client };
  // Ambiguous POST outcomes require a maintainer to inspect Partner Center.
  const response = await request(endpoint, {
    method: "POST",
    headers: {
      ...headers,
      "Content-Type": upload ? "application/zip" : "application/json",
    },
    body: upload
      ? Uint8Array.from(zip)
      : JSON.stringify({
          notes: `Skindex Avatar Drawer ${tag}. Open the Skindex Avatar Maker, choose a 64 x 64 PNG skin and draw the preview. Saving is a separate website action.`,
        }),
    redirect: "error",
    signal: AbortSignal.timeout(60000),
  });
  const id = response.headers.get("location");
  if (response.status !== 202 || !id || !/^[a-zA-Z0-9_-]{1,128}$/.test(id))
    throw new Error("Unconfirmed Edge operation");
  for (let attempt = 0; attempt < 40; attempt++) {
    await wait(6000);
    const poll = await request(`${endpoint}/operations/${id}`, {
      headers,
      redirect: "error",
      signal: AbortSignal.timeout(15000),
    });
    if (poll.status !== 200) throw new Error("Cannot verify Edge operation");
    const state = object(await poll.json());
    if (state.id !== id) throw new Error("Mismatched operation ID");
    if (state.status === "Succeeded") return;
    if (state.status !== "InProgress")
      throw new Error("Edge operation did not succeed");
  }
  throw new Error("Timed out waiting for Edge");
}
