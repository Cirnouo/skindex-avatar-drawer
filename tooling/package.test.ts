import {
  mkdirSync,
  mkdtempSync,
  readFileSync,
  rmSync,
  symlinkSync,
  writeFileSync,
} from "node:fs";
import { join } from "node:path";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { extensionManifest } from "../wxt.config.ts";
import {
  buildPackage,
  canonicalZip,
  verifyPackage,
  writeOutputs,
  zipName,
} from "./package.ts";

let root: string;
const manifest = {
  ...extensionManifest,
  manifest_version: 3,
  action: { ...extensionManifest.action, default_popup: "popup.html" },
};

function sample() {
  const files = new Map<string, Buffer>();
  for (const name of [
    "LICENSE",
    "icons/icon.svg",
    ...Object.values(manifest.icons),
    "_locales/en/messages.json",
    "_locales/ja/messages.json",
    "_locales/ko/messages.json",
    "_locales/ru/messages.json",
    "_locales/zh_CN/messages.json",
  ])
    files.set(name, readFileSync(join("public", name)));
  files.set("manifest.json", Buffer.from(JSON.stringify(manifest)));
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
) {
  for (const [name, data] of files) {
    const path = join(directory, "chrome-mv3", name);
    mkdirSync(join(path, ".."), { recursive: true });
    writeFileSync(path, data);
  }
  writeFileSync(join(directory, zipName), await canonicalZip(archive));
}

beforeEach(() => {
  root = mkdtempSync(".output test ");
});
afterEach(() => rmSync(root, { recursive: true, force: true }));

describe("production identity", () => {
  it("emits both verified outputs and fails if Actions omitted its output file", async () => {
    await stage(root);
    const result = await verifyPackage(root);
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
    await expect(verifyPackage(root)).resolves.toMatchObject({
      zip: zipName,
      sha256: expect.stringMatching(/^[a-f0-9]{64}$/),
    });
  });
  it.each([
    "LICENSE",
    "icons/icon-16.png",
    "_locales/ja/messages.json",
    "_locales/ko/messages.json",
    "_locales/ru/messages.json",
    "_locales/zh_CN/messages.json",
    "chunks/popup-a1.js",
    "manifest.json",
  ])("requires %s even if missing in both copies", async (name) => {
    const files = sample();
    files.delete(name);
    await stage(root, files);
    await expect(verifyPackage(root)).rejects.toThrow();
  });
  it.each([
    "LICENSE",
    "icons/icon-32.png",
    "_locales/en/messages.json",
    "extra.js",
    "README.md",
    "_locales/en/README.md",
  ])("rejects unexpected content in both copies of %s", async (name) => {
    const files = sample();
    files.set(name, Buffer.from("unexpected"));
    await stage(root, files);
    await expect(verifyPackage(root)).rejects.toThrow();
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
    await expect(verifyPackage(root)).rejects.toThrow();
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
    await expect(verifyPackage(root)).rejects.toThrow(/ZIP/);
  });
  it("rejects a different payload and omitted entry", async () => {
    const files = sample();
    for (const name of ["chunks/popup-a1.js", "assets/popup-b2.css"]) {
      const archive = sample();
      if (name.endsWith(".js")) archive.set(name, Buffer.from("bad"));
      else archive.delete(name);
      await stage(root, files, [...archive]);
      await expect(verifyPackage(root)).rejects.toThrow(/ZIP/);
    }
  });
  it("refuses linked output", async () => {
    await stage(root);
    const path = join(root, "chrome-mv3", "icons");
    rmSync(path, { recursive: true });
    symlinkSync(join(process.cwd(), "public", "icons"), path, "junction");
    await expect(verifyPackage(root)).rejects.toThrow(/link/i);
  });
  it("does not accept a previous pair after a no-op or ambiguous rebuild", async () => {
    await stage(root);
    await expect(buildPackage(root, async () => {})).rejects.toThrow();
    await expect(
      buildPackage(root, async (dir) => {
        await stage(dir);
        writeFileSync(join(dir, "old.zip"), "bad");
      }),
    ).rejects.toThrow();
    await verifyPackage(root);
  });
  it("promotes just this build and leaves other outputs untouched", async () => {
    await stage(root);
    writeFileSync(join(root, "previous.zip"), "kept");
    const next = sample();
    next.set("chunks/popup-a1.js", Buffer.from("changed"));
    await buildPackage(root, (dir) => stage(dir, next));
    expect(
      readFileSync(join(root, "chrome-mv3", "chunks/popup-a1.js"), "utf8"),
    ).toBe("changed");
    expect(readFileSync(join(root, "previous.zip"), "utf8")).toBe("kept");
    await verifyPackage(root);
  });
});
