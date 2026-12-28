import { execFileSync } from "node:child_process";
import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { parse } from "yaml";
import biome from "../biome.json";
import commitlint from "../commitlint.config.ts";
import pkg from "../package.json";
import playwright from "../playwright.config.ts";
import wxt, { commonManifest, manifestFor } from "../wxt.config.ts";
import e2e, { e2eManifest } from "../wxt.e2e.config.ts";
import { auditLocales, auditManifest, auditVersions } from "./audit.ts";
import { expression } from "./fixtures/workflow.ts";
import { packagePaths } from "./package.ts";
import { browserTarget } from "./targets.ts";

const extensionManifest = manifestFor("chrome");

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
      expect(job.steps.some((step) => step.run === "mise run setup")).toBe(
        true,
      );
      for (const step of job.steps)
        if (step.uses) expect(step.uses).toMatch(/@[0-9a-f]{40}$/);
    }
  });
  it("defines a minimal localized MV3 popup build", () => {
    expect(wxt.srcDir).toBe("src");
    expect(
      auditManifest(
        {
          ...extensionManifest,
          background: { service_worker: "background.js" },
          manifest_version: wxt.manifestVersion,
          action: { ...extensionManifest.action, default_popup: "popup.html" },
        },
        "chrome",
      ),
    ).toEqual([]);
  });
  it.each(["chrome", "edge", "firefox"] as const)(
    "audits the %s manifest without test grants",
    (browser) => {
      const source = manifestFor(browser);
      const manifest = {
        ...source,
        background:
          browser === "firefox"
            ? { scripts: ["background.js"] }
            : { service_worker: "background.js" },
        manifest_version: wxt.manifestVersion,
        action: { ...source.action, default_popup: "popup.html" },
      };
      expect(wxt.zip?.zipSources).toBe(false);
      expect(auditManifest(manifest, browser)).toEqual([]);
      expect(
        auditManifest(
          { ...manifest, host_permissions: ["<all_urls>"] },
          browser,
        ),
      ).not.toEqual([]);
      expect(auditManifest({ ...manifest, key: "test" }, browser)).not.toEqual(
        [],
      );
      expect(
        auditManifest(manifest, browser === "firefox" ? "chrome" : "firefox"),
      ).not.toEqual([]);
    },
  );
  it("rejects missing and unknown browser targets", () => {
    expect(() => browserTarget(undefined)).toThrow(/browser/i);
    expect(() => manifestFor("unknown")).toThrow(/browser/i);
  });
  it("isolates the public test identity and exact-host grant from production", () => {
    expect(e2e.outDir).toBe(".output/e2e");
    expect(e2eManifest.host_permissions).toEqual([
      "https://www.minecraftskins.com/*",
    ]);
    expect(
      auditManifest(
        {
          ...e2eManifest,
          background: { service_worker: "background.js" },
          manifest_version: 3,
          action: { ...e2eManifest.action, default_popup: "popup.html" },
        },
        "chrome",
      ),
    ).toEqual([
      "Forbidden production manifest field: host_permissions",
      "Forbidden production manifest field: key",
    ]);
    expect(extensionManifest).not.toHaveProperty("host_permissions");
    expect(extensionManifest).not.toHaveProperty("key");
  });
  it("uses the Drawer package name for the production archive", () => {
    expect(pkg.name).toBe("skindex-avatar-drawer");
    expect(wxt.zip?.artifactTemplate).toBe(
      "{{name}}-v{{packageVersion}}-{{browser}}{{modeSuffix}}.zip",
    );
    for (const browser of ["chrome", "edge", "firefox"] as const)
      expect(packagePaths(browser).zip).toBe(
        `${pkg.name}-v${pkg.version}-${browser}.zip`,
      );
  });
  it("keeps package, manifest, and mise pins in agreement", () => {
    expect(
      auditVersions({
        packageVersion: pkg.version,
        manifestVersion: commonManifest.version,
        node: pkg.engines.node,
        runtimeNode: process.versions.node,
        pnpm: pkg.packageManager,
        pnpmOverride: (pkg as { devEngines?: { packageManager?: unknown } })
          .devEngines?.packageManager,
        mise: readFileSync("mise.toml", "utf8"),
      }),
    ).toEqual([]);
  });
  it("runs package binaries via pnpm exec in mise tasks without package scripts", () => {
    const entries: { name: string; run: (string | { task: string })[] }[] =
      JSON.parse(
        execFileSync("mise", ["tasks", "ls", "--no-global", "--json"], {
          encoding: "utf8",
        }),
      );
    const tasks = entries.map(({ name }) => name);
    expect(pkg).not.toHaveProperty("scripts");
    expect(tasks).toEqual(
      expect.arrayContaining([
        "setup",
        "browser:install",
        "tools:readme",
        "tools:store",
        "check",
        "check:repo",
        "check:manifest",
        "check:commits",
        "format",
        "format:check",
        "lint",
        "typecheck",
        "test",
        "test:watch",
        "test:list",
        "test:focus",
        "test:coverage",
        "test:e2e",
        "test:full",
        "verify:push",
        "build",
        "build:e2e",
        "verify:package",
        "release:check",
        "release:admin",
        "release:audit",
        "release:preview",
        "release:source",
        "release:verify",
        "release:draft",
        "clean",
        "hook:staged",
        "hook:message",
      ]),
    );
    const commands = (name: string) =>
      entries.find((task) => task.name === name)?.run;
    expect(commands("tools:readme:downloads")).toEqual([
      "node tooling/readme/downloads-cli.ts",
    ]);
    expect(commands("tools:store")).toEqual([
      { task: "tools:readme", args: ["--stage"] },
      "node tooling/readme/store.ts",
    ]);
    expect(commands("tools:store:report")).toEqual([
      "node tooling/readme/store-report-cli.ts",
    ]);
    expect(commands("setup")).toEqual([
      "pnpm install --frozen-lockfile",
      "pnpm exec wxt prepare",
      "pnpm exec husky",
      { task: "check:repo" },
    ]);
    const browsers = ["chrome", "edge", "firefox"];
    expect(tasks.some((name) => name.startsWith("package:build"))).toBe(false);
    for (const obsolete of ["zip", "verify:package:all", "build:all", "dev"])
      expect(tasks).not.toContain(obsolete);
    for (const command of ["build", "verify:package", "check:manifest"])
      expect(commands(command)).toEqual(
        browsers.map((browser) => ({ task: `${command}:${browser}` })),
      );
    for (const browser of browsers) {
      expect(commands(`dev:${browser}`)).toEqual([
        `pnpm exec wxt -b ${browser}`,
      ]);
      expect(commands(`build:${browser}`)).toEqual([
        { task: "check:repo" },
        `node tooling/package-cli.ts --build ${browser}`,
      ]);
      expect(commands(`verify:package:${browser}`)).toEqual([
        `node tooling/package-cli.ts ${browser}`,
      ]);
      expect(commands(`check:manifest:${browser}`)).toEqual([
        `node tooling/audit-cli.ts --manifest ${browser}`,
      ]);
    }
    expect(commands("lint")).toEqual(["node tooling/lint-cli.ts"]);
    expect(commands("verify:push")).toEqual([
      { task: "check:repo" },
      { task: "lint" },
      { task: "typecheck" },
      { task: "test" },
      { task: "build" },
    ]);
    expect(commands("hook:staged")).toEqual(["pnpm exec lint-staged"]);
    expect(commands("release:audit")).toEqual([
      "pnpm audit --audit-level high",
    ]);
    expect(commands("hook:message")).toEqual(["pnpm exec commitlint --edit"]);
    for (const entry of entries)
      for (const line of entry.run)
        if (typeof line === "string")
          expect(line).toMatch(
            /^(?:node tooling\/|pnpm (?:install|audit|exec) )/,
          );
    expect(readFileSync(".husky/pre-push", "utf8").trim()).toBe(
      "mise run verify:push",
    );
    const guide = readFileSync(".github/CONTRIBUTING.md", "utf8");
    for (const [, name] of guide.matchAll(/\bmise run ([\w:-]+)/g))
      expect(tasks).toContain(name);
  }, 30_000);
  it("loads metadata with exact key parity", () => {
    expect(
      auditLocales({
        ja: JSON.parse(
          readFileSync("public/_locales/ja/messages.json", "utf8"),
        ),
        ko: JSON.parse(
          readFileSync("public/_locales/ko/messages.json", "utf8"),
        ),
        ru: JSON.parse(
          readFileSync("public/_locales/ru/messages.json", "utf8"),
        ),
        en: JSON.parse(
          readFileSync("public/_locales/en/messages.json", "utf8"),
        ),
        zh_TW: JSON.parse(
          readFileSync("public/_locales/zh_TW/messages.json", "utf8"),
        ),
        zh_CN: JSON.parse(
          readFileSync("public/_locales/zh_CN/messages.json", "utf8"),
        ),
      }),
    ).toEqual([]);
  });
  it("loads local linter, commitlint, and browser test configuration", () => {
    expect(biome.linter.enabled).toBe(true);
    expect(biome.linter.rules.preset).toBe("recommended");
    expect(commitlint.extends).toContain("@commitlint/config-conventional");
    expect(playwright.testDir).toBe("./e2e");
    const firefox = playwright.projects?.find(
      (project) => project.name === "firefox",
    );
    expect(firefox?.use?.browserName).toBe("firefox");
    expect("e2e/skin-conversion.spec.ts").toMatch(firefox?.testMatch as RegExp);
    expect("e2e/preview.spec.ts").toMatch(firefox?.testMatch as RegExp);
    expect("e2e/editor-raster.spec.ts").toMatch(firefox?.testMatch as RegExp);
    expect("e2e/extension.spec.ts").not.toMatch(firefox?.testMatch as RegExp);
  });
});

