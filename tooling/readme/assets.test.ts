import {
  mkdirSync,
  mkdtempSync,
  readdirSync,
  readFileSync,
  renameSync,
  rmSync,
  symlinkSync,
  writeFileSync,
} from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { skinDrag } from "./artwork.ts";
import { assetNames, outputRoot, pair, publish } from "./assets.ts";

describe("README media", () => {
  it.each(["light", "dark"] as const)(
    "lets the full-size skin cross the %s popup edge before drop",
    (theme) => {
      const shot = { src: "popup", width: 396, height: 424 };
      const capture = { theme, choose: shot, drop: shot, texture: "skin" };
      for (const phase of ["choose", "drop"] as const) {
        const art = skinDrag(capture, phase);
        const inset = phase === "choose" ? 12 : 10;
        expect(art.width).toBe(phase === "choose" ? 976 : 832);
        expect(art.height).toBe((shot.height + inset * 2) * 2);
        expect(art.source).toContain(`translate(${inset} ${inset})`);
        expect(art.source).toContain('stroke-width="1.5"');
        expect(art.source).toContain('filter="url(#popup-shadow)"');
        expect(art.source).toContain(
          '<image href="popup" width="396" height="424"/>',
        );
        expect(art.source).toContain('<image href="skin"');
        if (phase === "choose") {
          expect(art.source).toContain("translate(318 54) scale(1)");
          expect(art.source).toContain("translate(400 170)");
          expect(art.source.indexOf('<image href="skin"')).toBeGreaterThan(
            art.source.indexOf('stroke-width="1.5"'),
          );
          expect(art.source).not.toContain('width="100%" height="100%"');
        }
      }
    },
  );

  it("plans both themes and actions for every locale plus shared artwork", () => {
    expect(new Set(assetNames).size).toBe(128);
    expect(assetNames).not.toContain("layers.png");
    expect(assetNames).not.toContain("release.svg");
    for (const locale of ["en", "zh-CN", "zh-TW", "ja", "ru", "ko"]) {
      for (const theme of ["light", "dark"]) {
        for (const step of [
          "hero",
          "hero-narrow",
          "link",
          "choose",
          "drop",
          "preview",
          "download",
          "draw",
          "save",
        ])
          expect(assetNames).toContain(`${locale}/${step}-${theme}.webp`);
        expect(assetNames).toContain(`open-${theme}.webp`);
        expect(assetNames).not.toContain(`save-${theme}.webp`);
      }
    }
    expect(outputRoot([])).toBe("docs/assets");
    expect(outputRoot(["--stage"])).toBe(".reports/readme");
    expect(() => outputRoot(["--out", "../public"])).toThrow(
      "mise run tools:readme",
    );
  });

  it("refuses a wrong locale or a repeated theme", () => {
    const day: { locale: "ja"; theme: "light" | "dark" } = {
      locale: "ja",
      theme: "light",
    };
    const night = { locale: "ja", theme: "dark" } as const;
    expect(pair("ja", day, night)).toEqual([day, night]);
    expect(() => pair("ja", day, day)).toThrow();
    expect(() => pair("ru", day, night)).toThrow();
  });
});

