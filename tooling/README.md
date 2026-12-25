# Repository tooling

Governance maintainers own `governance.ts` (shared commit/type/scope and branch validator), `validate-git.ts` (CLI for message/range/CI validation), `audit.ts` (pure structural checks), `audit-cli.ts` (repository/build adapter), and their `*.test.ts` behavior tests. Configuration parsing tests verify the loaded project configuration.

`commit-hook.test.ts` exercises real commitlint and the POSIX commit-msg hook in temporary repositories and linked worktrees, proving that only an actual Git merge context bypasses message validation.

`generate-icons.ps1` deterministically exports the original four-tile SVG design to the four PNG sizes on Windows using System.Drawing; the checked-in PNG files are build inputs on every platform.

`pnpm-workspace.yaml` limits a security override to the `htmlparser2@10.1.0` dependency on `domutils` used by WXT through `linkedom`. The declared 3.x range lacks fixes for [GHSA-42h4-gpjh-8xhf](https://github.com/advisories/GHSA-42h4-gpjh-8xhf) and [GHSA-67qx-9g9r-35qr](https://github.com/advisories/GHSA-67qx-9g9r-35qr). Recheck the override on parser updates and remove it when the upstream range includes a patched release. Verify the frozen install, browser fixtures, production package and `pnpm audit` after any change to this chain.

Run `pnpm check:commits -- --message "feat(popup): add preview"`, `pnpm check:commits -- --branch feat/avatar-uploader`, `pnpm check:commits -- --range main..HEAD`, or `pnpm check:commits -- --ci`. Use `pnpm check:repo` to check locales, toolchain pins, version and changelog consistency and `pnpm check:manifest` after production build. The CI adapter consumes event JSON and Git history without evaluating message text as shell code.

`configuration.test.ts` also loads the isolated `wxt.e2e.config.ts` and proves its fixed public identity/target-host permission are rejected by the production audit, while the production configuration remains clean. `pnpm build:e2e` writes only `.output/e2e/chrome-mv3`. Run `pnpm package:build` before delivery to verify the production pair.

Production maintainers own `package.ts` and `package-cli.ts`. Run `pnpm package:build` after browser tests. WXT builds and zips in a new directory under this checkout, verifies the sole pair, then replaces the current production pair. `pnpm verify:package` inspects the retained pair without claiming a fresh build. Repository checks ignore old output unless `--manifest` is requested.

The verifier checks manifest policy, public assets, the root license and both referenced popup bundles. It rebuilds the exact sorted, level-9 ZIP in memory using WXT's locked deterministic encoder. Byte equality covers headers, names, multiplicity and payloads without extracting archive paths. Repacked archives are intentionally rejected. Revisit this contract and the negative fixtures in `package.test.ts` when upgrading WXT or changing the output layout.

## Local verification

`pnpm check` runs source audit, lint and typecheck, then selects unit and browser suites from Git changes. Pass `--base <ref>` to choose a comparison. The default is the merge base with `origin/main`. An unavailable baseline, empty diff, shared input or unknown path selects both complete suites. A change inside a known product domain selects its units, downstream popup tests and the extension browser contract. Conversion changes include editor requests and browser decoding. Preferences also cover locale resolution. Check the printed reasons before relying on the result.

`pnpm test:full` runs static checks, all units with coverage, the isolated Chromium suite and a fresh production package. Follow the [browser setup guide](../.github/CONTRIBUTING.md#when-to-install-chromium) before the first browser run. Use `pnpm test:list` to find names. For a focused run, specify one unit file with optional `-t` regular expression, or one browser spec with optional `-g` regular expression.

```sh
pnpm check --base HEAD~2
pnpm test:focus --unit src/popup/app.test.ts -t "preview"
pnpm test:focus --browser e2e/extension.spec.ts -g "Draw"
```

`feedback.ts` owns change selection, filter validation and cleanup. `feedback-cli.ts` records each invocation under ignored `.reports/` and delegates to the existing scripts. `feedback.test.ts` uses disposable repositories. Each run records HEAD, working changes, selection, command arguments, exit status and pending steps. A stopped step may remain running. Treat it and all unexecuted steps as outstanding. Keep native reports with that directory. Use the original arguments to repeat a step, or select the failed file and case shown by Vitest. To repeat browser failures and unfinished cases, copy the run’s `last-run.json` to `.reports/retry.json` and run `pnpm test:e2e --last-failed --last-failed-file .reports/retry.json`. Rebuild the test extension before a direct browser rerun. A focused pass covers only that selection.

`pnpm clean` removes only WXT's generated types, development build and isolated browser build in this checkout. It preserves production, coverage, reports, test results and dependencies. Stop the dev server first.

Release maintainers own `release.ts`, `release-cli.ts` and `release.test.ts` for [offline candidate verification](../docs/policies/releases.md). These checks inspect an existing pair without rebuilding, contacting GitHub or publishing anything.
