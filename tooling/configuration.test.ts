import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { parse } from "yaml";
import biome from "../biome.json";
import commitlint from "../commitlint.config.ts";
import pkg from "../package.json";
import playwright from "../playwright.config.ts";
import wxt, { extensionManifest } from "../wxt.config.ts";
import e2e, { e2eManifest } from "../wxt.e2e.config.ts";
import { auditLocales, auditManifest, auditVersions } from "./audit.ts";

describe("parsed build and quality configuration", () => {
  it("parses the three-job CI graph with frozen installs and full history", () => {
    const workflow = parse(readFileSync(".github/workflows/ci.yml", "utf8"));
    expect(
      Object.values(workflow.jobs).map((job) => (job as { name: string }).name),
    ).toEqual(["Commit messages", "Quality", "Browser E2E"]);
    expect(workflow.jobs.browser.needs).toBe("quality");
    expect(workflow.permissions).toEqual({ contents: "read" });
    expect(Object.keys(workflow.on)).toEqual([
      "push",
      "pull_request",
      "workflow_dispatch",
    ]);
    for (const job of Object.values(workflow.jobs) as {
      steps: { uses?: string; run?: string; with?: Record<string, unknown> }[];
    }[]) {
      expect(
        job.steps.find((step) => step.uses?.startsWith("actions/checkout@"))
          ?.with?.["fetch-depth"],
      ).toBe(0);
      expect(
        job.steps.some((step) => step.run === "pnpm install --frozen-lockfile"),
      ).toBe(true);
      for (const step of job.steps)
        if (step.uses) expect(step.uses).toMatch(/@[0-9a-f]{40}$/);
    }
  });
  it("defines a minimal localized MV3 popup build", () => {
    expect(wxt.srcDir).toBe("src");
    expect(
      auditManifest({
        ...extensionManifest,
        manifest_version: wxt.manifestVersion,
        action: { ...extensionManifest.action, default_popup: "popup.html" },
      }),
    ).toEqual([]);
  });
  it("isolates the public test identity and exact-host grant from production", () => {
    expect(e2e.outDir).toBe(".output/e2e");
    expect(e2eManifest.host_permissions).toEqual([
      "https://www.minecraftskins.com/*",
    ]);
    expect(
      auditManifest({
        ...e2eManifest,
        manifest_version: 3,
        action: { ...e2eManifest.action, default_popup: "popup.html" },
      }),
    ).toEqual([
      "Forbidden production manifest field: host_permissions",
      "Forbidden production manifest field: key",
    ]);
    expect(extensionManifest).not.toHaveProperty("host_permissions");
    expect(extensionManifest).not.toHaveProperty("key");
  });
  it("keeps package, manifest, and mise pins in agreement", () => {
    expect(
      auditVersions({
        packageVersion: pkg.version,
        manifestVersion: extensionManifest.version,
        node: pkg.engines.node,
        pnpm: pkg.packageManager,
        mise: readFileSync("mise.toml", "utf8"),
      }),
    ).toEqual([]);
  });
  it("loads metadata with exact key parity", () => {
    expect(
      auditLocales({
        en: JSON.parse(
          readFileSync("public/_locales/en/messages.json", "utf8"),
        ),
        zh_CN: JSON.parse(
          readFileSync("public/_locales/zh_CN/messages.json", "utf8"),
        ),
      }),
    ).toEqual([]);
  });
  it("loads local linter, commitlint, and browser test configuration", () => {
    expect(biome.linter.enabled).toBe(true);
    expect(commitlint.extends).toContain("@commitlint/config-conventional");
    expect(playwright.testDir).toBe("./e2e");
  });
});
