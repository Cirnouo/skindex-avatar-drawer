import { createHash } from "node:crypto";
import {
  appendFileSync,
  mkdirSync,
  readFileSync,
  writeFileSync,
} from "node:fs";
import { join } from "node:path";
import { setTimeout as pause } from "node:timers/promises";
import { activeRun, requireApproval } from "./edge-approval.ts";
import {
  acceptedId,
  confirmOperation,
  Progress,
  type Request,
} from "./edge-operation.ts";
import { verifyAcceptedUpload, verifyUploadReceipt } from "./edge-receipt.ts";
import { recoveredOperation, recoverySource } from "./edge-recovery.ts";
import { checkProgress } from "./release.ts";
import {
  buildEvidence,
  object,
  positive,
  type ReadApi,
  repository,
} from "./release-source.ts";

export const product = "bf4b3b91-e17b-4a09-9c37-39d6ea54b108";
const submissions = `https://api.addons.microsoftedge.microsoft.com/v1/products/${product}/submissions`;
const api = `https://api.github.com/repos/${repository}/`;
const hex = /^[a-f0-9]{64}$/;
type Phase = "upload" | "source" | "confirm" | "submit";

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

async function latestRelease(get: ReadApi, tag: string, expected: string) {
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
  return { releaseId, chromium, firefox, chromiumName, firefoxName, checksums };
}

