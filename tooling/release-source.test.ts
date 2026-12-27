import { describe, expect, it } from "vitest";
import { buildFixture } from "./fixtures/release-source.ts";
import { assertDispatch, paged, sourceEvidence } from "./release-source.ts";

const sha = "a".repeat(40);
const context = {
  GITHUB_REPOSITORY: "Cirnouo/skindex-avatar-drawer",
  GITHUB_EVENT_NAME: "workflow_dispatch",
  GITHUB_SHA: sha,
  GITHUB_REF: "refs/heads/main",
  GITHUB_WORKFLOW_REF:
    "Cirnouo/skindex-avatar-drawer/.github/workflows/release.yml@refs/heads/main",
};
describe("release provenance", () => {
  it("binds separate workflow attempts and all three verified artifact IDs", async () => {
    expect(assertDispatch(context)).toBe(sha);
    const result = await sourceEvidence(buildFixture(sha).get, sha);
    expect(result.ci).toEqual({ id: 13, attempt: 2 });
    expect(result.codeql).toEqual({ id: 17, attempt: 1 });
    expect(result.packages.map((p) => p.id)).toEqual([1, 2, 3]);
  });
  it.each(Object.keys(context))(
    "rejects unexpected dispatch field %s",
    (field) =>
      expect(() =>
        assertDispatch({ ...context, [field]: "untrusted" }),
      ).toThrow(),
  );
  it("paginates past the first page and rejects invalid responses", async () => {
    const page = Array.from({ length: 100 }, (_, i) => ({ id: i }));
    expect(
      await paged(
        async (path) => (path.endsWith("page=1") ? page : [{ id: 100 }]),
        "releases",
      ),
    ).toHaveLength(101);
    await expect(paged(async () => ({}), "releases")).rejects.toThrow();
  });
  it.each([
    "fork",
    "pr",
    "branch",
    "wrong workflow",
    "commit",
    "failed",
    "duplicate",
    "partial",
    "stale",
    "codeql",
    "expired",
    "missing",
    "duplicate ZIP",
    "other repo",
    "wrong run",
    "no digest",
    "wrong attempt",
    "changed main",
  ])("refuses %s without fallback", async (reason) => {
    const { run, code, runs, ciJobs, qlJobs, artifacts, get } =
      buildFixture(sha);
    const a = artifacts[0];
    if (!a) throw Error();
    switch (reason) {
      case "fork":
        run.head_repository = { id: 9, full_name: "fork/repo" };
        break;
      case "pr":
        run.event = "pull_request";
        break;
      case "branch":
        run.head_branch = "feature";
        break;
      case "wrong workflow":
        run.workflow_id = 99;
        break;
      case "commit":
        code.head_sha = "b".repeat(40);
        break;
      case "failed":
        run.conclusion = "failure";
        break;
      case "duplicate":
        runs.push(run);
        break;
      case "partial":
        ciJobs.pop();
        break;
      case "stale":
        Object.assign(ciJobs[1] ?? {}, { run_attempt: 1 });
        break;
      case "codeql":
        Object.assign(qlJobs[0] ?? {}, { conclusion: "skipped" });
        break;
      case "expired":
        a.expired = true;
        break;
      case "missing":
        artifacts.pop();
        break;
      case "duplicate ZIP":
        artifacts.push({ ...a, id: 11 });
        break;
      case "other repo":
        a.workflow_run.head_repository_id = 23;
        break;
      case "wrong run":
        a.workflow_run.id = 23;
        break;
      case "no digest":
        a.digest = "";
        break;
      case "wrong attempt":
        a.name = a.name.replace("-13-2-", "-13-1-");
        break;
    }
    const read = async (path: string) =>
      reason === "changed main" && path === "git/ref/heads/main"
        ? { object: { type: "commit", sha: "b".repeat(40) } }
        : get(path);
    await expect(sourceEvidence(read, sha)).rejects.toThrow();
  });
});
