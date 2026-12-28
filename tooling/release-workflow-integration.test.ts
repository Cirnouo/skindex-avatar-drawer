import {
  existsSync,
  mkdirSync,
  mkdtempSync,
  readFileSync,
  rmSync,
  writeFileSync,
} from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { describe, expect, it, onTestFinished, vi } from "vitest";
import { APP_VERSION } from "../src/shared/constants.ts";
import { buildFixture } from "./fixtures/release-source.ts";
import { canonicalZip, packagePaths } from "./package.ts";
import { digest, downloadedAssets } from "./release-bundle.ts";
import { repository, sourceEvidence } from "./release-source.ts";
import { workflow } from "./release-workflow.ts";

const exec = vi.hoisted(() => vi.fn());
vi.mock("node:child_process", () => ({ execFileSync: exec }));

const sha = "a".repeat(40);
const baseline = "0.1.0";
const tag = `v${APP_VERSION}`;
const chromiumName = `skindex-avatar-drawer-${tag}-chromium.zip`;
const firefoxName = `skindex-avatar-drawer-${tag}-firefox.zip`;

async function downloads() {
  exec.mockReset();
  const temp = mkdtempSync(join(tmpdir(), "release-fixture-"));
  onTestFinished(() => rmSync(temp, { force: true, recursive: true }));
  const root = join(temp, "packages");
  const chromium = await canonicalZip([
    ["background.js", Buffer.from("chromium")],
  ]);
  const firefox = await canonicalZip([
    ["background.js", Buffer.from("firefox")],
  ]);
  const build = buildFixture(sha, digest(chromium), digest(firefox));
  const evidence = await sourceEvidence(build.get, sha);
  for (const { browser, name } of evidence.packages) {
    const { directory, zip } = packagePaths(browser);
    const dir = join(root, name);
    mkdirSync(join(dir, directory), { recursive: true });
    writeFileSync(join(dir, zip), browser === "firefox" ? firefox : chromium);
  }
  const checksums = Buffer.from(
    `${digest(chromium)}  ${chromiumName}\n${digest(firefox)}  ${firefoxName}\n`,
  );
  return { temp, root, build, evidence, chromium, firefox, checksums };
}

describe("downloaded CI artifacts", () => {
  it("checks all three isolated pairs and hands the draft job the same two ZIPs without rebuilding", async () => {
    const s = await downloads();
    const verified = downloadedAssets(s.root, s.evidence, baseline);
    expect(exec).toHaveBeenCalledTimes(3);
    for (const { browser, sha256, name } of s.evidence.packages) {
      expect(exec).toHaveBeenCalledWith(
        "mise",
        ["run", "release:check", sha, sha256, baseline, browser],
        {
          stdio: "inherit",
          env: expect.objectContaining({
            RELEASE_PACKAGE_ROOT: join(s.root, name),
          }),
        },
      );
    }
    expect(verified).toEqual([
      { name: chromiumName, bytes: s.chromium, sha256: digest(s.chromium) },
      { name: firefoxName, bytes: s.firefox, sha256: digest(s.firefox) },
      {
        name: "SHA256SUMS.txt",
        bytes: s.checksums,
        sha256: digest(s.checksums),
      },
    ]);
    exec.mockClear();
    expect(downloadedAssets(s.root, s.evidence)).toEqual(verified);
    expect(exec).not.toHaveBeenCalled();
  });

  it.each([
    "extra root",
    "missing root",
    "extra ZIP",
    "missing ZIP",
    "folder as ZIP",
    "file as directory",
  ])("rejects an ambiguous CI inventory (%s)", async (change) => {
    const { root, evidence } = await downloads();
    const entry = evidence.packages.find((p) => p.browser === "edge");
    if (!entry) throw Error("Missing Edge fixture");
    const folder = join(root, entry.name);
    const zip = join(folder, packagePaths("edge").zip);
    const directory = join(folder, packagePaths("edge").directory);
    switch (change) {
      case "extra root":
        mkdirSync(join(root, "unknown"));
        break;
      case "missing root":
        rmSync(folder, { recursive: true });
        break;
      case "extra ZIP":
        writeFileSync(join(folder, "wrong.zip"), "extra");
        break;
      case "missing ZIP":
        rmSync(zip);
        break;
      case "folder as ZIP":
        rmSync(zip);
        mkdirSync(zip);
        break;
      case "file as directory":
        rmSync(directory, { recursive: true });
        writeFileSync(directory, "bad");
        break;
    }
    expect(() => downloadedAssets(root, evidence)).toThrow(
      change.endsWith("root")
        ? /three isolated downloads/
        : /Invalid downloaded artifact: edge/,
    );
  });

  it("checks bytes again if the draft download differs from the verification job", async () => {
    const { root, evidence, firefox } = await downloads();
    downloadedAssets(root, evidence, baseline);
    const edge = evidence.packages.find((p) => p.browser === "edge");
    if (!edge) throw Error("Missing Edge fixture");
    writeFileSync(join(root, edge.name, packagePaths("edge").zip), firefox);
    expect(() => downloadedAssets(root, evidence)).toThrow(
      /altered package for edge/,
    );
    edge.sha256 = digest(firefox);
    expect(() => downloadedAssets(root, evidence)).toThrow(
      /Chrome and Edge ZIPs differ/,
    );
  });

  it("propagates a failed pair audit before verifying another browser", async () => {
    const { root, evidence } = await downloads();
    exec.mockImplementationOnce(() => {
      throw Error("manifest check failed");
    });
    expect(() => downloadedAssets(root, evidence, baseline)).toThrow(
      "manifest check failed",
    );
    expect(exec).toHaveBeenCalledOnce();
  });
});

