import { setTimeout as delay } from "node:timers/promises";
import { checkProgress, type releaseNotes } from "./release.ts";
import { type Asset, digest } from "./release-bundle.ts";
import {
  type Evidence,
  object,
  paged,
  positive,
  repository,
} from "./release-source.ts";

const web = `https://github.com/${repository}`;
function metadata(notes: ReturnType<typeof releaseNotes>, sha: string) {
  return {
    draft: true as const,
    prerelease: false as const,
    tag_name: notes.tag,
    target_commitish: sha,
    name: notes.title,
  };
}
export function previewRequest(
  notes: ReturnType<typeof releaseNotes>,
  sha: string,
  baseline: string,
) {
  const history =
    baseline === "first"
      ? `${web}/commits/${notes.tag}`
      : `${web}/compare/v${baseline}...${notes.tag}`;
  return {
    ...metadata(notes, sha),
    body: `## What's Changed\n\n${notes.body}\n\n**Full Changelog**: ${history}`,
  };
}

export function draftRequest(
  notes: ReturnType<typeof releaseNotes>,
  evidence: Evidence,
  baseline: string,
) {
  const preview = previewRequest(notes, evidence.sha, baseline);
  // Keep the original workflow attempts and artifact IDs bound to the draft
  // across dispatches without rendering diagnostics in public release notes.
  const receipt = digest(Buffer.from(JSON.stringify(evidence)));
  return {
    ...preview,
    body: preview.body.replace(
      "\n\n**Full Changelog**:",
      `\n\n<!-- verified-source: ${receipt} -->\n\n**Full Changelog**:`,
    ),
  };
}

export function buildVerification(evidence: Evidence, baseline: string) {
  const run = (job: Evidence["ci"]) =>
    `${web}/actions/runs/${job.id}/attempts/${job.attempt}`;
  return [
    "### Build verification",
    "",
    `- Source: [${evidence.sha}](${web}/commit/${evidence.sha})`,
    `- [CI](${run(evidence.ci)}) and [CodeQL](${run(evidence.codeql)})`,
    "- Baseline: " +
      (baseline === "first" ? "first public release" : `v${baseline}`),
    ...evidence.packages.map(
      (p) =>
        `- ${p.browser} artifact ${p.id} · ${p.container} · ZIP SHA-256 ${p.sha256}`,
    ),
  ].join("\n");
}

type Request = ReturnType<typeof draftRequest>;
type Transport = (url: string, init: RequestInit) => Promise<Response>;

// Never follow a redirect with authorization or use an upload URL from a response.
export function github(token: string, send: Transport = fetch) {
  if (!token) throw new Error("Missing GitHub token");
  async function call(
    path: string,
    init: RequestInit = {},
    upload = false,
  ): Promise<unknown> {
    const host = upload ? "uploads.github.com" : "api.github.com";
    const response = await send(`https://${host}/repos/${repository}/${path}`, {
      ...init,
      redirect: "error",
      signal: AbortSignal.timeout(45000),
      headers: {
        Accept: "application/vnd.github+json",
        Authorization: `Bearer ${token}`,
        "X-GitHub-Api-Version": "2022-11-28",
        ...init.headers,
      },
    });
    if (!response.ok)
      throw new Error(`GitHub request failed: ${response.status}`);
    return response.json();
  }
  return {
    get: (path: string) => call(path),
    async create(request: Request) {
      if (request.draft !== true || request.prerelease !== false)
        throw new Error("Only drafts are allowed");
      return call("releases", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(request),
      });
    },
    async upload(id: number, file: Asset) {
      return call(
        `releases/${positive(id)}/assets?name=${encodeURIComponent(file.name)}`,
        {
          method: "POST",
          headers: {
            "Content-Type": file.name.endsWith(".zip")
              ? "application/zip"
              : "text/plain",
          },
          body: new Uint8Array(file.bytes),
        },
        true,
      );
    },
  };
}

export function checkBaseline(
  releases: Record<string, unknown>[],
  baseline: string,
) {
  let matched = baseline === "first";
  for (const item of releases) {
    if (
      typeof item.draft !== "boolean" ||
      typeof item.prerelease !== "boolean" ||
      typeof item.tag_name !== "string"
    )
      throw new Error("Incomplete release metadata");
    if (item.draft || item.prerelease) continue;
    if (baseline === "first" || !/^v\d+\.\d+\.\d+$/.test(item.tag_name))
      throw new Error("Unexpected published stable release");
    const version = item.tag_name.slice(1);
    if (version === baseline) matched = true;
    else checkProgress(baseline, version);
  }
  if (!matched) throw new Error("Missing published baseline");
}

