import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { parse } from "yaml";
import { repository } from "./release-source.ts";
import { adminCheck, checkReceipt, workflow } from "./release-workflow.ts";

const sha = "a".repeat(40);
describe("manual release", () => {
  it("gates the exact reviewed SHA on a verified immutable repository and open security alerts", async () => {
    const read = async (path: string) =>
      path === "immutable-releases"
        ? { enabled: true }
        : path === "git/ref/heads/main"
          ? { object: { sha, type: "commit" } }
          : [];
    expect(await adminCheck(read)).toBe(sha);
    for (const invalid of [{ enabled: false }, { enabled: "true" }, {}])
      await expect(
        adminCheck(async (p) =>
          p === "immutable-releases" ? invalid : read(p),
        ),
      ).rejects.toThrow();
    for (const bad of [
      { type: "tag", sha },
      { type: "commit" },
      { type: "commit", sha: "short" },
    ])
      await expect(adminCheck(async () => ({ object: bad }))).rejects.toThrow(
        /identify upstream main/,
      );
    expect(
      await adminCheck(async (p) =>
        p.startsWith("code-scanning")
          ? [null, "low", "medium"].map((security_severity_level) => ({
              rule: { security_severity_level },
            }))
          : read(p),
      ),
    ).toBe(sha);
    for (const security_severity_level of [
      "high",
      "critical",
      "unknown",
      undefined,
    ])
      await expect(
        adminCheck(async (p) =>
          p.startsWith("code-scanning")
            ? [{ rule: { security_severity_level } }]
            : read(p),
        ),
      ).rejects.toThrow();
    await expect(
      adminCheck(async () => {
        throw Error("denied");
      }),
    ).rejects.toThrow();
  });
  it("refuses local invocation of the write stage before reading any token", async () => {
    await expect(workflow("draft", { GITHUB_JOB: "draft" })).rejects.toThrow(
      /Actions stage/,
    );
    await expect(
      workflow("draft", { GITHUB_ACTIONS: "true", GITHUB_JOB: "verify" }),
    ).rejects.toThrow(/Actions stage/);
  });
  it("requires the exact checked evidence", () => {
    expect(() => checkReceipt('{"id":1}', { id: 1 })).not.toThrow();
    for (const old of [undefined, "", '{"id":2}', "{"])
      expect(() => checkReceipt(old, { id: 1 })).toThrow();
  });
  it("keeps the two jobs separate, downloads the same IDs twice and never rebuilds", () => {
    const wf = parse(readFileSync(".github/workflows/release.yml", "utf8"));
    expect(Object.keys(wf.on)).toEqual(["workflow_dispatch"]);
    expect(wf.permissions).toEqual({});
    expect(wf.concurrency["cancel-in-progress"]).toBe(false);
    expect(wf.concurrency.group).toContain("inputs.version");
    const inputs = wf.on.workflow_dispatch.inputs;
    expect(Object.keys(inputs).sort()).toEqual([
      "baseline",
      "reviewed_sha",
      "version",
    ]);
    expect(
      Object.values(inputs).every((v) => (v as { required: boolean }).required),
    ).toBe(true);
    expect(Object.keys(wf.jobs)).toEqual(["verify", "draft"]);
    const { verify, draft } = wf.jobs;
    expect(verify.if).toContain(repository);
    expect(verify.if).toContain("refs/heads/main");
    expect(verify.permissions).toEqual({ contents: "read", actions: "read" });
    expect(draft.permissions).toEqual({ contents: "write", actions: "read" });
    expect(draft.needs).toBe("verify");
    for (const job of [verify, draft]) {
      const steps = job.steps as {
        run?: string;
        uses?: string;
        with?: Record<string, string>;
      }[];
      for (const step of steps)
        if (step.uses) expect(step.uses).toMatch(/@[0-9a-f]{40}$/);
      expect(steps[0]?.with?.["persist-credentials"]).toBe(false);
      const download = steps.find((s) =>
        s.uses?.startsWith("actions/download-artifact@"),
      );
      expect(download?.with?.["digest-mismatch"]).toBe("error");
      expect(download?.with?.["artifact-ids"]).toContain(
        job === verify
          ? "steps.source.outputs.ids"
          : "needs.verify.outputs.ids",
      );
      expect(download?.with?.["run-id"]).toContain(
        job === verify
          ? "steps.source.outputs.run"
          : "needs.verify.outputs.run",
      );
      expect(steps.map((s) => s.run).filter(Boolean)).toEqual(
        job === verify
          ? [
              "mise run setup",
              "mise run release:audit",
              "mise run release:source",
              "mise run release:verify",
            ]
          : ["mise run release:draft"],
      );
    }
  });
});
