import {
  mkdtempSync,
  readdirSync,
  readFileSync,
  rmSync,
  symlinkSync,
  writeFileSync,
} from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterEach, beforeEach, expect, it } from "vitest";
import { png } from "../../e2e/fixtures/png.ts";
import { APP_VERSION } from "../../src/shared/constants.ts";
import { publish, storeSlots } from "./assets.ts";
import { renderReport } from "./store-manifest.ts";
import { finishReport } from "./store-report.ts";

const tag = `v${APP_VERSION}`;
const baseline = { schemaVersion: 1, sources: [] };
const screenshot = png({ width: 1280, height: 800 });
const tile = png({ width: 440, height: 280 });
const images = new Map(
  storeSlots.map((s) => [s.path, s.locale ? screenshot : tile] as const),
);
const env = {
  RELEASE_TAG: tag,
  RELEASE_ID: "64",
  RELEASE_SHA: "a".repeat(40),
  GITHUB_RUN_ID: "35",
  GITHUB_RUN_ATTEMPT: "2",
  STORE_ARTIFACT_ID: "91",
  STORE_ARTIFACT_SHA256: "b".repeat(64),
};
let root: string;
beforeEach(() => {
  root = mkdtempSync(join(tmpdir(), "store-report-"));
  publish(root, ".reports/store", images);
  renderReport(root, images, baseline);
});
afterEach(() => rmSync(root, { recursive: true, force: true }));

it("binds unchanged staged images to the exact store artifact and release", () => {
  const report = join(root, ".reports/store-report");
  const manifest = () =>
    JSON.parse(readFileSync(join(report, "manifest.json"), "utf8"));
  const local = manifest();
  expect(local).not.toHaveProperty("artifactId");
  const summary = finishReport(root, baseline, env);
  expect(manifest()).toEqual({
    schemaVersion: 1,
    tag,
    sha: env.RELEASE_SHA,
    runId: 35,
    runAttempt: 2,
    releaseId: 64,
    artifactId: 91,
    artifactSha256: env.STORE_ARTIFACT_SHA256,
    files: local.files,
  });
  expect(readdirSync(report).sort()).toEqual(["manifest.json", "summary.md"]);
  expect(readFileSync(join(report, "summary.md"), "utf8")).toBe(summary);
  expect(summary).toContain("25 unverified");
  expect(summary).not.toContain("/5-");
  for (const { path } of storeSlots) expect(summary).toContain(path);
  expect(summary).toContain(env.STORE_ARTIFACT_SHA256);
  expect(() => finishReport(root, baseline, env)).toThrow();
});

it("refuses mismatched uploads, stale files, and alternate output paths", () => {
  for (const bad of [
    { RELEASE_TAG: "v999.0.0" },
    { RELEASE_SHA: "" },
    { RELEASE_ID: "3.4" },
    { STORE_ARTIFACT_ID: "0" },
    { GITHUB_RUN_ID: "1e2" },
    { GITHUB_RUN_ATTEMPT: "-1" },
    { STORE_ARTIFACT_SHA256: "bad" },
  ])
    expect(() => finishReport(root, baseline, { ...env, ...bad })).toThrow();
  const store = join(root, ".reports/store");
  const extra = join(store, "extra.png");
  writeFileSync(extra, screenshot);
  expect(() => finishReport(root, baseline, env)).toThrow();
  rmSync(extra);
  writeFileSync(
    join(store, "tile-440x280.png"),
    png({ width: 440, height: 280, portrait: true }),
  );
  expect(() => finishReport(root, baseline, env)).toThrow();
  writeFileSync(join(store, "tile-440x280.png"), tile);
  const report = join(root, ".reports/store-report");
  rmSync(report, { recursive: true });
  symlinkSync(store, report, "junction");
  expect(() => renderReport(root, images, baseline)).toThrow(/link/i);
});
