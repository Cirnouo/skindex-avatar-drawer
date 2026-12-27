import {
  mkdirSync,
  mkdtempSync,
  readFileSync,
  renameSync,
  rmSync,
  symlinkSync,
  writeFileSync,
} from "node:fs";
import { join } from "node:path";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { manifestFor } from "../wxt.config.ts";
import {
  buildPackage,
  canonicalZip,
  packagePaths,
  verifyPackage,
  writeOutputs,
} from "./package.ts";

const zipName = packagePaths("chrome").zip;
const extensionManifest = manifestFor("chrome");
let root: string;
const manifest = {
  ...extensionManifest,
  manifest_version: 3,
  background: { service_worker: "background.js" },
  action: { ...extensionManifest.action, default_popup: "popup.html" },
};

function sample() {
  const files = new Map<string, Buffer>();
  for (const name of [
    "LICENSE",
    "icons/icon.svg",
    "icons/inactive-16.png",
    "icons/inactive-32.png",
    ...Object.values(manifest.icons),
    "_locales/en/messages.json",
    "_locales/ja/messages.json",
    "_locales/ko/messages.json",
    "_locales/ru/messages.json",
    "_locales/zh_CN/messages.json",
    "_locales/zh_TW/messages.json",
  ])
    files.set(name, readFileSync(join("public", name)));
  files.set("manifest.json", Buffer.from(JSON.stringify(manifest)));
  files.set("background.js", Buffer.from("/* toolbar */"));
  files.set(
    "popup.html",
    Buffer.from(
      '<script src="/chunks/popup-a1.js"></script><link href="/assets/popup-b2.css">',
    ),
  );
  files.set("chunks/popup-a1.js", Buffer.from("export {}"));
  files.set("assets/popup-b2.css", Buffer.from("body{}"));
  return files;
}

async function stage(
  directory: string,
  files = sample(),
  archive = [...files],
  browser: "chrome" | "edge" | "firefox" = "chrome",
) {
  for (const [name, data] of files) {
    const path = join(directory, `${browser}-mv3`, name);
    mkdirSync(join(path, ".."), { recursive: true });
    writeFileSync(path, data);
  }
  writeFileSync(
    join(directory, zipName.replace("-chrome.zip", `-${browser}.zip`)),
    await canonicalZip(archive),
  );
}

beforeEach(() => {
  root = mkdtempSync(".output test ");
});
afterEach(() => rmSync(root, { recursive: true, force: true }));

