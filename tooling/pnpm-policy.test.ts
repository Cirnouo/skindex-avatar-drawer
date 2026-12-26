import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { parse } from "yaml";
import { auditInstallPolicy } from "./audit.ts";

const workspace = parse(readFileSync("pnpm-workspace.yaml", "utf8"));

describe("dependency installation policy", () => {
  it("uses the approved project settings and narrow HTML parser override", () => {
    expect(auditInstallPolicy(workspace)).toEqual([]);
    expect(workspace.overrides).toEqual({
      "htmlparser2@10.1.0>domutils": "4.1.2",
    });
  });
  it.each([
    ["minimumReleaseAge", 1439],
    ["minimumReleaseAge", "1440"],
    ["minimumReleaseAgeStrict", false],
    ["minimumReleaseAgeIgnoreMissingTime", true],
    ["minimumReleaseAgeExclude", ["*"]],
    ["blockExoticSubdeps", false],
    ["strictDepBuilds", false],
    ["trustLockfile", true],
    ["dangerouslyAllowAllBuilds", true],
    ["allowBuilds", { "*": true }],
    ["permissions", { build: true }],
    ["audit", { ignore: ["GHSA-xxxx-xxxx-xxxx"] }],
    ["auditConfig", { ignoreGhsas: ["GHSA-xxxx-xxxx-xxxx"] }],
  ] as const)("rejects policy overrides to %s", (key, value) => {
    expect(
      auditInstallPolicy({ ...workspace, [key]: value }).join(" "),
    ).toContain(key);
  });
  it("fails closed when the policy is missing", () => {
    for (const invalid of [undefined, null, [], "true", {}])
      expect(auditInstallPolicy(invalid)).not.toEqual([]);
  });
  it("rejects a project-wide advisory suppression in the package manifest", () => {
    const pkg = JSON.parse(readFileSync("package.json", "utf8"));
    expect(pkg.pnpm?.auditConfig).toBeUndefined();
    expect(pkg.pnpm?.audit).toBeUndefined();
  });
});
