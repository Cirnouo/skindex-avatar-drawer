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
import { editorWindow, skinDrag } from "./artwork.ts";
import { assetNames, outputRoot, pair, publish } from "./assets.ts";

describe("README media", () => {
  it.each(["light", "dark"] as const)(
    "points to the pinned fox above the intact %s editor",
    (theme) => {
      const shot = { src: "editor", width: 592, height: 392 };
      const art = editorWindow(shot, theme);
      expect([art.width, art.height]).toEqual([1188, 964]);
      expect(art.source).toContain(
        '<image href="editor" width="592" height="392"/>',
      );
      expect(art.source).toContain("minecraftskins.com");
      expect(art.source).toContain("/avatar-maker/");
      expect(art.source).toContain('id="profile"');
      expect(art.source).toContain('id="extensions"');
      const fox = readFileSync("public/icons/icon-128.png").toString("base64");
      expect(art.source).toContain(`href="data:image/png;base64,${fox}"`);
      expect(art.source).toContain('id="fox-target"');
      expect(art.source).toContain('id="click-pointer"');
      expect(art.source).toContain('id="toolbar-arrow"');
      expect(art.source).not.toMatch(/href="https?:/);
    },
  );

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
    expect(new Set(assetNames).size).toBe(104);
    expect(assetNames).not.toContain("layers.png");
    expect(assetNames).not.toContain("release.svg");
    for (const locale of ["en", "zh-CN", "zh-TW", "ja", "ru", "ko"]) {
      for (const theme of ["light", "dark"]) {
        for (const step of [
          "hero",
          "hero-narrow",
          "choose",
          "drop",
          "preview",
          "draw",
          "save",
        ])
          expect(assetNames).toContain(`${locale}/${step}-${theme}.webp`);
        expect(assetNames).toContain(`open-${theme}.webp`);
        expect(assetNames).not.toContain(`${locale}/download-${theme}.webp`);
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

  it("stages four screenshots per language and retires both fifth posters", () => {
    const names = [
      "tile-440x280.png",
      ...["en", "zh-CN", "zh-TW", "ja", "ko", "ru"].flatMap((locale) =>
        ["1-draw-light", "2-choose-dark", "3-preview-light", "4-save-dark"].map(
          (step) => `${locale}/${step}.png`,
        ),
      ),
    ];
    const data = new Map(names.map((name) => [name, Buffer.from(name)]));
    const folder = join(root, ".reports/store/en");
    mkdirSync(folder, { recursive: true });
    writeFileSync(join(folder, "5-download-dark.png"), "old");
    writeFileSync(join(folder, "5-link-dark.png"), "old");
    expect(publish(root, ".reports/store", data)).toBe(25);
    expect(readdirSync(folder)).not.toContain("5-link-dark.png");
    writeFileSync(join(folder, "5-link-dark.png"), "stale");
    expect(publish(root, ".reports/store", data)).toBe(0);
    expect(readdirSync(folder)).not.toContain("5-link-dark.png");
    expect(readdirSync(folder)).not.toContain("5-download-dark.png");
    for (const name of names)
      expect(readFileSync(join(root, ".reports/store", name), "utf8")).toBe(
        name,
      );
    expect(
      readFileSync(join(root, "docs/assets/en/hero-light.webp"), "utf8"),
    ).toBe("old");
    const old = new Map(data).set("en/5-link-dark.png", Buffer.from("old"));
    expect(() => publish(root, ".reports/store", old)).toThrow("count");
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
    const folder = join(root, ".reports/readme/ja");
    mkdirSync(folder, { recursive: true });
    writeFileSync(join(folder, "download-light.webp"), "old");
    writeFileSync(join(folder, "link-dark.webp"), "old");
    writeFileSync(join(folder, "other.webp"), "custom");
    publish(root, ".reports/readme", pictures);
    expect(readdirSync(folder)).not.toContain("download-light.webp");
    expect(readdirSync(folder)).not.toContain("link-dark.webp");
    expect(readFileSync(join(folder, "other.webp"), "utf8")).toBe("custom");
    expect(read("en/hero-light.webp")).toBe("old");
  });
  it("recovers retired staged files when promotion fails", () => {
    const folder = join(root, ".reports/readme/ja");
    mkdirSync(folder, { recursive: true });
    const old = join(folder, "download-dark.webp");
    writeFileSync(old, "old");
    const fail: typeof renameSync = (from, to) => {
      if (String(to).endsWith("preview-light.webp")) throw new Error("locked");
      renameSync(from, to);
    };
    expect(() => publish(root, ".reports/readme", pictures, fail)).toThrow(
      "locked",
    );
    expect(readFileSync(old, "utf8")).toBe("old");
  });
  it("refuses to remove a directory under a retired filename", () => {
    const folder = join(root, ".reports/readme/en/download-dark.webp");
    mkdirSync(folder, { recursive: true });
    writeFileSync(join(folder, "notes"), "keep");
    expect(() => publish(root, ".reports/readme", pictures)).toThrow();
    expect(readFileSync(join(folder, "notes"), "utf8")).toBe("keep");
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
