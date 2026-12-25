# Quality, hooks, and remote enforcement

Use Node 26.15.1 and pnpm 12.30.1. Keep exact versions in `package.json` for `engines.node`, `packageManager` and all development dependencies. CI reads both tools from that file. mise reads `packageManager` and pins the matching Node version in `mise.toml`. Keep Vitest and its coverage provider at the same version and align the Node type definitions with the runtime major. Commit `pnpm-lock.yaml` and install with `pnpm install --frozen-lockfile` for reproducible checks. Do not add npm or yarn lockfiles.

Write behavior tests before implementation and observe the expected failure before making them pass. Keep algorithm tests pure, browser adapter tests at real boundaries, and popup tests focused on observable interactions. New repository validators need valid and invalid examples. Generated artifacts and documentation/config-only changes need proportionate parsing, build, or visual audits rather than artificial unit tests. Run `pnpm test:coverage` to inspect coverage, and add meaningful cases for untested failure paths. Browser E2E reproduces the page contract and proves explicit Draw and manual Save separation.

## Local hooks

`prepare` runs `husky`. POSIX-compatible executable hooks work with Git's shell on Windows:

- `commit-msg`: skip only when Git's resolved `MERGE_HEAD` file is nonempty and identifies a commit for an in-progress merge; otherwise run `pnpm exec commitlint --edit "$1"`. Resolve the file with `git rev-parse --git-path MERGE_HEAD` so linked worktrees and paths containing spaces work. Commitlint itself has no text-based merge exemption and its default ignores are disabled.
- `pre-commit`: `pnpm exec lint-staged`, applying only safe Biome staged fixes.
- `pre-push`: `pnpm verify:push`, running repository audit, non-writing Biome, TypeScript, Vitest, and production build/manifest assertions. It excludes Playwright.

lint-staged passes staged paths to Biome, temporarily hides unstaged portions of partially staged files, and restores them afterward; it maintains a backup stash by default. Review the staged diff after fixes. If a restoration conflict occurs, inspect its instructions and backup stash before resolving; never discard the user's unstaged work. Do not disable its stash or hiding behavior. Hooks can be bypassed with `--no-verify`, `HUSKY=0`, or local configuration and are not a security boundary.

## CI

The main workflow runs on every push, PRs targeting `main` and manual dispatch. Its three stable job names remain `Commit messages`, `Quality` and `Browser E2E`. Jobs read repository contents, disable checkout credential persistence, fetch full history, use frozen dependencies and have time limits. Superseded runs cancel. A new commit always receives full validation.

Commit messages validates PR title, branch and non-merge commits in the base-to-head range. Pushes use before-to-after, or the merge base with `origin/main` for a new branch. A first main push or missing remote main checks all history. Quality runs repository, format, lint, type, coverage and production checks. Browser E2E follows Quality, tests the isolated build and invokes `pnpm package:build` to verify a fresh production pair. Only the exact pair is uploaded, using the verified ZIP path. The artifact name includes the inner ZIP SHA-256.

Report names include the checked-out SHA, run ID and attempt. Retrieve evidence from the job that actually ran. A rerun of selected jobs can leave other results on an earlier attempt. Inspect each job for the same SHA, never substitute an older artifact for a failed or incomplete job, and do not infer success from a missing failure report. Unit JSON and coverage, or browser HTML and test results, are retained on failure for seven days when available.

Security checks run independently. CodeQL uses `github/codeql-action` at `2892aa5e19bbd11bc0cff5427e3b750a04d9e3c2` with no build for both maintained languages. Only analysis receives `security-events: write`. Verify service availability and review findings after initial PR and main scans. The scheduled or manual dependency audit includes development tools. Run `pnpm audit --audit-level high` for dependency review and before release. High or critical findings and registry failures fail that check. Resolve findings separately from routine code validation. Keep the development server private to the development machine.

Actions are pinned by full SHA: checkout `3d3c42e5aac5ba805825da76410c181273ba90b1` (v7.0.1); setup-node `820762786026740c76f36085b0efc47a31fe5020` (v7.0.0); pnpm/action-setup `0977fd99725f1db4007ccb2928dbb4e90d06cc86` (v6.0.10); upload-artifact `b7c566a772e6b6bfb58ed0dc250532a479d7789f` (v6.0.0).

GitHub Actions runs after GitHub receives a push. The local pre-push hook is the before-send check. A required-status-check Ruleset is the remote merge gate; CI alone cannot prevent receipt of commits.

## Future repository Ruleset (instructions only)

After successful real PR and main runs confirm the exact check contexts, the proposed configuration is to set the `main` Ruleset to require a PR, an up-to-date branch, linear history, and all three named status checks strictly: `Commit messages`, `Quality`, `Browser E2E`. Review additional checks separately after successful runs. Disable force pushes and branch deletion. Enable only squash merging, with the PR title as the conventional commit subject. Do not apply these settings during local implementation; changing repository settings requires an explicit owner request.