describe("workflow enforcement", () => {
  const ci = parse(readFileSync(".github/workflows/ci.yml", "utf8"));
  type Step = {
    name?: string;
    id?: string;
    uses?: string;
    run?: string;
    if?: string;
    with?: Record<string, string>;
    "continue-on-error"?: boolean;
  };
  it("uses the package toolchain in all CI and dependency audit jobs", () => {
    const audit = parse(
      readFileSync(".github/workflows/dependencies.yml", "utf8"),
    );
    expect(pkg).not.toHaveProperty("volta.node");
    expect(pkg).not.toHaveProperty("devEngines.runtime");
    for (const job of [...Object.values(ci.jobs), audit.jobs.audit] as {
      steps: Step[];
    }[]) {
      const setup = job.steps.slice(0, 2);
      expect(setup.map((step) => step.uses?.split("@")[0])).toEqual([
        "actions/checkout",
        "jdx/mise-action",
      ]);
      expect(setup[1]?.with).toEqual({ version: "2026.12.17" });
    }
  });
  it("keeps the compiler and test tool dependencies aligned", () => {
    const deps = pkg.devDependencies;
    expect(deps["@vitest/coverage-v8"]).toBe(deps.vitest);
    expect(deps["@types/node"].split(".")[0]).toBe(
      pkg.engines.node.split(".")[0],
    );
    expect(biome.$schema).toBe(
      `https://biomejs.dev/schemas/${deps["@biomejs/biome"]}/schema.json`,
    );
  });
  it("keeps complete gates on pushes and main PRs", () => {
    expect(ci.on.pull_request.branches).toEqual(["main"]);
    expect(ci.on.push).toBeNull();
    expect(ci.concurrency["cancel-in-progress"]).toBe(true);
    expect(ci.concurrency.group).toContain("github.event.pull_request.number");
    for (const job of Object.values(ci.jobs) as {
      steps: Step[];
      "timeout-minutes": number;
    }[]) {
      expect(job["timeout-minutes"]).toBeGreaterThan(0);
      expect(job.steps[0]?.with?.["persist-credentials"]).toBe(false);
      expect(job).not.toHaveProperty("if");
      expect(job).not.toHaveProperty("permissions");
      for (const step of job.steps.filter((step) => step.run)) {
        expect(step.if).toBeUndefined();
        expect(step["continue-on-error"]).toBeUndefined();
      }
    }
    const commands = (name: string) =>
      ci.jobs[name].steps
        .filter((step: Step) => step.run)
        .map((step: Step) => step.run);
    const install = "mise run setup";
    expect(commands("commits")).toEqual([
      install,
      "mise run check:commits --ci",
    ]);
    expect(commands("quality")).toEqual([
      install,
      "mise run format:check",
      "mise run lint",
      "mise run typecheck",
      "mise run test:coverage --reporter=default --reporter=json --outputFile.json=unit-results.json",
      "mise run build",
    ]);
    const artwork = parse(readFileSync(".github/workflows/artwork.yml", "utf8"))
      .jobs.artwork;
    const fonts = (ci.jobs.browser.steps as Step[]).find(
      (step) => step.name === "Prepare artwork fonts",
    )?.run;
    expect(ci.jobs.browser["runs-on"]).toBe(artwork["runs-on"]);
    expect(fonts).toContain(
      "sudo apt-get install -y fonts-noto-core fonts-noto-cjk",
    );
    expect(fonts).toContain("for lang in en zh-cn zh-tw ja ko ru");
    expect(fonts).toContain('test -n "$(fc-list ":lang=$lang" family)"');
    expect(artwork.steps).toContainEqual(
      expect.objectContaining({ run: expect.stringContaining(fonts ?? "") }),
    );
    expect(commands("browser")).toEqual([
      install,
      fonts,
      "mise run browser:install --with-deps",
      "mise run build:e2e",
      "xvfb-run --auto-servernum mise run test:e2e",
      "mise run build:chrome",
      "mise run build:edge",
      "mise run build:firefox",
    ]);
  });
  it("uploads each verified pair with its own outputs and attempt-specific evidence", () => {
    const uploads = (job: string): Step[] =>
      ci.jobs[job].steps.filter((s: Step) =>
        s.uses?.startsWith("actions/upload-artifact@"),
      );
    const deliveries = uploads("browser").filter((s) => !s.if);
    expect(uploads("browser")).toHaveLength(4);
    expect(deliveries).toHaveLength(3);
    expect(uploads("quality")).toHaveLength(2);
    const log = uploads("quality").find((s) => s.if === "failure()");
    const coverage = uploads("quality").find((s) => s !== log);
    expect(coverage?.if).toBe(
      "github.event_name == 'push' && github.ref == 'refs/heads/main'",
    );
    expect(coverage?.with).toMatchObject({
      path: "coverage/lcov.info",
      "if-no-files-found": "error",
    });
    const steps: Step[] = ci.jobs.browser.steps;
    const firstUpload = steps.findIndex((s) =>
      s.uses?.startsWith("actions/upload-artifact@"),
    );
    for (const browser of ["chrome", "edge", "firefox"]) {
      const delivery = deliveries.find((s) =>
        s.with?.name?.startsWith(`${browser}-extension-`),
      );
      const task = `mise run build:${browser}`;
      const verified = steps.findIndex(
        (s) => s.id === browser && s.run === task,
      );
      expect(verified).toBeGreaterThan(0);
      expect(verified).toBeLessThan(firstUpload);
      expect(delivery?.with?.path?.trim().split("\n")).toEqual([
        `.output/${browser}-mv3/`,
        expression(`steps.${browser}.outputs.zip`),
      ]);
      expect(delivery?.with?.name).toContain(
        expression(`steps.${browser}.outputs.sha256`),
      );
      expect(delivery?.with?.["include-hidden-files"]).toBe(true);
      expect(delivery?.with?.["if-no-files-found"]).toBe("error");
    }
    for (const step of [...uploads("quality"), ...uploads("browser")]) {
      for (const key of ["sha", "run_id", "run_attempt"])
        expect(step.with?.name).toContain(expression(`github.${key}`));
      if (!deliveries.includes(step) && step !== coverage)
        expect(step.if).toBe("failure()");
    }
    expect(uploads("browser").find((s) => s.if)?.with?.path).toContain(
      "playwright-report/",
    );
    expect(log?.with?.path).toContain("coverage/");
    expect(log?.with?.path).toContain("unit-results.json");
  });
  it("sends only a successful upstream main push to Codecov with OIDC", () => {
    const workflow = parse(
      readFileSync(".github/workflows/coverage.yml", "utf8"),
    );
    expect(workflow.on).toEqual({
      workflow_run: {
        workflows: [ci.name],
        branches: ["main"],
        types: ["completed"],
      },
    });
    expect(workflow.permissions).toEqual({});
    const job = workflow.jobs.coverage;
    expect(job.permissions).toEqual({
      contents: "read",
      actions: "read",
      "id-token": "write",
    });
    const run = "github.event.workflow_run";
    expect(job.if).toBe(
      [
        "github.repository == 'Cirnouo/skindex-avatar-drawer'",
        `${run}.head_repository.full_name == github.repository`,
        `${run}.path == '.github/workflows/ci.yml'`,
        `${run}.event == 'push'`,
        `${run}.head_branch == 'main'`,
        `${run}.conclusion == 'success'`,
      ].join(" && "),
    );
    const sha = expression(`${run}.head_sha`);
    const [checkout, download, latest, upload] = job.steps;
    expect(job.steps).toHaveLength(4);
    expect(latest.id).toBe("latest");
    expect(latest.run).toContain(
      "runs?branch=main&event=push&status=success&per_page=1",
    );
    expect(latest.run).toContain("[.id, .run_attempt, .head_sha]");
    expect(latest.env).toEqual({
      GH_TOKEN: expression("github.token"),
      SOURCE: `${expression(`${run}.id`)}:${expression(`${run}.run_attempt`)}:${sha}`,
    });
    expect(upload.if).toBe("steps.latest.outputs.current == 'true'");
    expect(checkout.with).toMatchObject({
      ref: sha,
      "persist-credentials": false,
    });
    const artifact = ci.jobs.quality.steps.find(
      (s: Step) => s.with?.path === "coverage/lcov.info",
    );
    expect(download.uses).toMatch(/^actions\/download-artifact@[0-9a-f]{40}$/);
    expect(download.with).toMatchObject({
      name: artifact.with.name
        .replace("github.sha", `${run}.head_sha`)
        .replace("github.run_id", `${run}.id`)
        .replace("github.run_attempt", `${run}.run_attempt`),
      "run-id": expression(`${run}.id`),
      "github-token": expression("github.token"),
      "digest-mismatch": "error",
      path: "coverage",
    });
    expect(upload.uses).toMatch(/^codecov\/codecov-action@[0-9a-f]{40}$/);
    expect(upload.with).toMatchObject({
      use_oidc: true,
      override_branch: "main",
      override_commit: sha,
      files: "coverage/lcov.info",
      disable_search: true,
      fail_ci_if_error: true,
    });
    expect(JSON.stringify(workflow)).not.toContain("secrets.");
  });
  it("reviews every main PR, including development and unknown dependencies", () => {
    const review = parse(
      readFileSync(".github/workflows/dependency-review.yml", "utf8"),
    );
    // A skipped or advisory-only job would silently satisfy branch protection.
    expect(review).toEqual({
      name: "Dependency Review",
      on: { pull_request: { branches: ["main"] } },
      permissions: { contents: "read" },
      concurrency: {
        group: `dependency-review-${expression("github.event.pull_request.number")}`,
        "cancel-in-progress": true,
      },
      jobs: {
        review: {
          name: "Dependency Review",
          "runs-on": "ubuntu-latest",
          "timeout-minutes": 10,
          steps: [
            {
              uses: expect.stringMatching(
                /^actions\/dependency-review-action@[a-f0-9]{40}$/,
              ),
              with: {
                "fail-on-severity": "high",
                "fail-on-scopes": "runtime, development, unknown",
                "vulnerability-check": true,
                "license-check": false,
                "warn-only": false,
                "comment-summary-in-pr": "never",
              },
            },
          ],
        },
      },
    });
  });
  it("runs a fail-closed scheduled and manual dependency audit", () => {
    const audit = parse(
      readFileSync(".github/workflows/dependencies.yml", "utf8"),
    );
    expect(audit.permissions).toEqual({ contents: "read" });
    expect(audit.on.schedule[0].cron).toBeTruthy();
    expect(audit.on).toHaveProperty("workflow_dispatch");
    const job = audit.jobs.audit;
    expect(job["timeout-minutes"]).toBeGreaterThan(0);
    expect(job.steps[0].with["persist-credentials"]).toBe(false);
    expect(
      job.steps.filter((s: Step) => s.run).map((s: Step) => s.run),
    ).toEqual([
      "pnpm install --frozen-lockfile --ignore-scripts",
      "pnpm audit --audit-level high",
    ]);
    expect(job).not.toHaveProperty("continue-on-error");
    for (const step of job.steps) {
      if (step.uses) expect(step.uses).toMatch(/@[0-9a-f]{40}$/);
      expect(step).not.toHaveProperty("continue-on-error");
    }
  });
  it("isolates code scanning permissions and analyzes both maintained languages", () => {
    const workflow = parse(
      readFileSync(".github/workflows/codeql.yml", "utf8"),
    );
    expect(workflow.permissions).toEqual({ contents: "read" });
    expect(workflow.on.push.branches).toEqual(["main"]);
    expect(workflow.on.pull_request.branches).toEqual(["main"]);
    const job = workflow.jobs.analyze;
    expect(job.permissions).toEqual({
      contents: "read",
      "security-events": "write",
    });
    expect(job.strategy.matrix.language).toEqual([
      "javascript-typescript",
      "actions",
    ]);
    expect(job["timeout-minutes"]).toBeGreaterThan(0);
    expect(job.steps[0].with["persist-credentials"]).toBe(false);
    expect(job.steps.map((step: Step) => step.uses?.split("@")[0])).toEqual([
      "actions/checkout",
      "github/codeql-action/init",
      "github/codeql-action/analyze",
    ]);
    expect(job.steps[1].with).toEqual({
      languages: expression("matrix.language"),
      "build-mode": "none",
    });
    for (const step of job.steps) expect(step.uses).toMatch(/@[0-9a-f]{40}$/);
  });
});
