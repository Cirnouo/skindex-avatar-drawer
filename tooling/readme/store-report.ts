import { readFileSync } from "node:fs";
import { isDeepStrictEqual } from "node:util";
import {
  artworkSource,
  localManifest,
  readStoreImages,
  reportPaths,
  writeReport,
} from "./store-manifest.ts";

function id(value?: string) {
  if (!value || !/^[1-9]\d*$/.test(value))
    throw new Error("Missing artwork identifier");
  return Number(value);
}

export function finishReport(
  root: string,
  baseline: unknown,
  env: NodeJS.ProcessEnv,
) {
  const source = artworkSource({
    releaseId: id(env.RELEASE_ID),
    tag: env.RELEASE_TAG,
    sha: env.RELEASE_SHA,
    runId: id(env.GITHUB_RUN_ID),
    runAttempt: id(env.GITHUB_RUN_ATTEMPT),
    artifactId: id(env.STORE_ARTIFACT_ID),
    artifactSha256: env.STORE_ARTIFACT_SHA256?.replace(/^sha256:/, ""),
  });
  // Reread exactly what was staged. Never attach a new upload receipt to a
  // different render or a report already bound to another attempt.
  const local = localManifest(readStoreImages(root), baseline);
  const staged = JSON.parse(readFileSync(reportPaths(root).manifest, "utf8"));
  if (source.tag !== local.tag || !isDeepStrictEqual(local, staged))
    throw new Error("Store artwork changed or belongs to a different release");
  return writeReport(root, local, source);
}
