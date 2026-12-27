import { execFileSync } from "node:child_process";
import { prepareScreenshots, type RunPair } from "./edge-artifacts.ts";
import { description } from "./edge-listing.ts";
import { updateGallery } from "./edge-page.ts";
import {
  checkHost,
  localProfile,
  readSettings,
  signIn,
  useSession,
  withProfileLock,
} from "./edge-session.ts";
import { readBaseline } from "./readme/store-manifest.ts";
import {
  object,
  paged,
  positive,
  type ReadApi,
  repository,
} from "./release-source.ts";

export function parseOptions(input: string[]) {
  const args = [...input];
  if (args[0] === "--") args.shift();
  let session = false,
    apply = false,
    initialize = false,
    reviewedDraft: string | undefined,
    reviewed: string | undefined,
    edge: number | undefined,
    artwork: number | undefined;
  while (args.length) {
    const flag = args.shift();
    if (flag === "--session" && !session) {
      session = true;
      continue;
    }
    if (flag === "--apply" && !apply) {
      apply = true;
      continue;
    }
    if (flag === "--initialize-zh-tw" && !initialize) {
      initialize = true;
      continue;
    }
    const value = args.shift();
    if (
      flag === "--reviewed-draft" &&
      !reviewedDraft &&
      value &&
      /^[a-f0-9]{64}$/.test(value)
    ) {
      reviewedDraft = value;
      continue;
    }
    if (
      flag === "--reviewed" &&
      !reviewed &&
      value &&
      /^[a-f0-9]{64}$/.test(value)
    ) {
      reviewed = value;
      continue;
    }
    if (!value || !/^\d+$/.test(value)) throw Error("Invalid option");
    if (flag === "--edge-run" && !edge) edge = positive(Number(value));
    else if (flag === "--artwork-run" && !artwork)
      artwork = positive(Number(value));
    else throw Error("Unexpected option");
  }
  if (
    initialize
      ? !(apply && reviewedDraft && reviewed && edge && artwork)
      : !!reviewedDraft
  )
    throw Error("Incomplete listing review");
  if (session && apply) throw Error("Start a session in preview mode");
  if (Boolean(edge) !== Boolean(artwork) || (!apply && reviewed))
    throw Error("Missing companion option");
  return {
    session,
    apply,
    initialize,
    reviewedDraft,
    reviewed,
    runs: edge && artwork ? { edge, artwork } : undefined,
  };
}

function one(rows: Record<string, unknown>[]) {
  if (rows.length !== 1) throw Error("Specify both run IDs");
  return positive(rows[0]?.id);
}
export async function selectRuns(get: ReadApi): Promise<RunPair> {
  const tag = object(await get("releases/latest")).tag_name;
  if (typeof tag !== "string" || !/^v\d+\.\d+\.\d+$/.test(tag))
    throw Error("Missing release");
  const sha = object(await get("commits/refs/tags/" + tag)).sha;
  if (typeof sha !== "string" || !/^[a-f0-9]{40}$/.test(sha))
    throw Error("Missing release commit");
  const search = (file: string, filters: string) =>
    paged(
      get,
      "actions/workflows/" + file + ".yml/runs?" + filters,
      "workflow_runs",
    );
  const edge = await search(
    "edge-update",
    "event=workflow_dispatch&branch=main&status=waiting",
  );
  const artwork = await search("artwork", "event=release&head_sha=" + sha);
  return {
    edge: one(
      edge.filter(
        (r) =>
          r.display_title === "Edge store update for " + tag &&
          r.status === "waiting" &&
          r.event === "workflow_dispatch" &&
          r.head_branch === "main",
      ),
    ),
    artwork: one(
      artwork.filter(
        (r) =>
          r.event === "release" &&
          r.head_sha === sha &&
          r.status === "completed" &&
          r.conclusion === "success",
      ),
    ),
  };
}

// Do not launch credential UI, pass credentials as arguments or stream gh errors.
function github(path: string) {
  return execFileSync(
    "gh",
    [
      "api",
      "--hostname",
      "github.com",
      "--method",
      "GET",
      "repos/" + repository + "/" + path,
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

export async function screenshots(args: string[]) {
  checkHost(process.platform, process.env);
  const opts = parseOptions(args);
  const dir = localProfile(process.env.LOCALAPPDATA ?? "");
  await withProfileLock(dir, async () => {
    if (opts.session && (!process.stdin.isTTY || !process.stdout.isTTY))
      throw Error("Interactive login only");
    if (!opts.session) readSettings(dir);
    const get: ReadApi = async (path) => JSON.parse(github(path).toString());
    const ids = opts.runs ?? (await selectRuns(get));
    const plan = await prepareScreenshots(
      ids,
      get,
      async (id) => github("actions/artifacts/" + positive(id) + "/zip"),
      readBaseline(),
    );
    if (opts.reviewed && opts.reviewed !== plan.manifestDigest)
      throw Error("Report changed");
    console.log(
      JSON.stringify({
        version: plan.version,
        edgeRun: ids.edge,
        artworkRun: ids.artwork,
        environment: plan.environment,
        chromium: plan.sha256,
        tagSha: plan.tagSha,
        report: plan.manifestDigest,
        tile: plan.tile,
      }),
    );
    const start = opts.session
      ? (folder: string, task: Parameters<typeof useSession>[1]) =>
          signIn(folder, process.env.EDGE_STORE_PUBLISHER ?? "", task)
      : useSession;
    await start(dir, async (page, publisher) => {
      const onProgress = (locale: string, state: string) =>
        console.log(locale, state);
      const options = {
        ...plan,
        publisher,
        onProgress,
        listing: {
          source: {
            edge: ids.edge,
            artwork: ids.artwork,
            tagSha: plan.tagSha,
            operationId: plan.operationId,
            report: plan.manifestDigest,
          },
          initialize: opts.initialize,
          reviewedDraft: opts.reviewedDraft,
          preview: (state: string, digest: string) =>
            console.log(
              JSON.stringify({ language: "zh-TW", state, description, digest }),
            ),
        },
        apply: opts.apply,
        reviewed: opts.reviewed === plan.manifestDigest,
      };
      await updateGallery(page, options);
      if (opts.apply) {
        await updateGallery(page, {
          ...options,
          apply: false,
          onProgress: (locale, state) => {
            if (state !== "VERIFIED") throw Error("Recheck failed");
            onProgress(locale, state);
          },
        });
      }
      await plan.recheck();
    });
  });
}
