import { readFileSync } from "node:fs";
import { expect, it } from "vitest";
import { APP_VERSION, LOCALES } from "../../src/shared/constants.ts";
import { updatePage, validateRelease } from "./downloads.ts";

const pages = LOCALES.map((l) =>
  l === "en" ? "README.md" : `.github/README.${l}.md`,
);
const base =
  "https://github.com/Cirnouo/skindex-avatar-drawer/releases/download/";
const file = (tag: string, target: string) =>
  `skindex-avatar-drawer-${tag}-${target}.zip`;
function release(tag = "v0.1.2") {
  return {
    tag_name: tag,
    draft: false,
    prerelease: false,
    immutable: true,
    published_at: "2026-01-02T00:00:00Z",
    assets: ["SHA256SUMS.txt", file(tag, "firefox"), file(tag, "chromium")].map(
      (name) => ({
        name,
        state: "uploaded",
        size: 1024,
        browser_download_url: `${base}${tag}/${name}`,
      }),
    ),
  };
}

it("updates all five versioned URLs twice and leaves store links intact", () => {
  for (const path of pages) {
    let body = readFileSync(path, "utf8");
    let previous = `v${APP_VERSION}`;
    for (const tag of ["v60000.1.2", "v60000.1.3"]) {
      body = updatePage(body, previous, tag);
      for (const [target, count] of [
        ["chromium", 3],
        ["firefox", 2],
      ] as const) {
        expect(body.split(`${base}${tag}/${file(tag, target)}`)).toHaveLength(
          count + 1,
        );
      }
      expect(body.match(/>chromium\.zip<\/a>/g)).toHaveLength(2);
      expect(body.match(/>firefox\.zip<\/a>/g)).toHaveLength(1);
      expect(
        body.match(/href="https:\/\/microsoftedge\.microsoft\.com/g),
      ).toHaveLength(2);
      previous = tag;
    }
  }
});

it.each([
  { tag_name: "v0.1.3" },
  { immutable: false },
  { draft: true },
  { prerelease: true },
  { published_at: null },
  { assets: release().assets.slice(1) },
  { assets: release().assets.map((a) => ({ ...a, state: "new" })) },
  {
    assets: release().assets.map((a) => ({
      ...a,
      browser_download_url: "https://example.org/invalid.zip",
    })),
  },
  {
    assets: release().assets.map((a) => ({
      ...a,
      name: a.name.replace("chromium", "edge"),
    })),
  },
])("refuses mismatched baseline metadata %j", (change) => {
  expect(() => validateRelease("v0.1.2", { ...release(), ...change })).toThrow(
    /release|asset/i,
  );
});
it("rejects missing badges and malformed installation rows", () => {
  const page = readFileSync(".github/README.ko.md", "utf8");
  for (const bad of [
    page.replace(base, "https://example.org/"),
    page.replace('title="skindex-avatar-drawer-', 'title="wrong-'),
  ]) {
    expect(() => updatePage(bad, `v${APP_VERSION}`, "v7.8.9")).toThrow(
      /download/i,
    );
  }
});
