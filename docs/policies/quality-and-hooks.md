# Quality, hooks, and remote enforcement

Use only Node 24.21.0 and pnpm 12.4.2, pinned in `mise.toml` and `packageManager`. WXT 0.21.4, TypeScript 7.0.2, Vite 8.3.0, Vitest 5.0.1, Playwright 1.63.0, Happy DOM 20.14.5, Biome 2.5.13, commitlint 21.2.2, Husky 9.1.7, and lint-staged 17.5.1 are exact development dependency pins. Commit `pnpm-lock.yaml`; no npm or yarn lockfiles. Install with `pnpm install --frozen-lockfile` for reproducible checks.

Write behavior tests before implementation and observe the expected failure before making them pass. Keep algorithm tests pure, browser adapter tests at real boundaries, and popup tests focused on observable interactions. New repository validators need valid and invalid examples. Generated artifacts and documentation/config-only changes need proportionate parsing, build, or visual audits rather than artificial unit tests. Run `pnpm test:coverage` to inspect coverage, and add meaningful cases for untested failure paths. Browser E2E reproduces the page contract and proves explicit Draw and manual Save separation.

## Local hooks

`prepare` runs `husky`. POSIX-compatible executable hooks work with Git's shell on Windows:

- `commit-msg`: skip only when Git's resolved `MERGE_HEAD` file is nonempty and identifies a commit for an in-progress merge; otherwise run `pnpm exec commitlint --edit "$1"`. Resolve the file with `git rev-parse --git-path MERGE_HEAD` so linked worktrees and paths containing spaces work. Commitlint itself has no text-based merge exemption and its default ignores are disabled.
- `pre-commit`: `pnpm exec lint-staged`, applying only safe Biome staged fixes.
- `pre-push`: `pnpm verify:push`, running repository audit, non-writing Biome, TypeScript, Vitest, and production build/manifest assertions. It excludes Playwright.

lint-staged passes staged paths to Biome, temporarily hides unstaged portions of partially staged files, and restores them afterward; it maintains a backup stash by default. Review the staged diff after fixes. If a restoration conflict occurs, inspect its instructions and backup stash before resolving; never discard the user's unstaged work. Do not disable its stash or hiding behavior. Hooks can be bypassed with `--no-verify`, `HUSKY=0`, or local configuration and are not a security boundary.

## CI

The workflow triggers on every push, PRs targeting `main`, and manual dispatch. Permissions are read-only (`contents: read`). Concurrency cancels superseded runs. Full-history checkout uses `fetch-depth: 0`; pnpm dependencies install frozen and the pnpm store is cached.

The three stable job names are exactly `Commit messages`, `Quality`, and `Browser E2E`. Commit messages checks non-merge commits in PR base…head, PR title and source branch, and push before…head. For a new branch it uses the merge-base with `origin/main`; without a main reference or on the first push of main it checks all commits. Actual merge commits are excluded by Git parent topology, so a non-merge commit cannot bypass CI by using a Merge-style subject. Quality runs repository audit, Biome, typecheck, Vitest coverage, build, and production manifest assertions. Browser E2E depends on Quality, builds the isolated `build:e2e` artifact, runs Playwright using bundled Chromium, rebuilds and zips production, audits the production and extracted manifests, and compares the archive's complete bytes/inventory with unpacked output. It uploads only production unpacked and ZIP artifacts, with its browser report on failure.

Actions are pinned by full SHA: checkout `3d3c42e5aac5ba805825da76410c181273ba90b1` (v7.0.1); setup-node `820762786026740c76f36085b0efc47a31fe5020` (v7.0.0); pnpm/action-setup `0977fd99725f1db4007ccb2928dbb4e90d06cc86` (v6.0.10); upload-artifact `b7c566a772e6b6bfb58ed0dc250532a479d7789f` (v6.0.0).

GitHub Actions runs after GitHub receives a push. The local pre-push hook is the before-send check. A required-status-check Ruleset is the remote merge gate; CI alone cannot prevent receipt of commits.

## Future repository Ruleset (instructions only)

After running the workflow once, configure the `main` Ruleset to require a PR, an up-to-date branch, linear history, and all three named status checks strictly: `Commit messages`, `Quality`, `Browser E2E`. Disable force pushes and branch deletion. Enable only squash merging, with the PR title as the conventional commit subject. Do not apply these settings during local implementation; changing repository settings requires an explicit owner request.
