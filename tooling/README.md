# Repository tooling

Governance maintainers own `governance.ts` (shared commit/type/scope and branch validator), `validate-git.ts` (CLI for message/range/CI validation), `audit.ts` (pure structural checks), `audit-cli.ts` (tracked repository/build adapter), and their `*.test.ts` behavior tests. Configuration parsing tests verify the loaded project configuration.

`commit-hook.test.ts` exercises real commitlint and the POSIX commit-msg hook in temporary repositories and linked worktrees, proving that only an actual Git merge context bypasses message validation.

`generate-icons.ps1` deterministically exports the original four-tile SVG design to the four PNG sizes on Windows using System.Drawing; the checked-in PNG files are build inputs on every platform.

`pnpm-workspace.yaml` records pnpm's exact-version release-age exceptions for the requested Vitest 5.0.1 packages. They avoid a broad supply-chain age override and remain limited to the pinned versions.

Run `pnpm check:commits -- --message "feat(popup): add preview"`, `pnpm check:commits -- --branch codex/build-avatar-uploader`, `pnpm check:commits -- --range main..HEAD`, or `pnpm check:commits -- --ci`. Use `pnpm check:repo` after staging structural changes and `pnpm check:manifest` after production build. The CI adapter consumes event JSON and Git history without evaluating message text as shell code.

`configuration.test.ts` also loads the isolated `wxt.e2e.config.ts` and proves its fixed public identity/target-host permission are rejected by the production audit, while the production configuration remains clean. `pnpm build:e2e` writes only `.output/e2e/chrome-mv3`. Rebuild with `pnpm build && pnpm zip` before delivery; CI checks the extracted ZIP manifest and complete file contents against `.output/chrome-mv3`.
