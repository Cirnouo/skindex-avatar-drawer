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
