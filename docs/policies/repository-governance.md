# Repository governance

## Review a change

Start from the actual product base. For dependent changes, review the delta from the immediate predecessor. Before opening or updating a PR, check its [branch, title and commit range](commits-and-branches.md). Describe the result, scope and [verification evidence](verification.md) using the [PR template](../../.github/PULL_REQUEST_TEMPLATE.md). Keep the diff free of private reports and unrelated work.

Before merging, confirm the latest head, its tested merge revision when applicable, the base and required results. Resolve failures and recheck after further changes. After merging, check the resulting main revision separately. A successful PR run covers its own tested revision. Publication has a separate [release gate](releases.md).

## CI

The [main workflow](../../.github/workflows/ci.yml) runs on every push, PRs targeting `main` and manual dispatch. Its three stable job names remain `Commit messages`, `Quality` and `Browser E2E`. Jobs read repository contents, disable checkout credential persistence, fetch full history, use frozen dependencies and have time limits. Superseded runs cancel. A new commit always receives full validation.

Commit messages validates PR title, branch and non-merge commits in the base-to-head range. Pushes use before-to-after, or the merge base with `origin/main` for a new branch. A first main push or missing remote main checks all history. Quality runs repository, format, lint, type and coverage checks, then audits the Chrome, Edge and Firefox builds.

Browser E2E follows Quality and runs the [isolated browser tests](../../e2e/README.md#evidence-by-browser). It verifies all three fresh production pairs before uploading any of them. Each artifact contains one browser's directory and the exact verified ZIP path for that target. Its name includes the browser, checked-out SHA, run ID, attempt and inner ZIP SHA-256. Production toolbar acceptance remains a separate check.

Report names include the checked-out SHA, run ID and attempt. Retrieve evidence from the job that actually ran. A rerun of selected jobs can leave other results on an earlier attempt. Inspect each job for the same SHA, never substitute an older artifact for a failed or incomplete job, and do not infer success from a missing failure report. Unit JSON and coverage, or browser HTML and test results, are retained on failure for seven days when available.

Security checks run independently. [CodeQL](../../.github/workflows/codeql.yml) analyzes JavaScript/TypeScript and GitHub Actions without a build on main, PRs to main and the weekly schedule. Only analysis receives `security-events: write`. Verify service availability and review findings after initial PR and main scans. The scheduled or manual [dependency audit](../../.github/workflows/dependencies.yml) includes development tools. Run `pnpm audit --audit-level high` for dependency review and before release. High or critical findings and registry failures fail that check. Resolve findings separately from routine code validation. Keep the development server private to the development machine.

Pin actions by full commit SHA. Review upstream revisions, workflow permissions and [configuration tests](../../tooling/configuration.test.ts) together on updates.

GitHub Actions starts when GitHub receives a push. The local pre-push hook runs before anything is sent.

## Dependency review

[Dependency Review](../../.github/workflows/dependency-review.yml) runs for every pull request targeting main. The action compares GitHub's dependency graph using read access. It runs without a checkout, does not execute the proposed code and does not post comments. New high or critical vulnerabilities fail review in runtime, development and unknown scopes. The development scope covers the project's build tools. The scheduled audit and release audit still check the full installed graph.

Before making the check required, confirm the dependency graph includes the application's direct and transitive dependencies from the second YAML document in the pnpm lockfile. Compare a known change with GitHub's results and confirm a PR without dependency changes completes too. An empty comparison on a known change calls for investigation. Check graph availability, permissions and service errors before rerunning a failed job.

After a successful run within seven days, the owner can require `Dependency Review` from GitHub Actions in the main ruleset. Preserve the five push checks below. This PR-only check does not change release evidence.

## Draft workflow

[Release draft](../../.github/workflows/release.yml) runs only on an explicit dispatch for reviewed upstream main. Runs are serialized by repository and version. The verification job has read access to actions and contents. The dependent draft job retains read access to actions and receives contents write access only for draft creation and asset uploads. It uses pinned actions, no project install, no persistent checkout credentials and no administrative secrets. Neither job publishes, replaces assets or creates tags. Follow the [release procedure](releases.md#prepare-a-github-draft) for the separate administrative checks and recovery steps.

## Main branch protection

The [main governance ruleset](https://github.com/Cirnouo/skindex-avatar-drawer/rules/30501598) requires a pull request, linear history and an up-to-date branch. It blocks force pushes and deletion of `main`. The repository and ruleset allow only **Squash and merge**. Use the conventional PR title as the subject, retaining the PR number. Each merged PR adds one commit to `main`.

These five GitHub Actions checks must pass on the current revision.

- `Commit messages`
- `Quality`
- `Browser E2E`
- `CodeQL (javascript-typescript)`
- `CodeQL (actions)`

Code scanning also requires CodeQL results and blocks security alerts of high or critical severity. The ruleset has no bypass actors. Changing repository settings requires an explicit owner request.

For stacked changes, save the original tip of the preceding branch. After its squash reaches `main` and passes CI, replay only the next topic's commits onto the updated base. Verify the resulting diff, signatures and checks again. Squashing creates a new commit, so the original signed commits remain on the task branch.
