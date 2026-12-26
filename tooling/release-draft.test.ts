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
  const api = {
    get: async (path: string) => {
      calls.push(`GET ${path}`);
      switch (path.split("?")[0]) {
        case "tags":
          return tags;
        case "releases":
          return releases;
        case "releases/9":
          return releases[0];
        case "releases/9/assets":
          return files;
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
  const run = () => ensureDraft(api, request, assets, "first", fresh);
  return { releases, files, tags, api, calls, fresh, run };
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