async function rehearsal() {
  const s = await downloads();
  const output = join(s.temp, "output");
  const summary = join(s.temp, "verify-summary");
  const checkout = { head: sha, status: "" };
  exec.mockImplementation((program: string, args: string[]) => {
    if (program === "git" && args.join(" ") === "rev-parse HEAD")
      return checkout.head;
    if (
      program === "git" &&
      args.join(" ") === "status --porcelain --untracked-files=all"
    )
      return checkout.status;
    if (program === "mise" && args[1] === "release:check") return;
    throw Error("Unexpected subprocess");
  });
  const env: NodeJS.ProcessEnv = {
    GITHUB_ACTIONS: "true",
    GITHUB_EVENT_NAME: "workflow_dispatch",
    GITHUB_REPOSITORY: repository,
    GITHUB_WORKFLOW_REF: `${repository}/.github/workflows/release.yml@refs/heads/main`,
    GITHUB_REF: "refs/heads/main",
    GITHUB_JOB: "verify",
    GITHUB_SHA: sha,
    REVIEWED_SHA: sha,
    RELEASE_VERSION: APP_VERSION,
    RELEASE_BASELINE: baseline,
    GH_TOKEN: "synthetic-token",
    RUNNER_TEMP: s.temp,
    GITHUB_OUTPUT: output,
    GITHUB_STEP_SUMMARY: summary,
  };
  const stable = { tag_name: `v${baseline}`, draft: false, prerelease: false };
  const api = `https://api.github.com/repos/${repository}/`;
  const send = vi.fn(async (url: string, init: RequestInit) => {
    expect(new Headers(init.headers).get("authorization")).toBe(
      "Bearer synthetic-token",
    );
    expect(init.redirect).toBe("error");
    expect(init.method ?? "GET").toBe("GET");
    expect(url.startsWith(api)).toBe(true);
    const path = url.slice(api.length);
    if (path.startsWith("releases?")) return Response.json([stable]);
    return Response.json(await s.build.get(path));
  });
  vi.stubGlobal("fetch", send);
  const log = vi.spyOn(console, "log").mockImplementation(() => {});
  onTestFinished(() => {
    vi.unstubAllGlobals();
    log.mockRestore();
  });
  async function pin() {
    await workflow("source", env);
    const lines = readFileSync(output, "utf8").trimEnd().split("\n");
    expect(lines).toEqual([
      "run=13",
      "ids=1,2,3",
      `evidence=${JSON.stringify(s.evidence)}`,
    ]);
    env.RELEASE_EVIDENCE = lines[2]?.slice("evidence=".length);
  }
  return { ...s, env, checkout, summary, pin, send };
}

describe("release selection and verification", () => {
  it("carries the selected job attempts, input IDs and digest list into the read-only summary", async () => {
    const s = await rehearsal();
    await s.pin();
    await workflow("verify", s.env);
    const summary = readFileSync(s.summary, "utf8");
    expect(summary).toContain("/actions/runs/13/attempts/2");
    expect(summary).toContain("/actions/runs/17/attempts/1");
    expect(summary).toContain(`/compare/v${baseline}...${tag}`);
    for (const p of s.evidence.packages)
      expect(summary).toContain(
        `${p.browser} artifact ${p.id} · ${p.container} · ZIP SHA-256 ${p.sha256}`,
      );
    for (const [name, bytes] of [
      [chromiumName, s.chromium],
      [firefoxName, s.firefox],
      ["SHA256SUMS.txt", s.checksums],
    ] as const)
      expect(summary).toContain(
        `\`${name}\` · ${bytes.length} bytes · \`${digest(bytes)}\``,
      );
    expect(summary).not.toMatch(
      /synthetic-token|Inspect the unpublished draft/,
    );
    expect(exec.mock.calls.filter(([cmd]) => cmd === "mise")).toHaveLength(3);
  });

  it.each(["unreviewed", "wrong checkout", "untracked file"])(
    "refuses %s before contacting GitHub",
    async (change) => {
      const s = await rehearsal();
      if (change === "unreviewed") s.env.REVIEWED_SHA = "b".repeat(40);
      if (change === "wrong checkout") s.checkout.head = "c".repeat(40);
      if (change === "untracked file") s.checkout.status = "?? unrelated";
      await expect(s.pin()).rejects.toThrow(/reviewed clean revision/);
      expect(s.send).not.toHaveBeenCalled();
    },
  );

  it("requires the step output path before reporting a selection", async () => {
    const s = await rehearsal();
    delete s.env.GITHUB_OUTPUT;
    await expect(s.pin()).rejects.toThrow("Missing output file");
  });

  it.each(["RUNNER_TEMP", "GITHUB_STEP_SUMMARY"])(
    "refuses verification without %s",
    async (key) => {
      const s = await rehearsal();
      await s.pin();
      delete s.env[key];
      await expect(workflow("verify", s.env)).rejects.toThrow(
        "Missing runner paths",
      );
      expect(existsSync(s.summary)).toBe(false);
    },
  );

  it("does not use a replaced artifact even when the ZIP digest still matches", async () => {
    const s = await rehearsal();
    await s.pin();
    const [artifact] = s.build.artifacts;
    if (!artifact) throw Error("Missing fixture");
    artifact.id = 100;
    await expect(workflow("verify", s.env)).rejects.toThrow(
      /Source evidence differs/,
    );
    expect(exec.mock.calls.some(([cmd]) => cmd === "mise")).toBe(false);
    expect(existsSync(s.summary)).toBe(false);
  });
});
