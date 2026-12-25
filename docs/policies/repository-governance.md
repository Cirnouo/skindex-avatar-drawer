# Repository governance

## Review a change

Start from the actual product base. For dependent changes, review the delta from the immediate predecessor. Before opening or updating a PR, check its [branch, title and commit range](commits-and-branches.md). Describe the result, scope and [verification evidence](verification.md) using the [PR template](../../.github/PULL_REQUEST_TEMPLATE.md). Keep the diff free of private reports and unrelated work.

Before merging, confirm the latest head, its tested merge revision when applicable, the base and required results. Resolve failures and recheck after further changes. After merging, check the resulting main revision separately. A successful PR run covers its own tested revision. Publication has a separate [release gate](releases.md).

## CI

The [main workflow](../../.github/workflows/ci.yml) runs on every push, PRs targeting `main` and manual dispatch. Its three stable job names remain `Commit messages`, `Quality` and `Browser E2E`. Jobs read repository contents, disable checkout credential persistence, fetch full history, use frozen dependencies and have time limits. Superseded runs cancel. A new commit always receives full validation.

Commit messages validates PR title, branch and non-merge commits in the base-to-head range. Pushes use before-to-after, or the merge base with `origin/main` for a new branch. A first main push or missing remote main checks all history. Quality runs repository, format, lint, type, coverage and production checks. Browser E2E follows Quality, tests the isolated build and invokes `pnpm package:build` to verify a fresh production pair. Only the exact pair is uploaded, using the verified ZIP path. The artifact name includes the inner ZIP SHA-256.

Report names include the checked-out SHA, run ID and attempt. Retrieve evidence from the job that actually ran. A rerun of selected jobs can leave other results on an earlier attempt. Inspect each job for the same SHA, never substitute an older artifact for a failed or incomplete job, and do not infer success from a missing failure report. Unit JSON and coverage, or browser HTML and test results, are retained on failure for seven days when available.

Security checks run independently. [CodeQL](../../.github/workflows/codeql.yml) analyzes JavaScript/TypeScript and GitHub Actions without a build on main, PRs to main and the weekly schedule. Only analysis receives `security-events: write`. Verify service availability and review findings after initial PR and main scans. The scheduled or manual [dependency audit](../../.github/workflows/dependencies.yml) includes development tools. Run `pnpm audit --audit-level high` for dependency review and before release. High or critical findings and registry failures fail that check. Resolve findings separately from routine code validation. Keep the development server private to the development machine.

Pin actions by full commit SHA. Review upstream revisions, workflow permissions and [configuration tests](../../tooling/configuration.test.ts) together on updates.

GitHub Actions runs after GitHub receives a push. The local pre-push hook is the before-send check. A Ruleset can enforce required checks at merge time. CI starts after GitHub receives commits.

## Future repository Ruleset (instructions only)

After successful real PR and main runs confirm the exact check contexts, the proposed configuration is to set the `main` Ruleset to require a PR, an up-to-date branch, linear history, and all three named status checks strictly: `Commit messages`, `Quality`, `Browser E2E`. Review additional checks separately after successful runs. Disable force pushes and branch deletion. Enable only squash merging, with the PR title as the conventional commit subject. Do not apply these settings during local implementation; changing repository settings requires an explicit owner request.
