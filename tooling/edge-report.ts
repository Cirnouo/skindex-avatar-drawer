import { createHash, randomUUID } from "node:crypto";
import { mkdirSync, renameSync, unlinkSync, writeFileSync } from "node:fs";
import { join, resolve } from "node:path";
import { LOCALES } from "../src/shared/constants.ts";
import type { RunPair, ScreenshotPlan } from "./edge-artifacts.ts";
import { refuseLink } from "./package.ts";
import { storeSlots } from "./readme/assets.ts";
import { positive } from "./release-source.ts";

const names = [
  "plan.json",
  "review.html",
  "progress.json",
  "result.json",
] as const;
type Result =
  | "PREVIEW"
  | "VERIFIED"
  | "CHECK_REQUIRED"
  | "REVIEW_REQUIRED"
  | "AUTH_REQUIRED"
  | "ACCESS_DENIED";

// Keep all outputs local. Check each directory before descending, including
// when a write follows a long browser interaction. Never truncate an existing link.
function destination(root: string, version: string) {
  if (!/^(0|[1-9]\d*)\.(0|[1-9]\d*)\.(0|[1-9]\d*)$/.test(version))
    throw Error("Invalid gallery version");
  let dir = resolve(root);
  if (!refuseLink(dir)?.isDirectory()) throw Error("Missing project root");
  for (const part of [".reports", "edge-store", "v" + version]) {
    dir = join(dir, part);
    if (!refuseLink(dir)) mkdirSync(dir, { mode: 0o700 });
    if (!refuseLink(dir)?.isDirectory())
      throw Error("Invalid report directory");
  }
  for (const name of names) {
    const stat = refuseLink(join(dir, name));
    if (stat && (!stat.isFile() || stat.nlink !== 1))
      throw Error("Invalid gallery output");
  }
  return dir;
}

function digest(value: string) {
  if (!/^[a-f0-9]{64}$/.test(value)) throw Error("Invalid report digest");
  return value;
}

export function galleryReport(
  root: string,
  plan: ScreenshotPlan,
  ids: RunPair,
) {
  const { version } = plan;
  const dir = destination(root, version);
  const write = (
    name: Exclude<(typeof names)[number], "progress.json">,
    value: object | string,
  ) => {
    const target = join(destination(root, version), name);
    const temp = join(dir, "." + randomUUID());
    const body =
      typeof value === "string" ? value : JSON.stringify(value, null, 2) + "\n";
    writeFileSync(temp, body, { flag: "wx", mode: 0o600 });
    try {
      renameSync(temp, target);
    } catch (error) {
      unlinkSync(temp);
      throw error;
    }
  };
  // Only project-owned slot names, verified artifact bytes and public run
  // metadata may appear here. Never serialize the browser, page or entire plan.
  const slots = storeSlots.filter((slot) => slot.locale !== null);
  if (plan.files.length !== slots.length || !/^[a-f0-9]{40}$/.test(plan.tagSha))
    throw Error("Invalid gallery inventory");
  const source = {
    version,
    edgeRun: positive(ids.edge),
    artworkRun: positive(ids.artwork),
    environment: positive(plan.environment),
    tagSha: plan.tagSha,
    chromium: digest(plan.sha256),
    report: digest(plan.manifestDigest),
  };
  const cards: string[] = [];
  const files = slots.map((slot) => {
    const file = plan.files.find((item) => item.path === slot.path);
    if (
      !file ||
      file.locale !== slot.locale ||
      file.slot !== slot.slot ||
      !["changed", "unchanged", "unverified"].includes(file.status) ||
      createHash("sha256").update(file.bytes).digest("hex") !== file.sha256
    )
      throw Error("Unexpected gallery slot");
    cards.push(
      `<figure><img loading="lazy" width="1280" height="800" alt="${slot.locale} screenshot ${slot.slot}" src="data:image/png;base64,${file.bytes.toString("base64")}"><figcaption>${slot.path} · ${file.status}<br><code>${file.sha256}</code></figcaption></figure>`,
    );
    return { ...slot, status: file.status, sha256: file.sha256 };
  });
  let draft: string | undefined;
  const savePlan = () => write("plan.json", { ...source, draft, files });
  write("result.json", { ...source, verified: false, status: "IN_PROGRESS" });
  savePlan();
  write(
    "review.html",
    `<!doctype html>
<html lang="en"><head><meta charset="utf-8">
<meta http-equiv="Content-Security-Policy" content="default-src 'none'; img-src data:; style-src 'unsafe-inline'">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>Edge gallery · v${version}</title>
<style>body{font:1rem/1.5 system-ui;margin:2rem;color-scheme:light dark;overflow-wrap:anywhere}main{display:grid;grid-template-columns:repeat(auto-fit,minmax(min(28rem,100%),1fr));gap:2rem 1rem}figure{margin:0}img{width:100%;height:auto}code{font-size:.8rem}</style></head>
<body><h1>Proposed Edge screenshots · v${version}</h1>
<p>Edge run ${source.edgeRun} · Artwork run ${source.artworkRun}</p>
<p>Report SHA-256 <code>${source.report}</code></p>
<p>Each status compares the proposed PNG with the recorded source. Only the draft screenshots are in scope.</p>
<main>${cards.join("\n")}</main></body></html>`,
  );
  return {
    get progressFile() {
      return join(destination(root, version), "progress.json");
    },
    draft(value: string) {
      draft = digest(value);
      savePlan();
    },
    finish(status: Result, states: ReadonlyMap<string, string>) {
      const verified = status === "VERIFIED";
      const languages = LOCALES.map((locale) => {
        const state = states.get(locale);
        if (verified && state !== "VERIFIED")
          throw Error("Incomplete verification");
        return { locale, verified: state === "VERIFIED" };
      });
      write("result.json", { ...source, draft, status, verified, languages });
    },
  };
}
