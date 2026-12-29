import { LOCALES } from "../../src/shared/constants.ts";
import { archives, verifiedRun } from "../actions-artifacts.ts";
import {
  object,
  paged,
  positive,
  type ReadApi,
  repository,
} from "../release-source.ts";
import { assetNames } from "./assets.ts";
import { checkDownloads, validateRelease } from "./downloads.ts";

type Read = (path: string) => Buffer | undefined;
type Report = {
  tag: string;
  links: string[];
  images?: string[];
  run?: number;
  attempt?: number;
  submitted?: boolean;
};

async function successfulRuns(get: ReadApi, file: string, since: string) {
  return (
    await paged(
      get,
      `actions/workflows/${file}.yml/runs?status=success&created=%3E%3D${since}`,
      "workflow_runs",
    )
  ).filter((r) => r.status === "completed" && r.conclusion === "success");
}

async function checkArtwork(
  get: ReadApi,
  download: (id: number) => Promise<Buffer>,
  read: Read,
  tag: string,
  since: string,
) {
  const sha = object(await get(`commits/refs/tags/${tag}`)).sha;
  if (typeof sha !== "string" || !/^[a-f0-9]{40}$/.test(sha))
    throw Error("Invalid tag commit");
  const runs = await successfulRuns(get, "artwork", since);
  for (const r of runs.sort(
    (a, b) => positive(b.run_number) - positive(a.run_number),
  )) {
    const recovery =
      r.event === "workflow_dispatch" && r.head_branch === "main";
    if (!recovery && !(r.event === "release" && r.head_sha === sha)) continue;
    const run = positive(r.id);
    const source = verifiedRun(r, run, "artwork");
    const { rows, read: load } = await archives(get, download, run, source.sha);
    const prefix = `readme-${tag}-${sha}-`;
    // A manual recovery can target an older release on a newer main commit.
    if (recovery && !rows.some((a) => String(a.name).startsWith(prefix)))
      continue;
    const { files } = await load(
      `${prefix}${run}-${source.attempt}`,
      assetNames,
    );
    const images = assetNames.filter((name) => {
      const current = read(`docs/assets/${name}`);
      return !current || !files.get(name)?.equals(current);
    });
    return { run, attempt: source.attempt, images };
  }
  throw Error("Missing matching artwork");
}

async function edgeSubmitted(get: ReadApi, tag: string, since: string) {
  const runs = await successfulRuns(get, "edge-update", since);
  return runs.some(
    (r) =>
      r.event === "workflow_dispatch" &&
      r.head_branch === "main" &&
      r.display_title === `Edge store update for ${tag}` &&
      verifiedRun(r, positive(r.id), "edge-update").attempt === 1,
  );
}

export async function checkReadmes(
  get: ReadApi,
  download: (id: number) => Promise<Buffer>,
  read: Read,
): Promise<Report> {
  const release = object(await get("releases/latest"));
  const tag = release.tag_name;
  if (
    typeof tag !== "string" ||
    typeof release.published_at !== "string" ||
    !/^\d{4}-\d{2}-\d{2}T/.test(release.published_at)
  )
    throw Error("Missing stable release");
  validateRelease(tag, release);
  const since = release.published_at.slice(0, 10);
  const links = LOCALES.map((l) =>
    l === "en" ? "README.md" : `.github/README.${l}.md`,
  ).filter((file) => {
    const source = read(file);
    if (!source) return true;
    try {
      checkDownloads(source.toString("utf8"), tag);
      return false;
    } catch {
      return true;
    }
  });
  // Keep the independent diagnostics when a receipt or a ZIP is unavailable.
  const [art, edge] = await Promise.allSettled([
    checkArtwork(get, download, read, tag, since),
    edgeSubmitted(get, tag, since),
  ]);
  return {
    tag,
    links,
    ...(art.status === "fulfilled" ? art.value : {}),
    submitted: edge.status === "fulfilled" ? edge.value : undefined,
  };
}

export function reportExit(report: Report) {
  if (!report.images || report.submitted === undefined) return 2;
  return report.links.length || report.images.length ? 1 : 0;
}

export function formatReport(report: Report) {
  const { tag, links, images, submitted, run, attempt } = report;
  const dirty = links.length || images?.length;
  const result = [
    `## README follow-up for ${tag}`,
    "",
    submitted === undefined
      ? "Edge submission unverified."
      : submitted
        ? `Edge submitted for certification.${dirty ? " README updates are still pending." : ""}`
        : "No successful Edge submission found for this release.",
    "",
    links.length
      ? `Check download links in ${links.join(", ")}.`
      : `All ${LOCALES.length} READMEs link to the published ZIPs.`,
  ];
  if (!images)
    result.push(
      "Artwork unverified. Check the Release artwork run, its attempt and artifact expiry.",
    );
  else {
    result.push(
      `[Release artwork #${run}, attempt ${attempt}](https://github.com/${repository}/actions/runs/${run}/attempts/${attempt}) · ${assetNames.length - images.length}/${assetNames.length} matching files.`,
    );
    if (images.length)
      result.push("", ...images.map((name) => `- docs/assets/${name}`));
  }
  if (dirty)
    result.push(
      "",
      "Check the Publish release README run and look for the PR from github-actions[bot]. Choose **Approve workflows to run**, review the changes and merge after all required checks pass.",
    );
  return result.join("\n");
}

// The signed documentation PR normally follows the artwork job.
export function publishReport(
  report: Report,
  writeSummary?: (body: string) => void,
) {
  const body = formatReport(report);
  const code = reportExit(report);
  writeSummary?.(body);
  if (!writeSummary || !code) return { output: body, exit: code };
  const status = code === 1 ? "pending" : "incomplete";
  return {
    output: `${body}\n::warning::${report.tag} README follow-up ${status}. See the job summary.`,
    exit: code === 1 ? 0 : code,
  };
}
