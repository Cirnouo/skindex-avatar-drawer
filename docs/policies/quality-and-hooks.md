# Toolchain and local hooks

[package.json](../../package.json) pins Node, pnpm and every direct development dependency. [mise.toml](../../mise.toml) reads `engines.node` directly with `read_json`. Keep that field at one exact version. The repository audit checks the active Node runtime against it. CI installs a pinned mise release and uses the same Node and `packageManager` pins as local checkouts. Keep Vitest and its coverage provider at the same version and align Node type definitions with the runtime major. Commit `pnpm-lock.yaml`, use frozen installs and keep npm and Yarn lockfiles out of the tree. Review [dependency exceptions](../../tooling/README.md) during upgrades.

Follow [checkout preparation](../../.github/CONTRIBUTING.md#prepare-a-checkout) in each worktree and [verification](verification.md) when selecting tests.

## Dependency safeguards

The [workspace policy](../../pnpm-workspace.yaml) enforces a 24-hour minimum age, rejects missing release times and keeps lockfile verification active. Dependencies cannot introduce arbitrary Git or tarball subdependencies. No dependency currently needs an installation script. Review any new script, its exact source and its effects before granting narrow approval. Keep both pnpm 12 lockfile documents, the package manager pin and the [parser override](../../tooling/README.md) intact.

Run `mise run release:audit` with development dependencies included. Both the scheduled and release audits fail on high or critical findings and registry errors. For an urgent fix blocked by age, check the advisory, upstream release and provenance. Prefer waiting for the package to mature. If an exception is essential, obtain maintainer approval for a separate reviewed change naming only the affected package and exact version. Record the reason, owner and expiry, adapt the policy guard and remove the exception as soon as the release passes the age check. Never disable validation for the whole project.

## Local hooks

`mise run setup` installs frozen dependencies, prepares WXT, runs `husky` and checks the repository. Each worktree needs its own setup. Git's shell runs the POSIX-compatible hooks on Windows. Make sure Git can find mise even when you commit from an editor.

- `commit-msg` runs `mise run hook:message "$1"` unless Git confirms an in-progress merge. Resolve `MERGE_HEAD` with `git rev-parse --git-path MERGE_HEAD` so linked worktrees and paths containing spaces work. The exemption requires a nonempty file identifying a commit. Commitlint has no text-based merge exemption and its default ignores remain disabled.
- `pre-commit` runs `mise run hook:staged` to apply safe Biome fixes to staged files.
- `pre-push` runs `mise run verify:push` for the repository audit, non-writing Biome checks, TypeScript, Vitest, production builds and manifest assertions for Chrome, Edge and Firefox. It excludes Playwright.

lint-staged passes staged paths to Biome, temporarily hides unstaged portions of partially staged files, and restores them afterward; it maintains a backup stash by default. Review the staged diff after fixes. If a restoration conflict occurs, inspect its instructions and backup stash before resolving; never discard the user's unstaged work. Do not disable its stash or hiding behavior. Leave hooks enabled. Local hooks depend on the contributor’s environment. A successful hook alone cannot establish remote acceptance.

## CI

See [the CI contract](repository-governance.md#ci) for job scope, identity, retention and security checks.

## Main branch protection

See [the active merge requirements](repository-governance.md#main-branch-protection) for required checks, squash merging and dependent branches.
