import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { describe, expect, it, onTestFinished, vi } from "vitest";
import { APP_VERSION } from "../src/shared/constants.ts";
import { buildFixture } from "./fixtures/release-source.ts";
import { canonicalZip, packagePaths } from "./package.ts";
import { digest, downloadedAssets } from "./release-bundle.ts";
import { sourceEvidence } from "./release-source.ts";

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
