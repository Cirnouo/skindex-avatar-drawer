import { execFileSync } from "node:child_process";
import { LOCALES } from "../src/shared/constants.ts";
import { prepareScreenshots, type RunPair } from "./edge-artifacts.ts";
import { description } from "./edge-listing.ts";
import { updateGallery } from "./edge-page.ts";
import { galleryReport } from "./edge-report.ts";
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
  const update = input.length === 0;
  let preview = false,
    session = false,
    apply = false,
    initialize = false,
    reviewedDraft: string | undefined,
    reviewed: string | undefined,
    edge: number | undefined,
    artwork: number | undefined;
  while (args.length) {
    const flag = args.shift();
    if (flag === "--preview" && !preview) {
      preview = true;
      continue;
    }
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
  if (!update && preview === apply)
    throw Error("Choose preview or reviewed changes");
  if (
    (initialize && !(reviewedDraft && edge && artwork)) ||
    (reviewedDraft && !(apply && reviewed))
  )
    throw Error("Incomplete listing review");
  if (session && apply && !initialize)
    throw Error("Start a session in preview mode");
  if (Boolean(edge) !== Boolean(artwork) || (!apply && reviewed))
    throw Error("Missing companion option");
  return {
    update,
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
  const sha = object(await get(`commits/refs/tags/${tag}`)).sha;
  if (typeof sha !== "string" || !/^[a-f0-9]{40}$/.test(sha))
    throw Error("Missing release commit");
  const search = (file: string, filters: string) =>
    paged(
      get,
      `actions/workflows/${file}.yml/runs?${filters}`,
      "workflow_runs",
    );
  const edge = await search(
    "edge-update",
    "event=workflow_dispatch&branch=main&status=waiting",
  );
  const artwork = await search("artwork", `event=release&head_sha=${sha}`);
  return {
    edge: one(
      edge.filter(
        (r) =>
          r.display_title === `Edge store update for ${tag}` &&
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

export async function screenshots(args: string[]) {
  checkHost(process.platform, process.env);
  const opts = parseOptions(args);
  const interactive = opts.session || opts.update;
  if (interactive && (!process.stdin.isTTY || !process.stdout.isTTY))
    throw Error("Interactive terminal required");
  const dir = localProfile(process.env.LOCALAPPDATA ?? "");
  await withProfileLock(dir, async () => {
    if (!interactive) readSettings(dir);
    const owner = interactive
      ? process.env.EDGE_STORE_PUBLISHER?.trim() || readSettings(dir).publisher
      : "";
    const get: ReadApi = async (path) => JSON.parse(github(path).toString());
    const ids = opts.runs ?? (await selectRuns(get));
    const plan = await prepareScreenshots(
      ids,
      get,
      async (id) => github(`actions/artifacts/${positive(id)}/zip`),
      readBaseline(),
    );
    if (opts.reviewed && opts.reviewed !== plan.manifestDigest)
      throw Error("Report changed");
    const report = plan.files
      ? galleryReport(process.cwd(), plan, ids)
      : undefined;
    if (opts.reviewedDraft) report?.draft(opts.reviewedDraft);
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
        review: report && `.reports/edge-store/v${plan.version}/review.html`,
      }),
    );
    const states = new Map<string, string>();
    const complete = () =>
      LOCALES.every((locale) => states.get(locale) === "VERIFIED");
    const run: Parameters<typeof useSession>[1] = async (
      page,
      publisher,
      signal,
    ) => {
      let approvedDraft = opts.reviewedDraft;
      let observed: { state: string; digest: string } | undefined;
      const recheck = async () => {
        signal.throwIfAborted();
        await plan.recheck();
        signal.throwIfAborted();
      };
      const onProgress = (locale: string, state: string) => {
        signal.throwIfAborted();
        if (
          !LOCALES.some((l) => locale === l) ||
          ![
            "VERIFIED",
            "SAVED",
            "REVIEW_REQUIRED",
            "CHANGE_REQUIRED",
            "MISSING",
            "EMPTY",
            "PARTIAL",
          ].includes(state)
        )
          throw Error("Unexpected gallery state");
        states.set(locale, state);
        console.log(locale, state);
      };
      const options = () => ({
        ...plan,
        publisher,
        signal,
        recheck,
        onProgress,
        progressFile: report?.progressFile,
        listing: {
          source: {
            edge: ids.edge,
            artwork: ids.artwork,
            tagSha: plan.tagSha,
            operationId: plan.operationId,
            report: plan.manifestDigest,
          },
          initialize: false,
          reviewedDraft: undefined,
          preview: (state: string, digest: string) => {
            signal.throwIfAborted();
            if (
              observed ||
              !["EXISTING", "MISSING", "EMPTY", "PARTIAL"].includes(state) ||
              !/^[a-f0-9]{64}$/.test(digest)
            )
              throw Error("Unexpected preview");
            observed = { state, digest };
            report?.draft(digest);
            console.log(
              JSON.stringify(
                state === "EXISTING"
                  ? { state, digest }
                  : { language: "zh-TW", state, description, digest },
              ),
            );
          },
        },
        apply: false,
        reviewed: false,
      });
      if (!opts.apply) {
        await updateGallery(page, options());
        if (!opts.update) return;
        if (
          observed?.state !== "EXISTING" ||
          !LOCALES.every((locale) =>
            ["VERIFIED", "REVIEW_REQUIRED", "CHANGE_REQUIRED"].includes(
              states.get(locale) ?? "",
            ),
          )
        )
          throw Error("REVIEW_REQUIRED");
        if (complete()) return;
        approvedDraft = observed.digest;
        await recheck();
      }
      // Only the explicit update command can carry its own fresh preview
      // into a write. Adding a language still needs separate approval.
      const edit = options();
      states.clear();
      await updateGallery(page, {
        ...edit,
        apply: true,
        reviewed: opts.update || opts.reviewed === plan.manifestDigest,
        listing: {
          ...edit.listing,
          initialize: opts.initialize,
          reviewedDraft: approvedDraft,
          preview: (_state, digest) => {
            if (approvedDraft && digest !== approvedDraft)
              throw Error("Draft changed");
          },
        },
      });
      signal.throwIfAborted();
      states.clear();
      const verify = options();
      await updateGallery(page, {
        ...verify,
        listing: { ...verify.listing, preview: () => {} },
        onProgress: (locale, state) => {
          if (state !== "VERIFIED" || states.has(locale))
            throw Error("Recheck failed");
          onProgress(locale, state);
        },
      });
      if ((report || opts.update) && !complete()) throw Error("Recheck failed");
    };
    try {
      if (interactive) await signIn(dir, owner, run);
      else await useSession(dir, run);
      await plan.recheck();
      report?.finish(complete() ? "VERIFIED" : "PREVIEW", states);
    } catch (error) {
      const reason = error instanceof Error ? error.message : "";
      report?.finish(
        reason === "AUTH_REQUIRED" ||
          reason === "ACCESS_DENIED" ||
          reason === "REVIEW_REQUIRED"
          ? reason
          : "CHECK_REQUIRED",
        states,
      );
      throw error;
    }
  });
}