describe("README output ownership", () => {
  let root: string;
  const pictures = new Map(assetNames.map((name) => [name, Buffer.from(name)]));
  const read = (name: string) =>
    readFileSync(join(root, "docs/assets", name), "utf8");
  beforeEach(() => {
    root = mkdtempSync(join(tmpdir(), "readme-"));
    mkdirSync(join(root, "docs/assets/en"), { recursive: true });
    writeFileSync(join(root, "docs/assets/en/hero-light.webp"), "old");
    writeFileSync(join(root, "docs/assets/guide-en-light.png"), "guide");
  });
  afterEach(() => rmSync(root, { recursive: true, force: true }));

  it("publishes six independent download posters without touching the verified gallery", () => {
    const extra = new Map(
      ["en", "zh-CN", "zh-TW", "ja", "ko", "ru"].map((locale) => [
        `${locale}/5-download-dark.png`,
        Buffer.from(locale),
      ]),
    );
    expect(publish(root, ".reports/store-extra", extra)).toBe(6);
    expect(publish(root, ".reports/store-extra", extra)).toBe(0);
    extra.delete("ja/5-download-dark.png");
    expect(() => publish(root, ".reports/store-extra", extra)).toThrow("count");
    extra.set("../wrong.png", Buffer.from("stray"));
    expect(() => publish(root, ".reports/store-extra", extra)).toThrow(
      "ja/5-download-dark.png",
    );
  });
  it("stages the store tile and four screenshots per language separately", () => {
    const names = [
      "tile-440x280.png",
      ...["en", "zh-CN", "zh-TW", "ja", "ko", "ru"].flatMap((locale) =>
        ["1-draw-light", "2-choose-dark", "3-preview-light", "4-save-dark"].map(
          (step) => `${locale}/${step}.png`,
        ),
      ),
    ];
    const data = new Map(names.map((name) => [name, Buffer.from(name)]));
    expect(publish(root, ".reports/store", data)).toBe(25);
    expect(publish(root, ".reports/store", data)).toBe(0);
    for (const name of names)
      expect(readFileSync(join(root, ".reports/store", name), "utf8")).toBe(
        name,
      );
    expect(
      readFileSync(join(root, "docs/assets/en/hero-light.webp"), "utf8"),
    ).toBe("old");
    data.delete("en/1-draw-light.png");
    data.set("../stray.png", Buffer.from("stray"));
    expect(() => publish(root, ".reports/store", data)).toThrow(/1-draw-light/);
  });
  it("limits replacements to the approved list and skips unchanged images", () => {
    expect(publish(root, "docs/assets", pictures)).toBe(assetNames.length);
    expect(read("en/hero-light.webp")).toBe("en/hero-light.webp");
    expect(read("guide-en-light.png")).toBe("guide");
    expect(publish(root, "docs/assets", pictures)).toBe(0);
  });
  it("leaves the live set alone in staging mode", () => {
    publish(root, ".reports/readme", pictures);
    expect(read("en/hero-light.webp")).toBe("old");
  });
  it("preflights missing, empty and unexpected files before writing", () => {
    const missing = new Map(pictures);
    missing.delete("ru/hero-dark.webp");
    const extra = new Map(pictures);
    extra.set("../anything", Buffer.from("bad"));
    const empty = new Map(pictures);
    empty.set("ko/actions-dark.webp", Buffer.alloc(0));
    for (const batch of [missing, extra, empty]) {
      expect(() => publish(root, "docs/assets", batch)).toThrow();
      expect(read("en/hero-light.webp")).toBe("old");
    }
  });
  it("rejects a redirected output directory", () => {
    symlinkSync(
      join(root, "docs/assets/en"),
      join(root, "docs/assets/ko"),
      "junction",
    );
    expect(() => publish(root, "docs/assets", pictures)).toThrow(/link/i);
    expect(read("en/hero-light.webp")).toBe("old");
  });
  it("stages all bytes before promotion and cleans up a partial write", () => {
    let writes = 0;
    const fail: typeof writeFileSync = (file, data) => {
      writeFileSync(file, data);
      if (++writes === 10) throw new Error("out of space");
    };
    const oldFiles = () =>
      readdirSync(join(root, "docs/assets"), { recursive: true }).sort();
    const before = oldFiles();
    expect(() =>
      publish(root, "docs/assets", pictures, renameSync, fail),
    ).toThrow(/out of space/);
    expect(read("en/hero-light.webp")).toBe("old");
    expect(oldFiles()).toEqual(before);
  });
  it("restores previous files when promotion fails", () => {
    let count = 0;
    const fail: typeof renameSync = (from, to) => {
      if (++count === 6) throw new Error("simulated lock");
      renameSync(from, to);
    };
    expect(() => publish(root, "docs/assets", pictures, fail)).toThrow(
      /simulated lock/,
    );
    expect(read("en/hero-light.webp")).toBe("old");
    expect(() => read("en/hero-dark.webp")).toThrow();
  });
});
