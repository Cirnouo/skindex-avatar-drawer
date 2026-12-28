import { createHash } from "node:crypto";
import {
  linkSync,
  mkdirSync,
  mkdtempSync,
  readFileSync,
  rmSync,
  symlinkSync,
  writeFileSync,
} from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterEach, beforeEach, expect, it } from "vitest";
import { png } from "../e2e/fixtures/png.ts";
import { LOCALES } from "../src/shared/constants.ts";
import { galleryReport } from "./edge-report.ts";
import { storeSlots } from "./readme/assets.ts";

const ids = { edge: 12, artwork: 43 };
const bytes = png({ width: 1280, height: 800 });
const sha256 = createHash("sha256").update(bytes).digest("hex");
const plan = {
  version: "1.2.3",
  tagSha: "c".repeat(40),
  sha256: "d".repeat(64),
  environment: 13,
  manifestDigest: "e".repeat(64),
  operationId: "private-operation",
  publisher: "private-name",
  productId: "private-account",
  recheck: async () => {},
  tileBytes: undefined,
  tile: "unverified" as const,
  files: storeSlots.flatMap((row) =>
    row.locale && row.slot
      ? [
          {
            ...row,
            locale: row.locale,
            slot: row.slot,
            bytes,
            sha256,
            status: "changed" as const,
            adoptedSha256: "b".repeat(64),
            url: "https://private-host/?token=secret",
          },
        ]
      : [],
  ),
};
let root: string;
let folder: string;
const read = (name: string) => readFileSync(join(folder, name), "utf8");
beforeEach(() => {
  root = mkdtempSync(join(tmpdir(), "gallery-report-"));
  folder = join(root, ".reports", "edge-store", "v1.2.3");
});
afterEach(() => {
  rmSync(root, { recursive: true, force: true });
});

it("shows the exact 30 PNGs offline and never exports session or portal data", () => {
  const report = galleryReport(root, plan, ids);
  expect(report.progressFile).toBe(join(folder, "progress.json"));
  const token = "f".repeat(64);
  report.draft(token);
  const data = read("plan.json");
  expect(JSON.parse(data)).toMatchObject({
    version: plan.version,
    edgeRun: ids.edge,
    artworkRun: ids.artwork,
    report: plan.manifestDigest,
    draft: token,
  });
  expect(JSON.parse(data).files).toHaveLength(30);
  const html = read("review.html");
  expect(html.match(/data:image\/png;base64,/g)).toHaveLength(30);
  expect(html).toContain(bytes.toString("base64"));
  expect(html).toContain("default-src 'none'");
  expect(html).not.toContain("<script");
  expect(() => report.finish("VERIFIED", new Map())).toThrow();
  const states = new Map(LOCALES.map((l) => [l, "VERIFIED"]));
  report.finish("VERIFIED", states);
  const result = read("result.json");
  expect(JSON.parse(result)).toMatchObject({
    verified: true,
    status: "VERIFIED",
  });
  expect(data + html + result).not.toMatch(/private-|secret|https?:\/\//);
  writeFileSync(report.progressFile, "prior");
  galleryReport(root, plan, ids);
  expect(read("progress.json")).toBe("prior");
  expect(JSON.parse(read("result.json")).verified).toBe(false);
});

it("rejects path components, changed files and unexpected input before rendering", () => {
  for (const extra of [
    { version: "../escape" },
    { files: plan.files.slice(1) },
    { files: plan.files.map((f) => ({ ...f, sha256: "a".repeat(64) })) },
    { files: plan.files.map((f) => ({ ...f, path: "<script>" })) },
  ])
    expect(() => galleryReport(root, { ...plan, ...extra }, ids)).toThrow();
});

it("refuses a linked reports directory", () => {
  const target = join(root, "target");
  mkdirSync(target);
  symlinkSync(target, join(root, ".reports"), "junction");
  expect(() => galleryReport(root, plan, ids)).toThrow();
});

it.each(["progress.json", "result.json", "review.html", "plan.json"])(
  "does not overwrite another file linked as %s",
  (name) => {
    mkdirSync(folder, { recursive: true });
    const original = join(root, "original");
    writeFileSync(original, "safe");
    linkSync(original, join(folder, name));
    expect(() => galleryReport(root, plan, ids)).toThrow();
    expect(readFileSync(original, "utf8")).toBe("safe");
  },
);
