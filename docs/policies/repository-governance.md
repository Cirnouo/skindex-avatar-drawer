# Repository governance

## Review a change

Start from the actual product base. For dependent changes, review the delta from the immediate predecessor. Before opening or updating a PR, check its [branch, title and commit range](commits-and-branches.md). Describe the result, scope and [verification evidence](verification.md) using the [PR template](../../.github/PULL_REQUEST_TEMPLATE.md). Keep the diff free of private reports and unrelated work.

Before merging, confirm the latest head, its tested merge revision when applicable, the base and required results. Resolve failures and recheck after further changes. After merging, check the resulting main revision separately. A successful PR run covers its own tested revision. Publication has a separate [release gate](releases.md).

## CI

The [main workflow](../../.github/workflows/ci.yml) runs on every push, PRs targeting `main` and manual dispatch. Its three stable job names remain `Commit messages`, `Quality` and `Browser E2E`. Jobs read repository contents, disable checkout credential persistence, fetch full history, use frozen dependencies and have time limits. Superseded runs cancel. A new commit always receives full validation.

Commit messages validates PR title, branch and non-merge commits in the base-to-head range. Pushes use before-to-after, or the merge base with `origin/main` for a new branch. A first main push or missing remote main checks all history. Quality runs repository, format, lint, type and coverage checks, then audits the Chrome, Edge and Firefox builds.

