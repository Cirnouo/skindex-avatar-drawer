import { existsSync, readFileSync } from "node:fs";
import { dirname, resolve } from "node:path";
import { describe, expect, it } from "vitest";
import { APP_VERSION, LOCALES } from "../../src/shared/constants.ts";
import { browsers, installBadge } from "./install.ts";

describe.each(LOCALES)("README in %s", (locale) => {
  const file = locale === "en" ? "README.md" : `.github/README.${locale}.md`;
  const html = readFileSync(file, "utf8");
  const exists = (url: string) =>
    existsSync(resolve(dirname(file), url.split("#")[0] ?? ""));

  it("links every other supported overview once in the language switcher", () => {
    const switcher =
      html
        .split("\n")
        .find(
          (line) => line.includes("繁體中文") && line.includes("Русский"),
        ) ?? "";
    expect(switcher.match(/<a href=/g)).toHaveLength(LOCALES.length - 1);
    for (const other of LOCALES) {
      if (other === locale) continue;
      const url =
        other === "en"
          ? "../README.md"
          : `${locale === "en" ? ".github/" : ""}README.${other}.md`;
      expect(switcher).toContain(`href="${url}"`);
      expect(exists(url)).toBe(true);
    }
  });
  it("ends the localized license section with just the MIT link", () => {
    const heading = {
      en: "License",
      "zh-CN": "许可证",
      "zh-TW": "授權條款",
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
    const [header = ""] = html.split("</div>");
    for (const url of [
      "https://img.shields.io/github/v/release/Cirnouo/skindex-avatar-drawer?label=Release&amp;color=2EA44F",
      "https://img.shields.io/github/downloads/Cirnouo/skindex-avatar-drawer/total?label=Downloads&amp;color=168AF5",
    ]) {
      const link = `<a href="https://github.com/Cirnouo/skindex-avatar-drawer/releases"><img src="${url}" alt="`;
      const alt = header.split(link)[1]?.split('"')[0];
      expect(alt).toBeTruthy();
      expect(alt).not.toMatch(
        /\d|no public release|unreleased|尚未发布|未公開|공개 릴리스 없음|Пока нет/i,
      );
    }
    expect(badges).toEqual([
      "License-MIT-655783",
      "WebExtension-MV3-FF832B",
      `Node.js-${pkg.engines.node}-5FA04E?logo=nodedotjs&amp;logoColor=87E475`,
      `pnpm-${pkg.packageManager.split("@")[1]}-168AF5?logo=pnpm&amp;logoColor=73CDFF`,
    ]);
    expect(html).toContain(
      `<a href="${manifest}"><img src="https://img.shields.io/github/package-json/dependency-version/Cirnouo/skindex-avatar-drawer/dev/wxt?label=WXT&amp;color=04BE82&amp;logo=wxt&amp;logoColor=54F3B6" alt="WXT" /></a>`,
    );
  });

  it("links the official mise badge once alongside the build tools", () => {
    const badge =
      '<a href="https://mise.jdx.dev"><img src="https://mise-versions.jdx.dev/badge.svg" alt="mise" /></a>';
    const build = html.split('alt="WXT"')[1]?.split("</p>")[0];
    expect(build).toContain(badge);
    expect(html.split("https://mise-versions.jdx.dev/badge.svg")).toHaveLength(
      2,
    );
  });

  it("links the live CI badge to main pushes and identifies the coverage source", () => {
    const [header = ""] = html.split("</div>");
    expect(header).toContain(
      '<a href="https://github.com/Cirnouo/skindex-avatar-drawer/actions/workflows/ci.yml?query=branch%3Amain+event%3Apush"><img src="https://img.shields.io/github/actions/workflow/status/Cirnouo/skindex-avatar-drawer/ci.yml?branch=main&amp;event=push&amp;label=CI&amp;logo=github&amp;logoColor=959da5" alt="',
    );
    const repo = "Cirnouo/skindex-avatar-drawer";
    const badge = `<a href="https://codecov.io/gh/${repo}"><img src="https://img.shields.io/codecov/c/github/${repo}/main?logo=codecov&amp;logoColor=F01F7A" alt="`;
    const label = header.split(badge)[1]?.split('"')[0];
    expect(label).toBeTruthy();
    expect(label).not.toMatch(/[0-9%]/);
    expect(header).toContain(`${badge}${label}" title="Codecov · ${label}"`);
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
    const edgeUrl =
      "https://microsoftedge.microsoft.com/addons/detail/djdcmbceckehpalfiikjhmpmgmaoindb";
    const firefoxUrl =
      "https://addons.mozilla.org/en-US/firefox/addon/skindex-avatar-drawer/";
    const stores = {
      chrome: undefined,
      edge: { url: edgeUrl, name: "Microsoft Edge Add-ons" },
      firefox: { url: firefoxUrl, name: "Firefox Add-ons" },
    };
    expect(links.match(/microsoftedge\.microsoft\.com/g)).toHaveLength(1);
    expect(links.match(/addons\.mozilla\.org/g)).toHaveLength(1);
    const published = `v${APP_VERSION}`;
    expect(html).not.toContain("繁體中文介面預計於 v0.1.2 推出");
    const table = html.match(/<table>[\s\S]*?<\/table>/)?.[0] ?? "";
    const rows = table.split("<tbody>")[1]?.match(/<tr>[\s\S]*?<\/tr>/g) ?? [];
    expect(table.match(/<th\b/g)).toHaveLength(3);
    expect(rows).toHaveLength(3);
    expect(table).not.toMatch(
      /chrome:\/\/|edge:\/\/|about:debugging|manifest\.json/,
    );
    for (const [index, browser] of browsers.entries()) {
      const suffix = browser === "firefox" ? browser : "chromium";
      const asset = `skindex-avatar-drawer-${published}-${suffix}.zip`;
      const download = `https://github.com/Cirnouo/skindex-avatar-drawer/releases/download/${published}/${asset}`;
      const store = stores[browser];
      const target = store?.url ?? download;
      const cells = Array.from(
        (rows[index] ?? "").matchAll(/<td>(.*?)<\/td>/g),
        (m) => m[1] ?? "",
      );
      expect(cells).toHaveLength(3);
      expect(cells[0]).toContain(`name="install-${browser}"`);
      if (store)
        expect(cells[1]).toBe(`<a href="${store.url}">${store.name}</a>`);
      else expect(cells[1]).toMatch(/^[^<>]+$/);
      expect(cells[2]).toBe(
        `<a href="${download}" title="${asset}">${suffix}.zip</a>`,
      );
      const path = locale === "en" ? "" : "../";
      expect(links).toContain(
        `<a href="${target}"><img src="${path}docs/assets/${locale}/install-${browser}.svg"`,
      );
      expect(links).toContain(`/${locale}/install-${browser}.svg`);
      expect(html).toContain(`<a name="install-${browser}"></a>`);
      const badge = readFileSync(
        `docs/assets/${locale}/install-${browser}.svg`,
        "utf8",
      );
      expect(badge).toBe(installBadge(browser, locale).source);
      if (store) {
        expect(badge).not.toMatch(/<text [^>]+>[^<]*ZIP/);
        const title = badge.match(/<title>([^<]+)<\/title>/)?.[1];
        expect(title).toBeTruthy();
        const button = links.split(`/${locale}/install-${browser}.svg"`)[1];
        expect(button).toMatch(` alt="${title}"`);
      } else {
        expect(badge).toMatch(/<text [^>]+>[^<]*ZIP/);
      }
      expect(html).toContain(`mise run build:${browser}`);
      expect(html).toContain(`.output/${browser}-mv3/`);
    }
    expect(links).not.toContain('href="#install-');
    expect(html).toMatch(/^mise run build$/m);
    expect(html).toContain("mise run verify:package");
  });

  it("shows the five drawing steps in rows of three and two", () => {
    const rows = Array.from(
      html.matchAll(/<tr>(<th width=[^\n]+)<\/tr>/g),
      ([, cells]) =>
        Array.from((cells ?? "").matchAll(/width="(\d+)%"/g), (m) => m[1]),
    );
    expect(rows).toEqual([
      ["33", "33", "33"],
      ["50", "50"],
    ]);
  });

  it("filters the entire clickable picture by the GitHub page theme", () => {
    const links = Array.from(
      html.matchAll(/<a href="([^"]+\.webp[^"]*)"[^>]*>([\s\S]*?)<\/a>/g),
    );
    expect(links).toHaveLength(12);
    for (const theme of ["light", "dark"]) {
      const suffix = `-${theme}.webp#gh-${theme}-mode-only`;
      const visible = links.filter(([, url]) => url?.endsWith(suffix));
      expect(visible).toHaveLength(6);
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
        "choose",
        "preview",
        "draw",
        "save",
      ]);
    }
  });
});
