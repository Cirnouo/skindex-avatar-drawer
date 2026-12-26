import { existsSync, readFileSync } from "node:fs";
import { dirname, resolve } from "node:path";
import { describe, expect, it } from "vitest";
import { LOCALES } from "../../src/shared/constants.ts";
import { browsers, installBadge } from "./install.ts";

describe.each(LOCALES)("README in %s", (locale) => {
  const file = locale === "en" ? "README.md" : `.github/README.${locale}.md`;
  const html = readFileSync(file, "utf8");
  const exists = (url: string) =>
    existsSync(resolve(dirname(file), url.split("#")[0] ?? ""));

  it("ends the localized license section with just the MIT link", () => {
    const heading = {
      en: "License",
      "zh-CN": "许可证",
      ja: "ライセンス",
      ko: "라이선스",
      ru: "Лицензия",
    }[locale];
    const path = locale === "en" ? "LICENSE" : "../LICENSE";
    const last = html.trimEnd().split(/^## /m).at(-1);
    expect(last?.split(/\r?\n/)).toEqual([heading, "", `[MIT](${path})`]);
    expect(exists(path)).toBe(true);
    expect(html).toContain(
      `<a href="${path}"><img src="https://img.shields.io/badge/License-MIT-655783"`,
    );
  });

  it("shows release, line coverage and build badges in every language", () => {
    const pkg = JSON.parse(readFileSync("package.json", "utf8"));
    const manifest = locale === "en" ? "package.json" : "../package.json";
    expect(html).toContain(
      `<a href="${manifest}"><img src="https://img.shields.io/badge/Node.js-${pkg.engines.node}-`,
    );
    const badges = Array.from(
      html.matchAll(
        /<img src="https:\/\/img\.shields\.io\/badge\/([^"]+)" alt="[^"]+"/g,
      ),
      (match) => match[1],
    );
    expect(badges).toEqual([
      "Release-Unreleased-F67520",
      "Downloads-0-168AF5",
      "codecov-91.76%25-brightgreen?logo=codecov&amp;logoColor=F01F7A",
      "License-MIT-655783",
      "WebExtension-MV3-FF832B",
      `Node.js-${pkg.engines.node}-5FA04E?logo=nodedotjs&amp;logoColor=87E475`,
      `pnpm-${pkg.packageManager.split("@")[1]}-168AF5?logo=pnpm&amp;logoColor=73CDFF`,
      `WXT-${pkg.devDependencies.wxt}-04BE82?logo=wxt&amp;logoColor=54F3B6`,
    ]);
  });

  it("links the live CI badge to main pushes and identifies the coverage source", () => {
    const [header = ""] = html.split("</div>");
    expect(header).toContain(
      '<a href="https://github.com/Cirnouo/skindex-avatar-drawer/actions/workflows/ci.yml?query=branch%3Amain+event%3Apush"><img src="https://img.shields.io/github/actions/workflow/status/Cirnouo/skindex-avatar-drawer/ci.yml?branch=main&amp;event=push&amp;label=CI&amp;logo=github&amp;logoColor=959da5" alt="',
    );
    expect(header).toMatch(
      /<img src="[^"]+logo=codecov[^"]*" alt="[^"]*91\.76%" title="Vitest V8[^"]+"/,
    );
  });

  it("links CodeQL to main pushes between CI and the license", () => {
    const [header = ""] = html.split("</div>");
    const badge =
      '<a href="https://github.com/Cirnouo/skindex-avatar-drawer/actions/workflows/codeql.yml?query=branch%3Amain+event%3Apush"><img src="https://github.com/Cirnouo/skindex-avatar-drawer/actions/workflows/codeql.yml/badge.svg?branch=main&amp;event=push"';
    expect(header).toContain(badge);
    const position = header.indexOf(badge);
    expect(header.slice(0, position)).toContain("label=CI&amp;");
    expect(header.slice(position)).toContain("/badge/License-MIT-");
  });

  it("offers three independent installation links directly below the poster", () => {
    const [header = ""] = html.split("</div>");
    const links = header.slice(header.lastIndexOf("</picture>"));
    for (const browser of browsers) {
      expect(links).toContain(`<a href="#install-${browser}"><img src="`);
      expect(links).toContain(`/${locale}/install-${browser}.svg`);
      expect(html).toContain(`<a name="install-${browser}"></a>`);
      expect(
        readFileSync(`docs/assets/${locale}/install-${browser}.svg`, "utf8"),
      ).toBe(installBadge(browser, locale).source);
      expect(html).toContain(`mise run build:${browser}`);
      expect(html).toContain(`.output/${browser}-mv3/`);
    }
    const table = html.match(/<table>[\s\S]*?<\/table>/)?.[0] ?? "";
    expect(
      table.match(/<a name="install-(chrome|edge|firefox)">/g),
    ).toHaveLength(3);
    for (const address of [
      "chrome://extensions",
      "edge://extensions",
      "about:debugging",
    ])
      expect(table).toContain(address);
    expect(table).toContain("manifest.json");
    expect(html).toMatch(/^mise run build$/m);
    expect(html).toContain("mise run verify:package");
  });

  it("filters the entire clickable picture by the GitHub page theme", () => {
    const links = Array.from(
      html.matchAll(/<a href="([^"]+\.webp[^"]*)"[^>]*>([\s\S]*?)<\/a>/g),
    );
    expect(links).toHaveLength(14);
    for (const theme of ["light", "dark"]) {
      const suffix = `-${theme}.webp#gh-${theme}-mode-only`;
      const visible = links.filter(([, url]) => url?.endsWith(suffix));
      expect(visible).toHaveLength(7);
      const steps = [];
      for (const [, url = "", body = ""] of visible) {
        expect(exists(url)).toBe(true);
        const sources = Array.from(
          body.matchAll(/(?:src|srcset)="([^"]+)"/g),
          (m) => m[1] ?? "",
        );
        const image = sources.at(-1) ?? "";
        expect(
          sources.every((src) => src.endsWith(suffix) && exists(src)),
        ).toBe(true);
        const step = image.split("/").pop()?.split("-")[0];
        steps.push(step);
        if (step === "save") {
          expect(image).toContain(`/assets/${locale}/save-`);
        }
        if (step === "hero") {
          expect(body).toContain('media="(max-width: 640px)"');
          expect(sources).toEqual([
            image.replace("hero-", "hero-narrow-"),
            image,
          ]);
        }
        expect(url).toBe(image.replace("choose-", "drop-"));
      }
      expect(steps).toEqual([
        "hero",
        "open",
        "link",
        "choose",
        "preview",
        "draw",
        "save",
      ]);
    }
  });
});
