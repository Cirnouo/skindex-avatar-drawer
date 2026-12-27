import { readFileSync } from "node:fs";
import { expect, it, vi } from "vitest";
import { parse } from "yaml";
import { dispatchEdge, dispatchPublication } from "./edge-dispatch.ts";
import { repository } from "./release-source.ts";

const tag = "v1.2.3",
  hash = "a".repeat(64),
  sha = "b".repeat(40);
const url = "https://github.com/" + repository + "/actions/runs/33";
function fixture() {
  const env = {
    GITHUB_REPOSITORY: repository,
    GITHUB_EVENT_NAME: "release",
    GITHUB_RUN_ATTEMPT: "1",
    GITHUB_REF: "refs/tags/" + tag,
    GITHUB_SHA: sha,
    EDGE_AUTO_UPLOAD: "true",
    GITHUB_WORKFLOW_REF:
      repository + "/.github/workflows/edge-dispatch.yml@refs/tags/" + tag,
  };
  const release = {
    id: 13,
    tag_name: tag,
    prerelease: false,
    draft: false,
    immutable: true,
    published_at: "2026-10-10T00:00:00Z",
    assets: [
      {
        id: 51,
        name: "skindex-avatar-drawer-" + tag + "-chromium.zip",
        state: "uploaded",
        size: 99,
        digest: "sha256:" + hash,
      },
    ],
  };
  const event = {
    action: "published",
    release,
    repository: { full_name: repository },
  };
  const config = {
    duplicates: false,
    delay: 0,
    wrongSha: false,
    timeout: false,
    wrongId: false,
  };
  const write = vi.fn(async (_body: unknown) => {
    if (config.timeout) throw new Error("unknown");
    return { workflow_run_id: 33, html_url: url };
  });
  const get = vi.fn(async (path: string) => {
    if (path === "releases/latest")
      return config.delay-- > 0 ? { ...release, id: 12 } : release;
    if (path === "releases/13")
      return { ...release, id: config.wrongId ? 11 : 13 };
    if (path === "commits/refs/tags/" + tag)
      return { sha: config.wrongSha ? "c".repeat(40) : sha };
    if (path.startsWith("actions/workflows/edge-update.yml/runs?"))
      return {
        workflow_runs: config.duplicates
          ? [{ display_title: "Edge store update for " + tag, id: 93 }]
          : [],
      };
    throw Error("Unexpected read " + path);
  });
  const run = () => dispatchEdge(env, event, get, write, async () => {});
  return { get, run, write, config, release, env, event };
}

it("dispatches the verified immutable release once on main", async () => {
  const f = fixture();
  expect(await f.run()).toBe(url);
  expect(f.write).toHaveBeenCalledExactlyOnceWith({
    ref: "main",
    inputs: { tag, sha256: hash },
  });
});
it("limits release authority to the upstream dispatch job", () => {
  const file = readFileSync(".github/workflows/edge-dispatch.yml", "utf8");
  const w = parse(file);
  expect(w.on).toEqual({ release: { types: ["published"] } });
  expect(w.permissions).toEqual({});
  expect(w.jobs.dispatch.permissions).toEqual({
    contents: "read",
    actions: "write",
  });
  expect(w.jobs.dispatch.if).toContain("vars.EDGE_AUTO_UPLOAD == 'true'");
  expect(w.jobs.dispatch.steps[0].with).toMatchObject({
    ref: "refs/heads/main",
    "persist-credentials": false,
  });
  expect(w.jobs.dispatch.steps[2].run).toBe("mise run store:edge dispatch");
  expect(file).not.toContain("secrets.");
  expect(file).not.toContain("environment:");
});
it.each([
  "off",
  "rerun",
  "fork",
  "draft",
  "preview",
  "tag",
  "legacy",
  "digest",
  "duplicateAsset",
  "old",
  "wrongSha",
  "wrongId",
  "replayed",
] as const)("does not dispatch on %s", async (reason) => {
  const f = fixture();
  switch (reason) {
    case "off":
      f.env.EDGE_AUTO_UPLOAD = "false";
      break;
    case "rerun":
      f.env.GITHUB_RUN_ATTEMPT = "2";
      break;
    case "fork":
      f.event.repository.full_name = "another/repo";
      break;
    case "draft":
      f.release.draft = true;
      break;
    case "preview":
      f.release.prerelease = true;
      break;
    case "tag":
      f.release.tag_name = "v1.2.3-rc";
      break;
    case "legacy":
      f.release.assets = [];
      break;
    case "digest":
      for (const asset of f.release.assets) asset.digest = "missing";
      break;
    case "duplicateAsset":
      f.release.assets.push(...f.release.assets);
      break;
    case "old":
      f.config.delay = 50;
      break;
    case "wrongSha":
      f.config.wrongSha = true;
      break;
    case "wrongId":
      f.config.wrongId = true;
      break;
    case "replayed":
      f.config.duplicates = true;
      break;
  }
  await expect(f.run()).rejects.toThrow();
  expect(f.write).not.toHaveBeenCalled();
});
it("tolerates read lag but never repeats an uncertain dispatch", async () => {
  const f = fixture();
  f.config.delay = 2;
  f.config.timeout = true;
  await expect(f.run()).rejects.toThrow();
  expect(f.write).toHaveBeenCalledTimes(1);
});
it("only posts to the main Edge workflow and rejects ambiguous HTTP outcomes", async () => {
  const f = fixture(),
    base = "https://api.github.com/repos/" + repository + "/";
  let writes = 0;
  const request: typeof fetch = async (url, init) => {
    expect(String(url).startsWith(base)).toBe(true);
    expect(init?.redirect).toBe("error");
    const path = String(url).slice(base.length);
    if (init?.method === "POST") {
      writes++;
      expect(path).toBe("actions/workflows/edge-update.yml/dispatches");
      expect(JSON.parse(String(init.body))).toEqual({
        ref: "main",
        inputs: { tag, sha256: hash },
      });
      return new Response(null, { status: 204 });
    }
    return Response.json(await f.get(path));
  };
  await expect(
    dispatchPublication({ ...f.env, GH_TOKEN: "test" }, f.event, request),
  ).rejects.toThrow("GitHub request failed");
  expect(writes).toBe(1);
});
