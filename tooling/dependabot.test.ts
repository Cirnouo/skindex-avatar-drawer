import { readdirSync, readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { parse } from "yaml";

const config = parse(readFileSync(".github/dependabot.yml", "utf8"));
const actions = config.updates.find(
  (item: Record<string, unknown>) =>
    item["package-ecosystem"] === "github-actions",
);

describe("Dependabot updates", () => {
  it("keeps a weekly, bounded Actions schedule with a conventional prefix", () => {
    expect(config.version).toBe(2);
    expect(actions).toMatchObject({
      directory: "/",
      schedule: {
        interval: "weekly",
        day: "tuesday",
        time: "10:00",
        timezone: "Asia/Shanghai",
      },
      "open-pull-requests-limit": 2,
      cooldown: { "default-days": 3 },
      groups: {
        "ci-actions": { patterns: ["*"], "update-types": ["minor", "patch"] },
        "actions-security": {
          "applies-to": "security-updates",
          patterns: ["*"],
        },
      },
    });
    expect(actions["commit-message"]).toEqual({
      prefix: "chore(dependencies)",
    });
  });

  it("keeps one full SHA per upstream across all workflow steps", () => {
    const pins = new Map<string, string>();
    for (const file of readdirSync(".github/workflows").filter((name) =>
      /\.ya?ml$/.test(name),
    )) {
      const workflow = parse(readFileSync(`.github/workflows/${file}`, "utf8"));
      for (const job of Object.values(workflow.jobs) as {
        uses?: string;
        steps?: { uses?: string }[];
      }[]) {
        for (const { uses } of [job, ...(job.steps ?? [])]) {
          if (!uses || uses.startsWith("./")) continue;
          const match = /^([^/]+\/[^/@]+)(?:\/[^@]+)?@([a-f0-9]{40})$/.exec(
            uses,
          );
          if (!match?.[1] || !match[2])
            throw new Error(`${file}: unpinned action ${uses}`);
          const source = match[1];
          const sha = match[2];
          expect(pins.get(source) ?? sha, source).toBe(sha);
          pins.set(source, sha);
        }
      }
    }
    expect(pins.has("github/codeql-action")).toBe(true);
  });
});

describe("pnpm updates", () => {
  it("uses the root pnpm project and separates scheduled and security updates", () => {
    expect(
      config.updates
        .map((item: Record<string, unknown>) => item["package-ecosystem"])
        .sort(),
    ).toEqual(["github-actions", "npm"]);
    const npm = config.updates.find(
      (item: Record<string, unknown>) => item["package-ecosystem"] === "npm",
    );
    expect(npm.schedule).toEqual({
      interval: "weekly",
      day: "wednesday",
      time: "10:00",
      timezone: "Asia/Shanghai",
    });
    expect(npm.directory).toBe("/");
    expect(npm["open-pull-requests-limit"]).toBe(4);
    expect(npm.cooldown).toEqual({ "default-days": 3 });
    expect(npm["commit-message"]).toEqual({ prefix: "chore(dependencies)" });
    for (const item of config.updates) {
      expect(item).not.toHaveProperty("target-branch");
      expect(item).not.toHaveProperty("allow");
    }
    expect(npm.groups["npm-security"]).toEqual({
      "applies-to": "security-updates",
      patterns: ["*"],
    });
    const compatible = { "update-types": ["minor", "patch"] };
    expect(npm.groups.vitest).toEqual({
      "update-types": ["major", "minor", "patch"],
      patterns: ["vitest", "@vitest/coverage-v8"],
    });
    expect(npm.groups["build-tools"]).toEqual({
      ...compatible,
      patterns: ["vite", "wxt"],
    });
    expect(npm.groups["commit-tools"]).toEqual({
      ...compatible,
      patterns: ["@commitlint/*", "husky", "lint-staged"],
    });
    expect(Object.keys(npm.groups).sort()).toEqual([
      "build-tools",
      "commit-tools",
      "npm-security",
      "vitest",
    ]);
    expect(npm.ignore).toEqual([
      {
        "dependency-name": "@types/node",
        "update-types": ["version-update:semver-major"],
      },
      {
        "dependency-name": "@biomejs/biome",
        "update-types": [
          "version-update:semver-major",
          "version-update:semver-minor",
          "version-update:semver-patch",
        ],
      },
    ]);
  });
});