Browser E2E follows Quality and runs the [isolated browser tests](../../e2e/README.md#evidence-by-browser). It verifies all three fresh production pairs before uploading any of them. Each artifact contains one browser's directory and the exact verified ZIP path for that target. Its name includes the browser, checked-out SHA, run ID, attempt and inner ZIP SHA-256. Production toolbar acceptance remains a separate check.

Report names include the checked-out SHA, run ID and attempt. Retrieve evidence from the job that actually ran. A rerun of selected jobs can leave other results on an earlier attempt. Inspect each job for the same SHA, never substitute an older artifact for a failed or incomplete job, and do not infer success from a missing failure report. Unit JSON and coverage, or browser HTML and test results, are retained on failure for seven days when available.

For main pushes, Quality also retains the Vitest LCOV report for seven days. After CI succeeds, the separate [Codecov workflow](../../.github/workflows/coverage.yml) checks the source repository, workflow, event, branch and revision. Only its upload job can request a short-lived OIDC token. It verifies the matching artifact from that CI attempt and sends only the selected coverage report with its commit metadata. A missing report fails the upload. Rerun all CI jobs for that main commit if a partial rerun skipped Quality. The three CI jobs and release checks remain independent of Codecov availability.

Security checks run independently. [CodeQL](../../.github/workflows/codeql.yml) analyzes JavaScript/TypeScript and GitHub Actions without a build on main, PRs to main and the weekly schedule. Only analysis receives `security-events: write`. Verify service availability and review findings after initial PR and main scans. The scheduled or manual [dependency audit](../../.github/workflows/dependencies.yml) includes development tools. Run `pnpm audit --audit-level high` for dependency review and before release. High or critical findings and registry failures fail that check. Resolve findings separately from routine code validation. Keep the development server private to the development machine.

Pin actions by full commit SHA. Review upstream revisions, workflow permissions and [configuration tests](../../tooling/configuration.test.ts) together on updates.

GitHub Actions starts when GitHub receives a push. The local pre-push hook runs before anything is sent.

## Dependency review

[Dependency Review](../../.github/workflows/dependency-review.yml) runs for every pull request targeting main. The action compares GitHub's dependency graph using read access. It runs without a checkout, does not execute the proposed code and does not post comments. New high or critical vulnerabilities fail review in runtime, development and unknown scopes. The development scope covers the project's build tools. The scheduled audit and release audit still check the full installed graph.

`Dependency Review` is the sixth required check in the [main ruleset](#main-branch-protection). It runs only on pull requests. The five push checks still provide release evidence. When troubleshooting, confirm the dependency graph includes direct and transitive dependencies from the second YAML document in the pnpm lockfile. Investigate an empty comparison on a known change. Check graph availability, permissions and service errors before rerunning a failed job.

## Draft workflow

[Release draft](../../.github/workflows/release.yml) runs only on an explicit dispatch for reviewed upstream main. Runs are serialized by repository and version. The verification job has read access to actions and contents. The dependent draft job retains read access to actions and receives contents write access only for draft creation and asset uploads. It uses pinned actions, no project install, no persistent checkout credentials and no administrative secrets. Neither job publishes, replaces assets or creates tags. Follow the [release procedure](releases.md#prepare-a-github-draft) for the separate administrative checks and recovery steps.

## Starting an Edge upload after publication

[Start Edge upload](../../.github/workflows/edge-dispatch.yml) runs on publication, independently of [Release artwork](../../.github/workflows/artwork.yml). The tagged commit must contain the dispatcher. Publish the approved immutable draft as a maintainer. Releases created with the repository token generally do not trigger release workflows. The [manual Edge workflow](../../.github/workflows/edge-update.yml) remains the recovery entry point.

Before enabling automatic uploads, obtain permission to configure the two protected environments in the [release procedure](releases.md#microsoft-edge-updates). Confirm that only `main` may deploy, the submit reviewer is available and administrator bypass is disabled. After verification and explicit owner approval, set the repository Actions variable `EDGE_AUTO_UPLOAD` to exactly `true`. A missing variable leaves automatic uploads off. Obtain Edge upload authorization for each version **before** publishing it on GitHub. Check Partner Center for conflicting drafts and pending reviews. For GitHub-only publication, disable the switch first.

The dispatch job reads trusted code from `main`, receives only contents read and actions write, and has no store credentials. GitHub grants actions write across workflows. Keep the API destination fixed to this repository's `edge-update.yml` on `main`. The job checks the latest stable release by ID, resolves its tag, then forwards the version and Chromium digest. Follow the [returned run link](https://docs.github.com/en/rest/actions/workflows#create-a-workflow-dispatch-event) to check upload status. Only the protected submit job may request certification after a separate human decision.

To stop new automatic requests, remove the variable or set it to `false`. Inspect in-flight runs separately and cancel pending deployments if appropriate. Cancellation cannot undo an accepted Microsoft request. A previous run for this tag, stale release data, an ambiguous response or failed verification requires inspection of both workflows and the actual store draft. Never replay a write based solely on a timeout. Follow the [manual recovery procedure](releases.md#recover-an-uncertain-edge-request) for a verified acceptance record. The automatic dispatcher never supplies a recovery run ID. Rebuilding artwork never dispatches another upload.

## Release README automation

After [Release artwork](../../.github/workflows/artwork.yml) succeeds for a published stable release, [Publish release README](../../.github/workflows/readme-release-pr.yml) may create a documentation branch, a GitHub-signed commit and a PR as `github-actions[bot]`. This is the only exception to local SSH signing for maintained documentation. A maintainer approves the [PR workflow runs](https://docs.github.com/en/actions/concepts/security/github_token#when-github_token-triggers-workflow-runs), reviews the diff and merges under the [normal main rules](#main-branch-protection).

Under **Settings → Actions → General → Workflow permissions**, keep **Allow GitHub Actions to create and approve pull requests** enabled. GitHub groups both capabilities under one setting. The README job only opens PRs. Keep the repository default token permissions read-only. The preview uses read access throughout. Only the update job requests Contents and Pull requests write access alongside Actions read access. Both jobs run trusted code from `main` and use the built-in token. Neither references a deployment environment, so README runs create no deployment records.

This workflow runs by default and ignores the retired `README_AUTO_PR` variable. To pause it, disable **Publish release README** in Actions with owner authorization. Inspect in-flight jobs and open PRs separately. The [read-only comparison](../../tooling/readme/README.md#check-the-published-readme) remains independent. See [operation and recovery](../../tooling/readme/README.md#publish-a-signed-readme-pr).

## Main branch protection

The [main governance ruleset](https://github.com/Cirnouo/skindex-avatar-drawer/rules/30501598) requires a pull request, linear history and an up-to-date branch. It blocks force pushes and deletion of `main`. The repository and ruleset allow only **Squash and merge**. Use the conventional PR title as the subject, retaining the PR number. Each merged PR adds one commit to `main`.

These six GitHub Actions checks must pass on the current pull request revision.

- `Commit messages`
- `Quality`
- `Browser E2E`
- `CodeQL (javascript-typescript)`
- `CodeQL (actions)`
- `Dependency Review` (pull requests only)

Code scanning also requires CodeQL results and blocks security alerts of high or critical severity. The ruleset has no bypass actors. Changing repository settings requires an explicit owner request.

For stacked changes, save the original tip of the preceding branch. After its squash reaches `main` and passes CI, replay only the next topic's commits onto the updated base. Verify the resulting diff, signatures and checks again. Squashing creates a new commit, so the original signed commits remain on the task branch.