async function releasePackage(
  get: ReadApi,
  request: Request,
  token: string,
  tag: string,
  expected: string,
) {
  const { releaseId, chromium, firefox, chromiumName, firefoxName, checksums } =
    await latestRelease(get, tag, expected);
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

function receiptDigest(contents: Buffer | string) {
  return createHash("sha256").update(contents).digest("hex");
}

export async function updateEdge(
  phase: Phase,
  env: NodeJS.ProcessEnv,
  request: Request = fetch,
  wait: (ms: number) => Promise<void> = pause,
  onFailure?: (diagnostic: string) => void,
) {
  const progress = new Progress();
  try {
    await execute(phase, env, request, wait, progress);
  } catch (error) {
    const diagnostic = progress.diagnostic();
    onFailure?.(diagnostic);
    if (env.GITHUB_STEP_SUMMARY && progress.stage !== "context") {
      try {
        appendFileSync(
          env.GITHUB_STEP_SUMMARY,
          `Edge ${phase} failed · \`${diagnostic}\`\n\n`,
        );
      } catch {
        // Preserve the original failure when the summary cannot be written.
      }
    }
    throw error;
  }
}

async function execute(
  phase: Phase,
  env: NodeJS.ProcessEnv,
  request: Request,
  wait: (ms: number) => Promise<void>,
  progress: Progress,
) {
  const {
    EDGE_CLIENT_ID: client,
    EDGE_API_KEY: key,
    GH_TOKEN: token,
    EDGE_TAG: tag,
    EDGE_SHA256: expected,
    GITHUB_RUN_ID: run,
    GITHUB_SHA: workflowSha,
    GITHUB_REPOSITORY_ID: repo,
    RUNNER_TEMP: temp,
    GITHUB_OUTPUT: output,
    GITHUB_STEP_SUMMARY: summary,
    EDGE_RECOVER_FROM_RUN: from,
    EDGE_SOURCE_DIGEST: sourceDigest,
  } = env;
  if (
    (phase !== "upload" &&
      phase !== "confirm" &&
      phase !== "submit" &&
      phase !== "source") ||
    (phase === "upload" && !!from) ||
    (phase === "source" && !from) ||
    (from && env.EDGE_ACCEPTED_SHA256) ||
    (!from && sourceDigest) ||
    env.GITHUB_ACTIONS !== "true" ||
    env.GITHUB_JOB !== (phase === "submit" ? "submit" : "upload") ||
    env.GITHUB_EVENT_NAME !== "workflow_dispatch" ||
    env.GITHUB_REPOSITORY !== repository ||
    env.GITHUB_WORKFLOW_REF !==
      `${repository}/.github/workflows/edge-update.yml@refs/heads/main` ||
    env.GITHUB_REF !== "refs/heads/main" ||
    env.GITHUB_RUN_ATTEMPT !== "1" ||
    !run ||
    !/^[1-9]\d*$/.test(run) ||
    !repo ||
    !/^[1-9]\d*$/.test(repo) ||
    !workflowSha ||
    !/^[a-f0-9]{40}$/.test(workflowSha) ||
    !temp ||
    !output ||
    !summary ||
    !token ||
    !tag ||
    !tag.startsWith("v")
  )
    throw new Error(
      "Expected a fresh dispatch on main with release evidence and Edge credentials",
    );
  checkProgress(tag.slice(1), "first");
  const runId = positive(Number(run));
  const repositoryId = positive(Number(repo));
  const get = (path: string) => github(request, token, path);
  progress.enter("recovery-source");
  const source = from
    ? await recoverySource(get, from, runId, repositoryId, tag)
    : undefined;
  if (phase === "source") {
    if (!source) throw Error("Missing recovery source");
    await activeRun(get, runId, workflowSha, repositoryId);
    appendFileSync(
      output,
      `source_artifact=${source.artifact}\nsource_digest=${source.digest}\n`,
    );
    return;
  }
  if (source && source.digest !== sourceDigest)
    throw Error("Recovery source changed");
  progress.enter("context", "invalid");
  if (!client || !key || !expected || !hex.test(expected))
    throw Error("Missing Edge credentials or package digest");
  progress.enter("release-verification");
  const { zip, releaseId, assetId, tagSha } = await releasePackage(
    get,
    request,
    token,
    tag,
    expected,
  );
  const identity = {
    productId: product,
    releaseId,
    tag,
    tagSha,
    assetId,
    sha256: expected,
    runId,
    runAttempt: 1,
    workflowSha,
  };
  const upload = phase !== "submit";
  const draft = `${submissions}/draft/package`;
  const endpoint = upload ? draft : submissions;
  const headers = { Authorization: `ApiKey ${key}`, "X-ClientID": client };
  const folder = join(temp, "edge-receipt");
  const receipt = join(folder, "receipt.json");
  progress.enter("run-verification");
  const actor = await activeRun(get, runId, workflowSha, repositoryId);
  const acceptedFolder = join(temp, "edge-accepted");
  const accepted = join(acceptedFolder, "accepted.json");
  let confirmedId: string | undefined;
  if (phase === "confirm") {
    progress.enter("acceptance-verification");
    if (source) {
      confirmedId = recoveredOperation(temp, source, identity);
      if ([token, client, key].some((secret) => confirmedId?.includes(secret)))
        throw Error("Unexpected operation ID");
      appendFileSync(
        summary,
        `Read-only recovery from run ${source.id}, artifact ${source.artifact}, operation \`${confirmedId}\`. Review the current draft before a fresh approval.\n\n`,
      );
    } else {
      const bytes = readFileSync(accepted);
      if (receiptDigest(bytes) !== env.EDGE_ACCEPTED_SHA256)
        throw new Error("Acceptance digest mismatch");
      confirmedId = verifyAcceptedUpload(
        JSON.parse(bytes.toString("utf8")),
        identity,
      );
    }
    await confirmOperation(
      progress,
      request,
      headers,
      draft,
      confirmedId,
      wait,
    );
  } else if (phase === "upload") {
    progress.enter("write-guard", "storage");
    mkdirSync(acceptedFolder);
  } else {
    progress.enter("receipt-verification");
    const bytes = readFileSync(receipt);
    if (receiptDigest(bytes) !== env.EDGE_RECEIPT_SHA256)
      throw new Error("Upload receipt digest mismatch");
    const operation = verifyUploadReceipt(
      JSON.parse(bytes.toString("utf8")),
      identity,
    );
    progress.enter("approval");
    await requireApproval(get, runId, actor);
    await confirmOperation(
      progress,
      request,
      headers,
      draft,
      operation,
      wait,
      true,
    );
  }
  if (source && from) {
    progress.enter("recovery-recheck");
    const latest = await recoverySource(get, from, runId, repositoryId, tag);
    if (
      latest.sha !== source.sha ||
      latest.artifact !== source.artifact ||
      latest.digest !== source.digest
    )
      throw Error("Recovery evidence changed");
  }
  // The latest stable release may have changed during downloads or approval.
  progress.enter("release-recheck");
  const current = await latestRelease(get, tag, expected);
  if (current.releaseId !== releaseId || current.chromium.id !== assetId)
    throw new Error("Release changed during verification");

  progress.enter("run-recheck");
  if ((await activeRun(get, runId, workflowSha, repositoryId)) !== actor)
    throw new Error("Workflow actor changed during review");

  if (phase === "confirm") {
    progress.enter("receipt", "storage");
    if (!confirmedId) throw new Error("Missing confirmed operation");
    const body = JSON.stringify({
      ...identity,
      operationId: confirmedId,
      status: "Succeeded",
    });
    mkdirSync(folder);
    writeFileSync(receipt, body, { flag: "wx" });
    appendFileSync(output, `receipt_sha256=${receiptDigest(body)}\n`);
    return;
  }

  if (phase === "submit") {
    progress.enter("approval-recheck");
    await requireApproval(get, runId, actor);
  }
  // Preserve the guard even on timeout. Another job or run needs separate review.
  progress.enter("write-guard", "storage");
  writeFileSync(join(temp, `edge-${phase}-started`), "", { flag: "wx" });
  progress.enter("request", "transport");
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
  progress.http = response.status;
  progress.code = "http";
  if (response.status !== 202) throw new Error("Unconfirmed Edge operation");
  progress.stage = "acceptance";
  progress.code = "invalid-location";
  const id = acceptedId(response, endpoint, [token, client, key]);
  if (upload) {
    progress.enter("acceptance", "storage");
    const body = JSON.stringify({
      ...identity,
      operationId: id,
      status: "Accepted",
    });
    writeFileSync(accepted, body, { flag: "wx" });
    appendFileSync(output, `accepted_sha256=${receiptDigest(body)}\n`);
  }
  progress.enter("summary", "storage");
  appendFileSync(summary, `Edge ${phase} operation \`${id}\`\n\n`);
  if (!upload)
    await confirmOperation(progress, request, headers, endpoint, id, wait);
}