function confirmAsset(value: unknown, file: Asset) {
  const remote = object(value);
  if (
    remote.name !== file.name ||
    remote.size !== file.bytes.length ||
    remote.state !== "uploaded" ||
    remote.digest !== `sha256:${file.sha256}`
  )
    throw new Error(`Unexpected release asset: ${file.name}`);
}
function confirmDraft(value: unknown, request: Request) {
  const remote = object(value);
  for (const [key, expected] of Object.entries(request)) {
    const field = remote[key];
    if (
      (key === "body" && typeof field === "string"
        ? field.replaceAll("\r\n", "\n")
        : field) !== expected
    )
      throw new Error(`Conflicting draft field: ${key}`);
  }
  return positive(remote.id);
}

export async function ensureDraft(
  api: ReturnType<typeof github>,
  request: Request,
  assets: Asset[],
  baseline: string,
  refresh: () => Promise<void>,
  pause: (ms: number) => Promise<void> = delay,
) {
  async function lookup() {
    const releases = await paged(api.get, "releases");
    checkBaseline(releases, baseline);
    const tags = await paged(api.get, "tags");
    if (
      tags.some(
        (t) => typeof t.name !== "string" || t.name === request.tag_name,
      )
    )
      throw new Error("Existing tag or incomplete tag listing");
    const same = releases.filter((r) => r.tag_name === request.tag_name);
    if (same.length > 1) throw new Error("Multiple releases use this tag");
    return same[0] ? confirmDraft(same[0], request) : undefined;
  }
  async function inspect(
    id: number,
    expected: Asset[],
    allowPendingUpload = false,
  ) {
    const release = object(await api.get(`releases/${id}`));
    if (confirmDraft(release, request) !== id)
      throw new Error("Draft ID changed");
    const files = await paged(api.get, `releases/${id}/assets`);
    const pending = allowPendingUpload && files.length === expected.length - 1;
    const visible = pending ? expected.slice(0, -1) : expected;
    if (files.length !== visible.length)
      throw new Error("Unexpected or incomplete asset list");
    for (const file of visible)
      confirmAsset(
        files.find((asset) => asset.name === file.name),
        file,
      );
    const url = release.html_url;
    if (
      typeof url !== "string" ||
      !url.startsWith(`${web}/releases/`) ||
      /\s/.test(url)
    )
      throw new Error("Unexpected draft URL");
    return { url, pending };
  }
  // A successful write can be visible by ID before it reaches the lists.
  // Only the new object may be absent. Never retry a mutation.
  async function waitForVisibility(id: number, uploaded: Asset[]) {
    const creating = uploaded.length === 0;
    for (const ms of [0, 1000, 2000, 4000, 8000, 16000]) {
      if (ms) await pause(ms);
      const { pending } = await inspect(id, uploaded, !creating);
      const listed = await lookup();
      if (creating && listed === undefined) continue;
      if (listed !== id) throw new Error("Draft identity changed");
      if (pending) continue;
      if (ms) {
        await refresh();
        if ((await lookup()) !== id)
          throw new Error("Draft changed during source verification");
        await inspect(id, uploaded);
      }
      return;
    }
    throw new Error("Timed out waiting for GitHub to list a confirmed write");
  }
  const existing = await lookup();
  await refresh();
  if ((await lookup()) !== existing)
    throw new Error("Draft changed during source verification");
  if (existing !== undefined) return (await inspect(existing, assets)).url;
  let id: number | undefined;
  try {
    id = confirmDraft(await api.create(request), request);
    const uploaded: Asset[] = [];
    await waitForVisibility(id, uploaded);
    for (const file of assets) {
      confirmAsset(await api.upload(id, file), file);
      uploaded.push(file);
      await waitForVisibility(id, uploaded);
    }
    await refresh();
    if ((await lookup()) !== id)
      throw new Error("Draft or tag changed during upload");
    return (await inspect(id, assets)).url;
  } catch (error) {
    // A timeout or 502 can leave a draft or an asset in the starter state.
    // Report what survived. Never retry a mutation or remove existing data.
    let status = "state unknown";
    try {
      const observed = id ?? (await lookup());
      if (observed) {
        const release = object(await api.get(`releases/${observed}`));
        const files = await paged(api.get, `releases/${observed}/assets`);
        status = `ID ${observed}, draft=${release.draft === true}, ${files.length} assets`;
      } else status = "no matching draft found";
    } catch {
      /* Preserve the initial error when even the recovery read fails. */
    }
    throw new Error(`Stop and inspect GitHub before retrying: ${status}`, {
      cause: error,
    });
  }
}
