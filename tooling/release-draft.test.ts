import { describe, expect, it, vi } from "vitest";
import { APP_VERSION, BROWSER_TARGETS } from "../src/shared/constants.ts";
import { type Asset, digest, packageAssets } from "./release-bundle.ts";
import {
  buildVerification,
  checkBaseline,
  draftRequest,
  ensureDraft,
  github,
  previewRequest,
} from "./release-draft.ts";
import { repository } from "./release-source.ts";

const bytes = Buffer.from("test");
const sha256 = digest(bytes);
const assets = packageAssets(
  BROWSER_TARGETS.map((browser) => ({ browser, bytes, sha256 })),
);
const notes = {
  tag: `v${APP_VERSION}`,
  title: `v${APP_VERSION}`,
  body: "### Added\n\n- Test",
};
const evidence = {
  sha: "a".repeat(40),
  ci: { id: 1, attempt: 2 },
  codeql: { id: 2, attempt: 1 },
  packages: BROWSER_TARGETS.map((browser, i) => ({
    id: i + 3,
    name: browser,
    container: `sha256:${sha256}`,
    browser,
    sha256,
  })),
};
const request = draftRequest(notes, evidence, "first");
const full = {
  id: 9,
  ...request,
  html_url: `https://github.com/${repository}/releases/tag/untagged-test`,
};
const uploaded = (file: Asset) => ({
  state: "uploaded",
  name: file.name,
  size: file.bytes.length,
  digest: `sha256:${file.sha256}`,
});
function sandbox() {
  const releases: Record<string, unknown>[] = [];
  const files: Record<string, unknown>[] = [];
  const tags: { name: string }[] = [];
  const calls: string[] = [];
  const lag = {
    release: 0,
    assets: [] as number[],
    other: false,
    error: false,
  };
  const pause = vi.fn(async (_ms: number) => {});
  const api = {
    get: async (path: string) => {
      calls.push(`GET ${path}`);
      switch (path.split("?")[0]) {
        case "tags":
          return tags;
        case "releases":
          if (lag.error) throw Error("list unavailable");
          if (lag.other) return [{ ...full, id: 10 }];
          if (releases.length && lag.release-- > 0) return [];
          return releases;
        case "releases/9":
          return releases[0];
        case "releases/9/assets": {
          const i = files.length - 1;
          const delay = lag.assets[i] ?? 0;
          if (delay > 0) {
            lag.assets[i] = delay - 1;
            return files.slice(0, i);
          }
          return files;
        }
        default:
          throw Error(path);
      }
    },
    create: async () => {
      calls.push("CREATE");
      releases.push({ ...full });
      return { ...full };
    },
    upload: async (id: number, file: Asset) => {
      expect(id).toBe(9);
      calls.push(`UPLOAD ${file.name}`);
      files.push(uploaded(file));
      return uploaded(file);
    },
  };
  const fresh = vi.fn(async () => {});
  const run = () => ensureDraft(api, request, assets, "first", fresh, pause);
  return { lag, pause, releases, files, tags, api, calls, fresh, run };
}
describe("draft-only releases", () => {
  it("renders the first release in English without public build diagnostics", () => {
    const preview = previewRequest(notes, evidence.sha, "first");
    expect(preview).toMatchObject({
      draft: true,
      tag_name: notes.tag,
      name: notes.title,
      target_commitish: evidence.sha,
      prerelease: false,
    });
    const changes = "## What's Changed\n\n### Added\n\n- Test";
    const link = `**Full Changelog**: https://github.com/${repository}/commits/${notes.tag}`;
    const receipt = digest(Buffer.from(JSON.stringify(evidence)));
    expect(preview.body).toBe(`${changes}\n\n${link}`);
    expect(request.body).toBe(
      `${changes}\n\n<!-- verified-source: ${receipt} -->\n\n${link}`,
    );
    expect(request.body).not.toContain("Build verification");
    expect(request.body).not.toContain("actions/runs/");
    const summary = buildVerification(evidence, "first");
    expect(summary).toContain("/runs/1/attempts/2");
    expect(summary).toContain("/runs/2/attempts/1");
    expect(summary).toContain(evidence.sha);
    expect(summary).toContain(sha256);
    expect(summary).toContain("chrome artifact 3");
  });
  it("compares later versions with their published stable baseline", () => {
    const preview = previewRequest(notes, evidence.sha, "0.0.9");
    expect(preview.body).toContain(
      "**Full Changelog**: https://github.com/" +
        repository +
        "/compare/v0.0.9..." +
        notes.tag,
    );
    expect(preview.body).not.toContain("New Contributors");
  });
  it("refuses a matching draft from a different CI attempt", async () => {
    const s = sandbox();
    s.releases.push({
      ...full,
      ...draftRequest(
        notes,
        { ...evidence, ci: { id: 1, attempt: 3 } },
        "first",
      ),
    });
    s.files.push(...assets.map(uploaded));
    await expect(s.run()).rejects.toThrow(/body/);
    expect(s.calls.every((c) => c.startsWith("GET"))).toBe(true);
  });
  it("waits for a new draft to reach the release list even on the last read", async () => {
    const s = sandbox();
    s.lag.release = 5;
    expect(await s.run()).toBe(full.html_url);
    expect(s.pause.mock.calls.map(([ms]) => ms)).toEqual([
      1000, 2000, 4000, 8000, 16000,
    ]);
    expect(s.calls.filter((c) => c === "CREATE")).toHaveLength(1);
    expect(s.files).toEqual(assets.map(uploaded));
    expect(s.fresh.mock.calls.length).toBeGreaterThan(2);
  });
  it("stops after bounded reads without recreating a hidden draft", async () => {
    const s = sandbox();
    s.lag.release = 99;
    await expect(s.run()).rejects.toThrow(/0 assets/);
    expect(s.pause).toHaveBeenCalledTimes(5);
    expect(s.calls.filter((c) => !c.startsWith("GET"))).toEqual(["CREATE"]);
  });
  it.each([
    "tag",
    "duplicate",
    "wrong ID",
    "changed draft",
    "extra asset",
    "stale source",
    "read error",
  ])(
    "rejects %s while waiting for discovery without another write",
    async (reason) => {
      const s = sandbox();
      s.lag.release = 1;
      s.pause.mockImplementationOnce(async () => {
        if (reason === "tag") s.tags.push({ name: notes.tag });
        if (reason === "duplicate") s.releases.push(full);
        if (reason === "wrong ID") s.lag.other = true;
        if (reason === "changed draft")
          Object.assign(s.releases[0] ?? {}, { draft: false });
        if (reason === "extra asset")
          s.files.push(uploaded(assets[0] as Asset));
        if (reason === "stale source")
          s.fresh.mockRejectedValueOnce(Error("stale"));
        if (reason === "read error") s.lag.error = true;
      });
      await expect(s.run()).rejects.toThrow();
      expect(s.pause).toHaveBeenCalledTimes(1);
      expect(s.calls.filter((c) => !c.startsWith("GET"))).toEqual(["CREATE"]);
    },
  );
  it("only waits for the most recently confirmed upload", async () => {
    const s = sandbox();
    s.lag.assets = [0, 2, 1, 2];
    expect(await s.run()).toBe(full.html_url);
    expect(s.pause).toHaveBeenCalledTimes(5);
    expect(s.files).toEqual(assets.map(uploaded));
  });
  it("never retries a missing upload or resumes an incomplete draft", async () => {
    const s = sandbox();
    s.lag.assets = [99];
    await expect(s.run()).rejects.toThrow();
    expect(s.pause).toHaveBeenCalledTimes(5);
    expect(s.files).toHaveLength(1);
    await expect(s.run()).rejects.toThrow();
    expect(s.pause).toHaveBeenCalledTimes(5);
    expect(s.files).toHaveLength(1);
  });
  it("does not wait for a previously visible asset that disappears", async () => {
    const s = sandbox();
    const upload = s.api.upload;
    s.api.upload = async (id, file) => {
      const response = await upload(id, file);
      if (s.files.length === 2) s.files.shift();
      return response;
    };
    await expect(s.run()).rejects.toThrow();
    expect(s.pause).not.toHaveBeenCalled();
    expect(s.calls.filter((c) => c.startsWith("UPLOAD"))).toHaveLength(2);
  });
  it("uploads exactly four assets and reuses an identical draft without mutation", async () => {
    const s = sandbox();
    expect(request).toMatchObject({
      draft: true,
      prerelease: false,
      tag_name: notes.tag,
      target_commitish: evidence.sha,
    });
    expect(request.name).toBe(notes.tag);
    expect(await s.run()).toBe(full.html_url);
    expect(s.files).toEqual(assets.map(uploaded));
    expect(await s.run()).toBe(full.html_url);
    expect(s.calls.filter((c) => !c.startsWith("GET"))).toHaveLength(5);
    expect(s.fresh).toHaveBeenCalled();
  });
  it("rejects an initial stable release assumption or a stale baseline", () => {
    const published = { draft: false, prerelease: false, tag_name: "v1.2.3" };
    expect(() => checkBaseline([published], "first")).toThrow();
    expect(() => checkBaseline([published], "1.1.0")).toThrow();
    expect(() => checkBaseline([published], "1.2.4")).toThrow();
    expect(() =>
      checkBaseline([published, { ...published, tag_name: "v1.0.0" }], "1.2.3"),
    ).not.toThrow();
    expect(() =>
      checkBaseline([{ ...published, prerelease: true }], "first"),
    ).not.toThrow();
  });
  it.each([
    "tag",
    "published",
    "other target",
    "edited notes",
    "missing",
    "extra",
    "digest",
    "size",
    "starter",
    "changed source",
    "duplicate",
    "missing metadata",
  ])("stops before writing on %s", async (reason) => {
    const s = sandbox();
    const existing = { ...full };
    const items = assets.map(uploaded);
    switch (reason) {
      case "tag":
        s.tags.push({ name: notes.tag });
        break;
      case "published":
        Object.assign(existing, { draft: false });
        break;
      case "other target":
        existing.target_commitish = "b".repeat(40);
        break;
      case "edited notes":
        existing.body += "edit";
        break;
      case "missing":
        items.pop();
        break;
      case "extra":
        items.push(uploaded(assets[0] as Asset));
        break;
      case "digest":
        Object.assign(items[0] ?? {}, { digest: "sha256:bad" });
        break;
      case "size":
        Object.assign(items[0] ?? {}, { size: 0 });
        break;
      case "starter":
        Object.assign(items[0] ?? {}, { state: "starter" });
        break;
      case "changed source":
        s.fresh.mockRejectedValueOnce(Error("moved"));
        break;
      case "duplicate":
        s.releases.push(existing);
        break;
      case "missing metadata":
        s.releases.push({});
        break;
    }
    s.releases.push(existing);
    s.files.push(...items);
    await expect(s.run()).rejects.toThrow();
    expect(s.calls.every((c) => c.startsWith("GET"))).toBe(true);
  });
  it.each(["create", "upload"])(
    "re-reads after an uncertain %s without retry",
    async (step) => {
      const s = sandbox();
      if (step === "create")
        s.api.create = async () => {
          s.calls.push("CREATE");
          s.releases.push(full);
          throw Error("timeout");
        };
      else
        s.api.upload = async () => {
          s.calls.push("UPLOAD");
          throw Error("timeout");
        };
      await expect(s.run()).rejects.toThrow(/inspect/i);
      expect(s.calls.at(-1)).toMatch(/^GET/);
      await expect(s.run()).rejects.toThrow();
      expect(s.calls.filter((c) => c === "CREATE")).toHaveLength(1);
      expect(s.calls.filter((c) => c === "UPLOAD").length).toBeLessThanOrEqual(
        1,
      );
    },
  );
  it("rejects the first-release sentinel in published metadata", () => {
    const release = { draft: false, prerelease: false, tag_name: "v1.0.0" };
    expect(() =>
      checkBaseline([release, { ...release, tag_name: "vfirst" }], "1.0.0"),
    ).toThrow();
  });
  it.each(["tag", "draft"])(
    "stops if a %s appears during source revalidation",
    async (kind) => {
      const s = sandbox();
      s.fresh.mockImplementationOnce(async () => {
        if (kind === "tag") s.tags.push({ name: notes.tag });
        else s.releases.push(full);
      });
      await expect(s.run()).rejects.toThrow();
      expect(s.calls).not.toContain("CREATE");
    },
  );
  it("detects a concurrent publication and stops after one upload", async () => {
    const s = sandbox(),
      upload = s.api.upload;
    s.api.upload = async (id, file) => {
      const response = await upload(id, file);
      Object.assign(s.releases[0] ?? {}, { draft: false });
      return response;
    };
    await expect(s.run()).rejects.toThrow();
    expect(s.files).toHaveLength(1);
  });
  it("confines authenticated writes to creating drafts and uploading assets", async () => {
    const send = vi.fn(async (_url: string, _init: RequestInit) =>
      Response.json({ id: 9 }),
    );
    const api = github("test-token", send);
    await api.create(request);
    await api.upload(9, assets[0] as Asset);
    expect(
      send.mock.calls.map(([url, options]) => [
        url,
        options.method,
        options.redirect,
      ]),
    ).toEqual([
      [`https://api.github.com/repos/${repository}/releases`, "POST", "error"],
      [
        "https://uploads.github.com/repos/" +
          repository +
          "/releases/9/assets?name=" +
          assets[0]?.name,
        "POST",
        "error",
      ],
    ]);
    expect(JSON.parse(String(send.mock.calls[0]?.[1].body)).draft).toBe(true);
    await expect(
      api.create({ ...request, draft: false } as unknown as typeof request),
    ).rejects.toThrow();
    expect(send).toHaveBeenCalledTimes(2);
  });
  it("fails closed on API errors", async () => {
    await expect(
      github("test", async () => new Response("error", { status: 403 })).get(
        "releases",
      ),
    ).rejects.toThrow(/403/);
  });
});
