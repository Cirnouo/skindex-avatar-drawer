import { repository } from "../release-source.ts";

export function buildFixture(
  sha: string,
  chromium = "c".repeat(64),
  firefox = chromium,
) {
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
    name: `${browser}-extension-${sha}-13-2-${browser === "firefox" ? firefox : chromium}`,
    digest: `sha256:${"d".repeat(64)}`,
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
      if (route === `actions/workflows/${file}`)
        return { id: r === run ? 4 : 5, path: `.github/workflows/${file}` };
      if (route === `actions/workflows/${file}/runs`)
        return { workflow_runs: r === run ? runs : [code] };
    }
    if (route === "actions/runs/13/attempts/2/jobs") return { jobs: ciJobs };
    if (route === "actions/runs/17/attempts/1/jobs") return { jobs: qlJobs };
    if (route === "actions/runs/13/artifacts") return { artifacts };
    throw Error(path);
  };
  return { run, code, runs, ciJobs, qlJobs, artifacts, get };
}
