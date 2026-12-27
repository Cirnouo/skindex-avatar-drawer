import { createHash } from "node:crypto";
import {
  appendFileSync,
  lstatSync,
  mkdirSync,
  mkdtempSync,
  readdirSync,
  readFileSync,
  renameSync,
  rmSync,
} from "node:fs";
import { createRequire } from "node:module";
import { join } from "node:path";
import { APP_VERSION } from "../src/shared/constants.ts";
import { auditManifest, metadataLocales } from "./audit.ts";
import { type BrowserTarget, browserTarget } from "./targets.ts";

export function packagePaths(value: BrowserTarget) {
  const browser = browserTarget(value);
  return {
    directory: `${browser}-mv3`,
    zip: `skindex-avatar-drawer-v${APP_VERSION}-${browser}.zip`,
  };
}

// Compare the entire deterministic WXT encoding. Never extract untrusted paths.
// Resolve the pinned encoder from its direct consumer under pnpm's isolated layout.
export async function canonicalZip(entries: [string, Buffer][]) {
  const requireHere = createRequire(import.meta.url);
  const { createZip } = createRequire(requireHere.resolve("wxt"))(
    "@aklinker1/zero-zip",
  );
  const archive = createZip({ level: 9 });
  for (const [name, bytes] of entries.sort(([a], [b]) =>
    a < b ? -1 : a > b ? 1 : 0,
  ))
    archive.addFile(name, bytes);
  return (await archive.toBuffer()) as Buffer;
}

export function refuseLink(path: string) {
  const stat = lstatSync(path, { throwIfNoEntry: false });
  if (stat?.isSymbolicLink())
    throw new Error(`Refusing linked output: ${path}`);
  return stat;
}

function inventory(
  root: string,
  prefix = "",
  files = new Map<string, Buffer>(),
) {
  const path = join(root, prefix);
  if (!refuseLink(path)?.isDirectory())
    throw new Error(`Expected directory: ${path}`);
  for (const name of readdirSync(path)) {
    const relative = prefix + name;
    const file = join(root, relative);
    const stat = refuseLink(file);
    if (stat?.isDirectory()) inventory(root, `${relative}/`, files);
    else if (stat?.isFile() && stat.size > 0)
      files.set(relative, readFileSync(file));
    else throw new Error(`Invalid or empty file: ${file}`);
  }
  return files;
}

function checkFiles(files: Map<string, Buffer>, browser: BrowserTarget) {
  const required = (name: string) => {
    const file = files.get(name);
    if (!file) throw new Error(`Missing packaged file: ${name}`);
    return file;
  };
  const manifest = JSON.parse(required("manifest.json").toString());
  const errors = auditManifest(manifest, browser);
  if (errors.length) throw new Error(errors.join("\n"));
  const assets = [
    "LICENSE",
    "icons/icon.svg",
    "icons/inactive-16.png",
    "icons/inactive-32.png",
    ...[16, 32, 48, 128].map((size) => `icons/icon-${size}.png`),
    ...metadataLocales.map((locale) => `_locales/${locale}/messages.json`),
  ];
  for (const name of assets) {
    const source = name === "LICENSE" ? name : join("public", name);
    if (!required(name).equals(readFileSync(source)))
      throw new Error(`Package differs from ${source}`);
  }
  const html = required("popup.html").toString();
  const script = /\bsrc="\/(chunks\/popup-[\w-]+\.js)"/.exec(html)?.[1];
  const style = /\bhref="\/(assets\/popup-[\w-]+\.css)"/.exec(html)?.[1];
  if (!script || !style) throw new Error("Missing production popup resources");
  required(script);
  required(style);
  required("background.js");
  if (files.size !== assets.length + 5)
    throw new Error("Unexpected production files");
}

export async function verifyPackage(root: string, browser: BrowserTarget) {
  const { directory, zip: zipName } = packagePaths(browser);
  refuseLink(root);
  const files = inventory(join(root, directory));
  checkFiles(files, browser);
  const path = join(root, zipName);
  if (!refuseLink(path)?.isFile())
    throw new Error(`Missing production ZIP: ${zipName}`);
  const bytes = readFileSync(path);
  if (!bytes.equals(await canonicalZip([...files])))
    throw new Error("ZIP differs from canonical production inventory or bytes");
  return {
    zip: zipName,
    files: [...files.keys()].sort(),
    sha256: createHash("sha256").update(bytes).digest("hex"),
  };
}

export function writeOutputs(
  result: { zip: string; sha256: string },
  env: NodeJS.ProcessEnv,
) {
  if (!env.GITHUB_OUTPUT) {
    if (env.GITHUB_ACTIONS === "true")
      throw new Error("Missing GITHUB_OUTPUT for verified package");
    return;
  }
  appendFileSync(
    env.GITHUB_OUTPUT,
    `zip=.output/${result.zip}\nsha256=${result.sha256}\n`,
  );
}

export async function buildPackage(
  root: string,
  build: (dir: string) => Promise<unknown>,
  browser: BrowserTarget,
  move = renameSync,
) {
  const { directory, zip: zipName } = packagePaths(browser);
  refuseLink(root);
  mkdirSync(root, { recursive: true });
  const stage = mkdtempSync(join(root, "package-"));
  const pair = [directory, zipName];
  const previous: string[] = [];
  const installed: string[] = [];
  let recovered = true;
  try {
    await build(stage);
    if (readdirSync(stage).sort().join("\n") !== pair.join("\n"))
      throw new Error(
        "Expected one fresh production directory and current ZIP",
      );
    const result = await verifyPackage(stage, browser);
    for (const name of pair) refuseLink(join(root, name));
    const backup = join(stage, "previous");
    mkdirSync(backup);
    try {
      for (const name of pair) {
        const target = join(root, name);
        if (refuseLink(target)) {
          move(target, join(backup, name));
          previous.push(name);
        }
        move(join(stage, name), target);
        installed.push(name);
      }
    } catch (error) {
      recovered = false;
      for (const name of installed)
        renameSync(join(root, name), join(stage, name));
      for (const name of previous)
        renameSync(join(backup, name), join(root, name));
      recovered = true;
      throw error;
    }
    return result;
  } finally {
    if (recovered) rmSync(stage, { recursive: true, force: true });
  }
}
