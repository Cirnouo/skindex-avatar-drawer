import {
  lstatSync,
  mkdirSync,
  mkdtempSync,
  readFileSync,
  renameSync,
  rmSync,
  writeFileSync,
} from "node:fs";
import { dirname, join } from "node:path";
import { LOCALES } from "../../src/shared/constants.ts";
import type { ResolvedLocale } from "../../src/shared/types.ts";

import { browsers } from "./install.ts";

export const themes = ["light", "dark"] as const;
export type Theme = (typeof themes)[number];
export const assetNames = [
  ...LOCALES.flatMap((locale) =>
    themes.flatMap((theme) =>
      ["hero", "hero-narrow", "choose", "drop", "preview", "draw", "save"].map(
        (step) => `${locale}/${step}-${theme}.webp`,
      ),
    ),
  ),
  ...themes.map((theme) => `open-${theme}.webp`),
  ...LOCALES.flatMap((locale) =>
    browsers.map((browser) => `${locale}/install-${browser}.svg`),
  ),
];

export const storeSteps = [
  "draw-light",
  "choose-dark",
  "preview-light",
  "save-dark",
] as const;
export const storeSlots = [
  ...LOCALES.flatMap((locale) =>
    storeSteps.map((step, i) => ({
      locale,
      slot: i + 1,
      path: `${locale}/${i + 1}-${step}.png`,
      width: 1280,
      height: 800,
    })),
  ),
  {
    locale: null,
    slot: null,
    path: "tile-440x280.png",
    width: 440,
    height: 280,
  },
];
const storeNames = storeSlots.map((s) => s.path);

export function outputRoot(args: string[]) {
  if (!args.length) return "docs/assets";
  if (args.length === 1 && args[0] === "--stage") return ".reports/readme";
  throw new Error("Usage: mise run tools:readme [--stage]");
}

export function pair<T extends { locale: ResolvedLocale; theme: Theme }>(
  locale: ResolvedLocale,
  light: T,
  dark: T,
) {
  if (
    light.locale !== locale ||
    dark.locale !== locale ||
    light.theme !== "light" ||
    dark.theme !== "dark"
  ) {
    throw new Error(`Mismatched screenshots for ${locale}`);
  }
  return [light, dark] as const;
}

// Refuse to follow a redirect even when it leads back into the checkout.
function inspect(root: string, relative: string) {
  let file = root;
  for (const part of relative.split("/")) {
    file = join(file, part);
    if (lstatSync(file, { throwIfNoEntry: false })?.isSymbolicLink()) {
      throw new Error(`Linked output path: ${file}`);
    }
  }
  return file;
}

export function publish(
  root: string,
  output: ReturnType<typeof outputRoot> | ".reports/store",
  images: ReadonlyMap<string, Buffer>,
  move = renameSync,
  write = writeFileSync,
) {
  const names = output === ".reports/store" ? storeNames : assetNames;
  if (images.size !== names.length) throw new Error("Unexpected asset count");
  const changes = names.flatMap((name) => {
    const data = images.get(name);
    if (!data?.length) throw new Error(`Missing or empty ${name}`);
    const file = inspect(root, `${output}/${name}`);
    const previous = lstatSync(file, { throwIfNoEntry: false })
      ? readFileSync(file)
      : undefined;
    return previous?.equals(data) ? [] : [{ file, data, exists: !!previous }];
  });
  // Keep earlier renders out of the staging archives. Only retire generated
  // files in .reports, never tracked artwork or other files in the checkout.
  const retired = LOCALES.flatMap((locale) => {
    if (output === ".reports/store")
      return [`${locale}/5-download-dark.png`, `${locale}/5-link-dark.png`];
    if (output === ".reports/readme")
      return themes.flatMap((theme) => [
        `${locale}/download-${theme}.webp`,
        `${locale}/link-${theme}.webp`,
      ]);
    return [];
  }).flatMap((name) => {
    const file = inspect(root, `${output}/${name}`);
    const stat = lstatSync(file, { throwIfNoEntry: false });
    if (!stat) return [];
    if (!stat.isFile()) throw new Error(`Unexpected artwork path: ${file}`);
    return [file];
  });
  if (!changes.length && !retired.length) return 0;
  const dir = join(root, output);
  mkdirSync(dir, { recursive: true });
  const stage = mkdtempSync(join(dir, ".render-"));
  const restore: Array<[string, string]> = [];
  let keepBackup = false;
  try {
    // Finish every disk write before moving live files. Recovery only needs renames.
    for (const [i, change] of changes.entries())
      write(join(stage, String(i)), change.data);
    for (const [i, file] of retired.entries()) {
      const backup = join(stage, `retired-${i}`);
      move(file, backup);
      restore.push([backup, file]);
    }
    for (const [i, { file, exists }] of changes.entries()) {
      mkdirSync(dirname(file), { recursive: true });
      const tmp = join(stage, String(i));
      if (exists) {
        const backup = `${tmp}.old`;
        move(file, backup);
        restore.push([backup, file]);
      }
      move(tmp, file);
      restore.push([file, tmp]);
    }
    return changes.length;
  } catch (error) {
    const errors: unknown[] = [error];
    for (const [from, to] of restore.reverse()) {
      try {
        renameSync(from, to);
      } catch (failure) {
        errors.push(failure);
      }
    }
    if (errors.length > 1) {
      keepBackup = true;
      throw new AggregateError(
        errors,
        `Artwork rollback incomplete. Inspect ${stage}`,
      );
    }
    throw error;
  } finally {
    if (!keepBackup) rmSync(stage, { recursive: true, force: true });
  }
}
