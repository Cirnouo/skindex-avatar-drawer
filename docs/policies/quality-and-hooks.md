# Toolchain and local hooks

[package.json](../../package.json) pins Node, pnpm and every direct development dependency. Keep [mise.toml](../../mise.toml) aligned with `engines.node`. CI installs a pinned mise release and uses the same Node and `packageManager` pins as local checkouts. Keep Vitest and its coverage provider at the same version and align Node type definitions with the runtime major. Commit `pnpm-lock.yaml`, use frozen installs and keep npm and Yarn lockfiles out of the tree. Review [dependency exceptions](../../tooling/README.md) during upgrades.

Follow [checkout preparation](../../.github/CONTRIBUTING.md#prepare-a-checkout) in each worktree and [verification](verification.md) when selecting tests.

## Local hooks

`mise run setup` installs frozen dependencies, prepares WXT, runs `husky` and checks the repository. Each worktree needs its own setup. Git's shell runs the POSIX-compatible hooks on Windows.

- `commit-msg`: skip only when Git's resolved `MERGE_HEAD` file is nonempty and identifies a commit for an in-progress merge; otherwise run `pnpm exec commitlint --edit "$1"`. Resolve the file with `git rev-parse --git-path MERGE_HEAD` so linked worktrees and paths containing spaces work. Commitlint itself has no text-based merge exemption and its default ignores are disabled.
- `pre-commit`: `pnpm exec lint-staged`, applying only safe Biome staged fixes.
- `pre-push`: `mise run verify:push`, running repository audit, non-writing Biome, TypeScript, Vitest, and production build/manifest assertions. It excludes Playwright.

lint-staged passes staged paths to Biome, temporarily hides unstaged portions of partially staged files, and restores them afterward; it maintains a backup stash by default. Review the staged diff after fixes. If a restoration conflict occurs, inspect its instructions and backup stash before resolving; never discard the user's unstaged work. Do not disable its stash or hiding behavior. Leave hooks enabled. Local hooks depend on the contributor’s environment. A successful hook alone cannot establish remote acceptance.

## CI

See [the CI contract](repository-governance.md#ci) for job scope, identity, retention and security checks.

## Main branch protection

See [the active merge requirements](repository-governance.md#main-branch-protection) for required checks, squash merging and dependent branches.
