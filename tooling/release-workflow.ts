import { execFileSync } from "node:child_process";
import { appendFileSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { APP_VERSION } from "../src/shared/constants.ts";
import { releaseNotes } from "./release.ts";
import { downloadedAssets } from "./release-bundle.ts";
import {
  buildVerification,
  checkBaseline,
  draftRequest,
  ensureDraft,
  github,
} from "./release-draft.ts";
import {
  assertDispatch,
  object,
  paged,
  type ReadApi,
  sourceEvidence,
} from "./release-source.ts";

// The repository setting needs Administration: read, which GITHUB_TOKEN cannot have.
// This read-only check runs separately with the maintainer's authenticated CLI.
export async function adminCheck(get: ReadApi) {
  const branch = object(object(await get("git/ref/heads/main")).object);
  if (
    branch.type !== "commit" ||
    typeof branch.sha !== "string" ||
    !/^[0-9a-f]{40}$/.test(branch.sha)
  )
    throw new Error("Cannot identify upstream main");
  if (object(await get("immutable-releases")).enabled !== true)
    throw new Error("Immutable releases must be enabled and verified");
  const alerts = await paged(
    get,
    "code-scanning/alerts?state=open&ref=refs%2Fheads%2Fmain",
  );
  for (const alert of alerts) {
    const severity = object(alert.rule).security_severity_level;
    if (severity !== null && severity !== "low" && severity !== "medium")
      throw new Error(
        "Review high, critical or unknown security alerts before releasing",
      );
  }
  return branch.sha;
}

export function checkReceipt(expected: string | undefined, actual: unknown) {
  if (!expected || expected !== JSON.stringify(actual))
    throw new Error("Source evidence differs from the verified main run");
}

export async function workflow(stage: string, env: NodeJS.ProcessEnv) {
  if (
    env.GITHUB_ACTIONS !== "true" ||
    !["source", "verify", "draft"].includes(stage) ||
    env.GITHUB_JOB !== (stage === "draft" ? "draft" : "verify")
  )
    throw new Error("Unexpected Actions stage");
  const sha = assertDispatch(env);
  const git = (...args: string[]) =>
    execFileSync("git", args, { encoding: "utf8" }).trim();
  if (
    sha !== env.REVIEWED_SHA ||
    git("rev-parse", "HEAD") !== sha ||
    git("status", "--porcelain", "--untracked-files=all")
  )
    throw new Error("Expected the reviewed clean revision");
  const baseline = env.RELEASE_BASELINE ?? "";
  const notes = releaseNotes(
    env.RELEASE_VERSION ?? "",
    APP_VERSION,
    baseline,
    readFileSync("CHANGELOG.md", "utf8"),
  );
  const api = github(env.GH_TOKEN ?? "");
  const refresh = () => sourceEvidence(api.get, sha);
  const evidence = await refresh();
  if (stage === "source") {
    checkBaseline(await paged(api.get, "releases"), baseline);
    if (!env.GITHUB_OUTPUT) throw new Error("Missing output file");
    const ids = evidence.packages.map((p) => p.id).join(",");
    appendFileSync(
      env.GITHUB_OUTPUT,
      `run=${evidence.ci.id}\nids=${ids}\nevidence=${JSON.stringify(evidence)}\n`,
    );
    console.log("Pinned main workflow attempts and artifacts", evidence);
    return;
  }
  checkReceipt(env.RELEASE_EVIDENCE, evidence);
  if (!env.RUNNER_TEMP || !env.GITHUB_STEP_SUMMARY)
    throw new Error("Missing runner paths");
  const assets = downloadedAssets(
    join(env.RUNNER_TEMP, "packages"),
    evidence,
    stage === "verify" ? baseline : undefined,
  );
  const request = draftRequest(notes, evidence, baseline);
  const summary = [
    request.body,
    "",
    buildVerification(evidence, baseline),
    "",
    "### Verified attachments",
    "",
    ...assets.map(
      (a) =>
        "- `" +
        a.name +
        "` · " +
        a.bytes.length +
        " bytes · `" +
        a.sha256 +
        "`",
    ),
  ];
  if (stage === "draft") {
    const link = await ensureDraft(api, request, assets, baseline, async () =>
      checkReceipt(env.RELEASE_EVIDENCE, await refresh()),
    );
    summary.unshift(`[Inspect the unpublished draft](${link})`, "");
  }
  appendFileSync(env.GITHUB_STEP_SUMMARY, `${summary.join("\n")}\n`);
}
