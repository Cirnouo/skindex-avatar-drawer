import { describe, expect, it } from "vitest";
import {
  assertDispatch,
  paged,
  repository,
  sourceEvidence,
} from "./release-source.ts";

const sha = "a".repeat(40);
const context = {
  GITHUB_REPOSITORY: "Cirnouo/skindex-avatar-drawer",
  GITHUB_EVENT_NAME: "workflow_dispatch",
  GITHUB_SHA: sha,
  GITHUB_REF: "refs/heads/main",
  GITHUB_WORKFLOW_REF:
    "Cirnouo/skindex-avatar-drawer/.github/workflows/release.yml@refs/heads/main",
};
function fixture() {
  const repo = { full_name: repository, id: 8 };
  const run = {
    head_repository: repo,
    repository: repo,
    id: 13,
    run_number: 9,
    run_attempt: 2,
    workflow_id: 4,
    path: ".github/workflows/ci.yml",
    event: "push",
    head_branch: "main",
    head_sha: sha,
    status: "completed",
    conclusion: "success",
  };
  const code = {
    ...run,
    id: 17,
    run_attempt: 1,
    workflow_id: 5,
    path: ".github/workflows/codeql.yml",
  };
  const jobs = (names: string[], r: typeof run) =>
    names.map((name) => ({
      name,
      run_id: r.id,
      head_sha: sha,
      run_attempt: r.run_attempt,
      status: "completed",
      conclusion: "success",
    }));
  const ciJobs = jobs(["Commit messages", "Browser E2E", "Quality"], run);
  const qlJobs = jobs(
    ["CodeQL (javascript-typescript)", "CodeQL (actions)"],
    code,
  );
  const artifacts = ["chrome", "edge", "firefox"].map((browser, i) => ({
    id: i + 1,
    name: browser + "-extension-" + sha + "-13-2-" + "c".repeat(64),
    digest: "sha256:" + "d".repeat(64),
    expired: false,
    workflow_run: {
      id: 13,
      head_sha: sha,
      head_branch: "main",
      repository_id: 8,
      head_repository_id: 8,
    },
  }));
  const runs = [run, { ...run, id: 12, run_number: 8 }];
  const get = async (path: string) => {
    const route = path.split("?")[0];
    if (route === "git/ref/heads/main")
      return { object: { type: "commit", sha } };
    for (const r of [run, code]) {
      const file = r === run ? "ci.yml" : "codeql.yml";
      if (route === "actions/workflows/" + file)
        return { id: r === run ? 4 : 5, path: ".github/workflows/" + file };
      if (route === "actions/workflows/" + file + "/runs")
        return { workflow_runs: r === run ? runs : [code] };
    }
    if (route === "actions/runs/13/attempts/2/jobs") return { jobs: ciJobs };
    if (route === "actions/runs/17/attempts/1/jobs") return { jobs: qlJobs };
    if (route === "actions/runs/13/artifacts") return { artifacts };
    throw Error(path);
  };
  return { run, code, runs, ciJobs, qlJobs, artifacts, get };
}
describe("release provenance", () => {
  it("binds separate workflow attempts and all three verified artifact IDs", async () => {
    expect(assertDispatch(context)).toBe(sha);
    const result = await sourceEvidence(fixture().get, sha);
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
    const { run, code, runs, ciJobs, qlJobs, artifacts, get } = fixture();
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
    await expect(
      sourceEvidence(get, reason === "changed main" ? "b".repeat(40) : sha),
    ).rejects.toThrow();
  });
});
