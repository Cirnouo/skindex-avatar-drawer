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
    "extends the actual %s popup color under the floating skin",
    (theme) => {
      const shot = { src: "popup", width: 396, height: 424 };
      const background =
        theme === "light" ? "rgb(230, 230, 230)" : "rgb(32, 32, 32)";
      const art = skinDrag(
        { theme, choose: { ...shot, background }, drop: shot, texture: "skin" },
        "choose",
      );
      expect(art.source).toContain(
        `<rect width="100%" height="100%" fill="${background}"/>`,
      );
    },
  );

  it("plans both themes and actions for every locale plus shared artwork", () => {
    expect(new Set(assetNames).size).toBe(96);
    expect(assetNames).not.toContain("layers.png");
    for (const badge of [
      "chrome",
      "release",
      "downloads",
      "node",
      "pnpm",
      "wxt",
      "license",
    ])
      expect(assetNames).toContain(`${badge}.svg`);
    for (const locale of ["en", "zh-CN", "ja", "ru", "ko"]) {
      for (const theme of ["light", "dark"]) {
        for (const step of [
          "hero",
          "hero-narrow",
          "link",
          "choose",
          "drop",
          "preview",
          "draw",
        ])
          expect(assetNames).toContain(`${locale}/${step}-${theme}.webp`);
        expect(assetNames).toContain(`open-${theme}.webp`);
        expect(assetNames).toContain(`save-${theme}.webp`);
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
