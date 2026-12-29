# Repository tooling

Governance maintainers own `governance.ts` (shared commit/type/scope and branch validator), `validate-git.ts` (CLI for message/range/CI validation), `changelog.ts` ([PR changelog checks](../docs/policies/repository-governance.md#changelog-in-each-pr) and shared release entry validation), `audit.ts` (pure structural checks), `audit-cli.ts` (repository/build adapter), and their `*.test.ts` behavior tests. Configuration parsing tests verify the loaded project configuration.

`commit-hook.test.ts` runs the staged-file and commit-message hooks through mise in temporary Git repositories and linked worktrees. It checks that Biome fixes the staged version while preserving unstaged edits. Only a Git-confirmed merge may bypass commitlint.

`generate-icons.ps1` deterministically exports the pixel fox SVG, four original PNG sizes and two inactive toolbar sizes from [the shared pixel map](../src/toolbar/fox.json) on Windows using System.Drawing; the checked-in PNG files are build inputs on every platform.

`pnpm-workspace.yaml` limits a security override to the `htmlparser2@10.1.0` dependency on `domutils` used by WXT through `linkedom`. The declared 3.x range lacks fixes for [GHSA-42h4-gpjh-8xhf](https://github.com/advisories/GHSA-42h4-gpjh-8xhf) and [GHSA-67qx-9g9r-35qr](https://github.com/advisories/GHSA-67qx-9g9r-35qr). Recheck the override on parser updates and remove it when the upstream range includes a patched release. Verify the frozen install, browser fixtures, production package and `pnpm audit` after any change to this chain.

Run `mise run check:commits --message "feat(popup): add preview"`, `mise run check:commits --branch feat/avatar-drawer`, `mise run check:commits --range main..HEAD`, or `mise run check:commits --ci`. Use `mise run check:repo` to check locales, toolchain pins, version and changelog consistency and `mise run check:manifest` after production build. The CI adapter consumes event JSON and Git history without evaluating message text as shell code.

`configuration.test.ts` also loads the isolated `wxt.e2e.config.ts` and proves its fixed public identity/target-host permission are rejected by the production audit, while the production configuration remains clean. `mise run build:e2e` writes only `.output/e2e/chrome-mv3`. Run `mise run build` before delivery to verify all production pairs.

See the [build contract](../docs/specs/build-and-release.md) for the difference between a fresh build and inspection, the accepted inventory and the ZIP comparison. When changing `package.ts` or `package-cli.ts`, run the positive and negative cases in `package.test.ts` and build a fresh pair after browser verification. Repository checks ignore old output unless `--manifest` is requested.

## Dependency updates

Dependabot checks GitHub Actions on Tuesday and the root pnpm project on Wednesday, both at 10:00 in Asia/Shanghai. Routine updates have a three-day cooldown and limits of two open Actions PRs and four open npm PRs. Security updates require separate enablement in GitHub. Each ecosystem has its own security group, independent of the routine schedule and limits. Maintainers review every PR and approve merges individually.

Keep Vitest and its coverage provider on the same version, even for major upgrades. Review this pair separately from other tools. Group compatible Vite and WXT updates and group the commit tools. Review Playwright, TypeScript and other major upgrades separately. Track the Node runtime and its types together across major versions. Update Biome and its schema URL together. Maintain the Node, pnpm and mise toolchain pins manually. Check these constraints on security PRs too.

Review both documents in the pnpm lockfile, run the frozen install and verify all browser packages. For Actions, compare the pinned commit with upstream release notes and verify that every use of an upstream repository moves to the same full SHA. GitHub's [dependency graph](https://docs.github.com/en/code-security/reference/supply-chain-security/dependency-graph-supported-package-ecosystems) does not provide Dependabot alerts for SHA-pinned actions.

If an update needs a companion change or fails CI, leave it unmerged. Record the failure and obtain approval for a maintainer fix. Preserve the failing check and the installation policy. Recheck the final diff and all required checks before merging.

## Local verification

`mise run lint` applies the [Biome policy](../docs/policies/quality-and-hooks.md#biome-checks). It accepts no arguments. [The CLI](lint-cli.ts) runs `pnpm exec biome check . --max-diagnostics=none --reporter=json` once through mise. [The validator](lint.ts) prints the rule, location and message when available, followed by file and diagnostic counts. A failed process, empty scan, skipped or changed files, hidden diagnostics or an incomplete report fails the check.

Biome's JSON reporter is experimental. On upgrades, run `mise run test:focus --unit tooling/lint-cli.test.ts` to check the installed CLI against temporary repositories. Run `mise run test:focus --unit tooling/lint.test.ts` for malformed reports and process failures. If the report format changes, compare the new fields with the validator before accepting the upgrade.

Use `mise run build` to build independent Chrome, Edge and Firefox pairs. Recheck all three with `mise run verify:package`. The [build contract](../docs/specs/build-and-release.md) lists target-specific tasks. A failed target stops the batch. Keep each browser's ZIP, directory and digest together.

`mise run check` runs source audit, lint and typecheck, then selects unit and browser suites from Git changes. Pass `--base <ref>` to choose a comparison. The default is the merge base with `origin/main`. An unavailable baseline, empty diff, shared input or unknown path selects both complete suites. A change inside a known product domain selects its units, downstream popup tests and the extension browser contract. Conversion changes include editor requests and browser decoding. Preferences also cover locale resolution. Check the printed reasons before relying on the result.

`mise run test:full` runs static checks, all units with coverage, the isolated Chromium and Firefox suites and `mise run build`. Follow the [browser setup guide](../.github/CONTRIBUTING.md#when-to-install-chromium) before the first browser run. Use `mise run test:list` to find names. For a focused run, specify one unit file with optional `-t` regular expression, or one browser spec with optional `-g` regular expression.

```sh
mise run check --base HEAD~2
mise run test:focus --unit src/popup/app.test.ts -t "preview"
mise run test:focus --browser e2e/extension.spec.ts -g "Draw"
```

`feedback.ts` owns change selection, filter validation and cleanup. `feedback-cli.ts` records each invocation under ignored `.reports/` and runs the selected [mise tasks](../mise.toml) in order. `feedback.test.ts` uses disposable repositories. Each run records HEAD, working changes, selection, command arguments, exit status and pending steps. A stopped step may remain running. Treat it and all unexecuted steps as outstanding. Keep native reports with that directory. Pass the recorded step arguments to `mise run` to repeat a step, or select the failed file and case shown by Vitest. To repeat browser failures and unfinished cases, copy the run’s `last-run.json` to `.reports/retry.json` and run `mise run test:e2e --last-failed --last-failed-file .reports/retry.json`. Rebuild the test extension before a direct browser rerun. A focused pass covers only that selection.

`mise run clean` removes only WXT's generated types, development build and isolated browser build in this checkout. It preserves production, coverage, reports, test results and dependencies. Stop the dev server first.

Release maintainers own `release.ts`, `release-cli.ts` and `release.test.ts` for [offline candidate verification](../docs/policies/releases.md). These checks inspect an existing pair without rebuilding, contacting GitHub or publishing anything.

## Release automation

Use the [release policy](../docs/policies/releases.md) for operator steps. The tools below run outside the extension.

- `release-prepare.ts` and `release-prepare-cli.ts` handle the [release PR](../docs/policies/releases.md#prepare-a-release-pr). The read-only job stages versioned files for the renderer. The writer uses Node built-ins and the Actions token to verify the same run's images and open the signed PR. Exercise both modes with `mise run test -- tooling/release-prepare.test.ts tooling/artwork-ci.test.ts`.
- `release.ts` checks browser-safe versions, previous distribution and the reviewed changelog section. `release-preview.ts` exports a clean local rehearsal without credentials.
- `release-source.ts` binds each production package to a repository, workflow, push, attempt, job and artifact ID. `release-bundle.ts` requires identical Chrome and Edge bytes, then lists the shared Chromium ZIP and the Firefox ZIP in checksum order. `RELEASE_PACKAGE_ROOT` selects one isolated CI directory for `release:check`, which otherwise reads `.output/`.
- `release-workflow-cli.ts` routes maintainer commands and three Actions-only tasks. `release:source` selects evidence. `release:verify` verifies the downloaded pairs. `release:draft` rechecks that evidence and operates on unpublished drafts through `release-draft.ts`. The draft job uses Node built-ins without installing project packages.
- Test GitHub behavior with injected responses. Include mixed attempts, expired downloads, missing checks, failures during upload and conflicts on retry. Never supply a real write token in a local rehearsal.
