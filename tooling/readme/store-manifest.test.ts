import { createHash } from "node:crypto";
import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { png } from "../../e2e/fixtures/png.ts";
import { LOCALES } from "../../src/shared/constants.ts";
import { compareArtwork } from "./store-manifest.ts";

const screenshot = { width: 1280, height: 800 };
const tile = { width: 440, height: 280 };
const sample = png(screenshot);
const variant = png({ ...screenshot, portrait: true });
const tilePath = "tile-440x280.png";
const gallery = new Map<string, Buffer>(
  ["zh-CN", "zh-TW", "en", "ja", "ko", "ru"].flatMap((locale) =>
    [
      "1-draw-light",
      "2-choose-dark",
      "3-preview-light",
      "4-save-dark",
      "5-download-dark",
    ].map((name) => [`${locale}/${name}.png`, sample] as const),
  ),
);
gallery.set(tilePath, png(tile));
const source = {
  releaseId: 14,
  tag: "v1.2.3",
  sha: "f".repeat(40),
  runId: 57,
  runAttempt: 2,
  artifactId: 89,
  artifactSha256: "b".repeat(64),
};
const empty = { schemaVersion: 1, sources: [] };
const baseline = (files: unknown[]) => ({
  schemaVersion: 1,
  sources: [{ ...source, files }],
});

describe("reviewed store artwork", () => {
  it("marks every unknown slot for review and validates the checked-in baseline", () => {
    const files = compareArtwork(gallery, empty);
    expect(files.map((f) => f.path)).toEqual([...gallery.keys()]);
    expect(files.every((f) => f.status === "unverified")).toBe(true);
    expect(files[0]).toEqual({
      locale: "zh-CN",
      slot: 1,
      path: "zh-CN/1-draw-light.png",
      ...screenshot,
      sha256: createHash("sha256").update(sample).digest("hex"),
      status: "unverified",
    });
    expect(files.at(-1)).toMatchObject({
      locale: null,
      slot: null,
      path: tilePath,
      ...tile,
    });
    const reviewed = JSON.parse(
      readFileSync("docs/evidences/store-artwork.json", "utf8"),
    );
    expect(compareArtwork(gallery, reviewed)).toHaveLength(
      LOCALES.length * 5 + 1,
    );
  });

  it("compares bytes with adopted slots only, independently across releases", () => {
    const files = compareArtwork(gallery, empty);
    const previous = baseline(files.filter((file) => file.slot !== 5));
    const additions = compareArtwork(gallery, previous).filter(
      (file) => file.status === "unverified",
    );
    expect(additions.map((file) => file.path)).toEqual(
      LOCALES.map((locale) => `${locale}/5-download-dark.png`),
    );
    const adopted = baseline(files);
    expect(
      compareArtwork(gallery, adopted).every((f) => f.status === "unchanged"),
    ).toBe(true);
    const next = new Map(gallery);
    const path = "ko/2-choose-dark.png";
    next.set(path, variant);
    next.set(tilePath, png({ ...tile, lowAlpha: true }));
    const changes = (images: Map<string, Buffer>) =>
      compareArtwork(images, adopted)
        .filter((f) => f.status === "changed")
        .map((f) => f.path);
    expect(changes(next)).toEqual([path, tilePath]);
    const partial = baseline(files.slice(0, 4));
    partial.sources.push({
      ...source,
      releaseId: 15,
      tag: "v1.2.4",
      sha: "c".repeat(40),
      runId: 58,
      artifactId: 90,
      artifactSha256: "d".repeat(64),
      files: files.slice(-1),
    });
    const result = compareArtwork(next, partial);
    expect(result.filter((f) => f.status === "unverified")).toHaveLength(
      LOCALES.length * 5 - 4,
    );
    expect(result.at(-1)?.status).toBe("changed");
    // Simulate a version-only change, then a font change in one Save caption.
    const version = new Map(gallery);
    for (const name of version.keys())
      if (/\/[123]-/.test(name)) version.set(name, variant);
    expect(changes(version)).toHaveLength(LOCALES.length * 3);
    version.set("ja/4-save-dark.png", variant);
    expect(changes(version)).toContain("ja/4-save-dark.png");
  });

  it("rejects duplicate slots, mixed provenance and malformed adoption records", () => {
    const files = compareArtwork(gallery, empty);
    const [first, second] = files;
    for (const invalid of [
      null,
      { ...empty, schemaVersion: 2 },
      baseline([first, first]),
      ...[
        { slot: 2 },
        { locale: "en" },
        { width: 800 },
        { path: "../a" },
        { sha256: "a" },
        { artifactId: 999 },
      ].map((bad) => baseline([{ ...first, ...bad }])),
      ...[
        { runId: 0 },
        { runAttempt: -1 },
        { sha: "bad" },
        { tag: "v1.0" },
        { artifactSha256: "bad" },
        { releaseId: "1" },
      ].map((bad) => ({
        ...empty,
        sources: [{ ...source, ...bad, files: [first] }],
      })),
      {
        ...empty,
        sources: [
          { ...source, files: [first] },
          { ...source, runId: 58, files: [second] },
        ],
      },
    ])
      expect(() => compareArtwork(gallery, invalid)).toThrow();
  });

  it("rejects missing, extra, misplaced, corrupt and truncated screenshots", () => {
    const path = "zh-CN/1-draw-light.png";
    const missing = new Map(gallery);
    missing.delete(path);
    expect(() => compareArtwork(missing, empty)).toThrow();
    expect(() =>
      compareArtwork(new Map(gallery).set("extra.png", sample), empty),
    ).toThrow();
    const corrupt = Buffer.from(sample);
    corrupt.writeUInt32BE(0, 29);
    for (const bytes of [
      Buffer.alloc(0),
      png(tile),
      sample.subarray(0, -1),
      corrupt,
      png({ ...screenshot, brokenDeflate: true }),
      png({ ...screenshot, animated: true }),
    ])
      expect(() =>
        compareArtwork(new Map(gallery).set(path, bytes), empty),
      ).toThrow();
  });
});