describe("production identity", () => {
  it.each(["edge", "firefox"] as const)(
    "keeps the Chrome pair when promoting %s",
    async (browser) => {
      await stage(root);
      const original = await verifyPackage(root, "chrome");
      const source = manifestFor(browser);
      const files = sample();
      files.set(
        "manifest.json",
        Buffer.from(
          JSON.stringify({
            ...source,
            manifest_version: 3,
            background:
              browser === "firefox"
                ? { scripts: ["background.js"] }
                : manifest.background,
            action: { ...source.action, default_popup: "popup.html" },
          }),
        ),
      );
      expect(packagePaths(browser)).toEqual({
        directory: `${browser}-mv3`,
        zip: zipName.replace("-chrome.zip", `-${browser}.zip`),
      });
      await buildPackage(
        root,
        (dir) => stage(dir, files, [...files], browser),
        browser,
      );
      expect(await verifyPackage(root, "chrome")).toEqual(original);
      const result = await verifyPackage(root, browser);
      expect(result.zip).toBe(packagePaths(browser).zip);
      expect(result.sha256).toMatch(/^[0-9a-f]{64}$/);
      const invalid = sample();
      invalid.set("chunks/popup-a1.js", Buffer.from("wrong bytes"));
      await stage(root, files, [...invalid], browser);
      await expect(verifyPackage(root, browser)).rejects.toThrow(/ZIP/i);
    },
  );
  it("restores both previous files after replacement of the new ZIP fails", async () => {
    await stage(root);
    const original = await verifyPackage(root, "chrome");
    const next = sample();
    next.set("chunks/popup-a1.js", Buffer.from("replacement"));
    let calls = 0;
    await expect(
      buildPackage(
        root,
        (dir) => stage(dir, next),
        "chrome",
        (from, to) => {
          if (++calls === 4) throw new Error("locked ZIP");
          renameSync(from, to);
        },
      ),
    ).rejects.toThrow("locked ZIP");
    expect(await verifyPackage(root, "chrome")).toEqual(original);
  });
  it("emits both verified outputs and fails if Actions omitted its output file", async () => {
    await stage(root);
    const result = await verifyPackage(root, "chrome");
    const output = join(root, "outputs");
    expect(() => writeOutputs(result, { GITHUB_ACTIONS: "true" })).toThrow(
      /GITHUB_OUTPUT/,
    );
    writeOutputs(result, { GITHUB_ACTIONS: "true", GITHUB_OUTPUT: output });
    expect(readFileSync(output, "utf8")).toBe(
      `zip=.output/${zipName}\nsha256=${result.sha256}\n`,
    );
  });
  it("verifies the current WXT pair without rebuilding", async () => {
    await stage(root);
    await expect(verifyPackage(root, "chrome")).resolves.toMatchObject({
      zip: zipName,
      sha256: expect.stringMatching(/^[a-f0-9]{64}$/),
    });
  });
  it("rejects an archive for the wrong browser even if the directory and archive match", async () => {
    const files = sample();
    await stage(root, files, [...files], "firefox");
    await expect(verifyPackage(root, "firefox")).rejects.toThrow(/Firefox/);
  });
  it.each(["", "vv", "v99.", "old-"])(
    "rejects a ZIP with version prefix %j",
    async (prefix) => {
      await stage(root);
      const old = await verifyPackage(root, "chrome");
      await expect(
        buildPackage(
          root,
          async (dir) => {
            await stage(dir);
            renameSync(
              join(dir, zipName),
              join(dir, zipName.replace("-v", `-${prefix}`)),
            );
          },
          "chrome",
        ),
      ).rejects.toThrow(/current ZIP/);
      expect(await verifyPackage(root, "chrome")).toEqual(old);
    },
  );
  it.each([
    "LICENSE",
    "icons/icon-16.png",
    "icons/inactive-16.png",
    "icons/inactive-32.png",
    "background.js",
    "_locales/ja/messages.json",
    "_locales/ko/messages.json",
    "_locales/ru/messages.json",
    "_locales/zh_CN/messages.json",
    "_locales/zh_TW/messages.json",
    "chunks/popup-a1.js",
    "manifest.json",
  ])("requires %s even if missing in both copies", async (name) => {
    const files = sample();
    files.delete(name);
    await stage(root, files);
    await expect(verifyPackage(root, "chrome")).rejects.toThrow();
  });
  it.each([
    "LICENSE",
    "icons/icon-32.png",
    "icons/inactive-32.png",
    "_locales/en/messages.json",
    "extra.js",
    "README.md",
    "_locales/en/README.md",
  ])("rejects unexpected content in both copies of %s", async (name) => {
    const files = sample();
    files.set(name, Buffer.from("unexpected"));
    await stage(root, files);
    await expect(verifyPackage(root, "chrome")).rejects.toThrow();
  });
  it.each([
    { key: "test" },
    { host_permissions: ["<all_urls>"] },
    { version: "invalid" },
  ])("rejects production manifest drift %j", async (drift) => {
    const files = sample();
    files.set(
      "manifest.json",
      Buffer.from(JSON.stringify({ ...manifest, ...drift })),
    );
    await stage(root, files);
    await expect(verifyPackage(root, "chrome")).rejects.toThrow();
  });
  it.each([
    "popup.html",
    "Popup.html",
    "../outside",
    "/absolute",
    "a\\b",
    "c:drive",
    "a/./b",
    "file. ",
    "extra.js",
  ])("rejects duplicates or noncanonical ZIP paths %s", async (name) => {
    const files = sample();
    await stage(root, files, [...files, [name, Buffer.from("x")]]);
    await expect(verifyPackage(root, "chrome")).rejects.toThrow(/ZIP/);
  });
  it("rejects a different payload and omitted entry", async () => {
    const files = sample();
    for (const name of ["chunks/popup-a1.js", "assets/popup-b2.css"]) {
      const archive = sample();
      if (name.endsWith(".js")) archive.set(name, Buffer.from("bad"));
      else archive.delete(name);
      await stage(root, files, [...archive]);
      await expect(verifyPackage(root, "chrome")).rejects.toThrow(/ZIP/);
    }
  });
  it("refuses linked output", async () => {
    await stage(root);
    const path = join(root, "chrome-mv3", "icons");
    rmSync(path, { recursive: true });
    symlinkSync(join(process.cwd(), "public", "icons"), path, "junction");
    await expect(verifyPackage(root, "chrome")).rejects.toThrow(/link/i);
  });
  it("does not accept a previous pair after a no-op or ambiguous rebuild", async () => {
    await stage(root);
    await expect(
      buildPackage(root, async () => {}, "chrome"),
    ).rejects.toThrow();
    await expect(
      buildPackage(
        root,
        async (dir) => {
          await stage(dir);
          writeFileSync(join(dir, "old.zip"), "bad");
        },
        "chrome",
      ),
    ).rejects.toThrow();
    await verifyPackage(root, "chrome");
  });
  it("promotes just this build and leaves other outputs untouched", async () => {
    await stage(root);
    writeFileSync(join(root, "previous.zip"), "kept");
    const next = sample();
    next.set("chunks/popup-a1.js", Buffer.from("changed"));
    await buildPackage(root, (dir) => stage(dir, next), "chrome");
    expect(
      readFileSync(join(root, "chrome-mv3", "chunks/popup-a1.js"), "utf8"),
    ).toBe("changed");
    expect(readFileSync(join(root, "previous.zip"), "utf8")).toBe("kept");
    await verifyPackage(root, "chrome");
  });
});
