import { execFileSync } from "node:child_process";
import {
  mkdirSync,
  mkdtempSync,
  readFileSync,
  rmSync,
  writeFileSync,
} from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { expect, it } from "vitest";
import { LOCALES } from "../../src/shared/constants.ts";
import { stageDownloads } from "./downloads.ts";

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

function withCheckout(check: (root: string) => void) {
  const root = mkdtempSync(join(tmpdir(), "readme-links-"));
  try {
    mkdirSync(join(root, ".github"));
    for (const page of pages)
      writeFileSync(join(root, page), readFileSync(page));
    check(root);
  } finally {
    rmSync(root, { recursive: true, force: true });
  }
}

it("produces an applicable six-page patch, preserves store links and rolls forward again", () => {
  withCheckout((root) => {
    // Match the repository's Markdown line endings when Git applies the patch on Windows.
    execFileSync("git", ["init", "--quiet"], { cwd: root });
    writeFileSync(join(root, ".gitattributes"), readFileSync(".gitattributes"));
    for (const tag of ["v60000.1.2", "v60000.1.3"]) {
      const before = pages.map((p) => readFileSync(join(root, p), "utf8"));
      const output = join(root, tag);
      stageDownloads(root, output, tag, release(tag));
      const patch = join(output, "README.patch");
      expect(readFileSync(patch, "utf8").match(/^diff --git /gm)).toHaveLength(
        pages.length,
      );
      for (const [i, p] of pages.entries())
        expect(readFileSync(join(root, p), "utf8")).toBe(before[i]);
      execFileSync("git", ["apply", "--check", patch], { cwd: root });
      execFileSync("git", ["apply", patch], { cwd: root });
      for (const p of pages) {
        const body = readFileSync(join(root, p), "utf8");
        expect(body).toBe(readFileSync(join(output, p), "utf8"));
        for (const [target, count] of [
          ["chromium", 3],
          ["firefox", 2],
        ] as const) {
          const url = `${base}${tag}/${file(tag, target)}`;
          expect(body.split(url)).toHaveLength(count + 1);
        }
        expect(body.match(/>chromium\.zip<\/a>/g)).toHaveLength(2);
        expect(body.match(/>firefox\.zip<\/a>/g)).toHaveLength(1);
        expect(
          body.match(/href="https:\/\/microsoftedge\.microsoft\.com/g),
        ).toHaveLength(2);
        expect(body).not.toContain("v0.1.1-chrome.zip");
      }
    }
  });
}, 30_000);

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
])(
  "refuses mismatched release metadata before writing any output %j",
  (change) => {
    withCheckout((root) => {
      const out = join(root, "result");
      expect(() =>
        stageDownloads(root, out, "v0.1.2", { ...release(), ...change }),
      ).toThrow(/release|asset/i);
      expect(() => readFileSync(join(out, "README.patch"))).toThrow(/ENOENT/);
    });
  },
);
it("rejects missing badge links or malformed installation rows in any language", () => {
  withCheckout((root) => {
    const p = join(root, ".github/README.ko.md");
    writeFileSync(
      p,
      readFileSync(p, "utf8").replace(base, "https://example.org/"),
    );
    expect(() =>
      stageDownloads(root, join(root, "result"), "v0.1.2", release()),
    ).toThrow(/download/i);
  });
});
