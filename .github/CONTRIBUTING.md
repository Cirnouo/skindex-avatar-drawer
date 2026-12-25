# Contributing

Use the [installation and usage guide](../README.md) for the extension itself. Read the [contributor index](../AGENTS.md) and the affected domain’s README, glossary and rules before changing behavior. Follow the [code of conduct](CODE_OF_CONDUCT.md).

## Prepare a checkout

Use **mise for the development environment** and **pnpm for project commands**. List the two provisioning tasks with `mise tasks`. List the [project scripts](../package.json) with `pnpm run`. Hooks and CI also call pnpm directly.

Enable Git symbolic links before checkout. On Windows, enable Developer Mode or obtain permission to create links, then clone with `git clone -c core.symlinks=true <repository-url>`. Review [mise.toml](../mise.toml) and the project scripts before trusting the checkout. Run the following commands from its root.

```sh
mise trust
mise install
mise run setup
```

- `mise install` installs Node from `mise.toml` and pnpm from the `packageManager` field in `package.json`. Stop here if you only need the tools. Check the pnpm source with `mise ls --current pnpm --json`.
- `mise run setup` initializes each worktree. It installs frozen dependencies, generates WXT types, installs Husky hooks and runs `pnpm check:repo` to check the checkout. Without mise, use the exact Node and pnpm versions from `package.json`, then run `pnpm install --frozen-lockfile` and `pnpm check:repo`.
- Use the [mise shell integration](https://mise.jdx.dev/getting-started.html) or shims to pick up the tools in your terminal. In an unconfigured shell, prefix a command with `mise exec --`, for example `mise exec -- pnpm test`.

## When to install Chromium

Skip the browser download for setup, unit tests, listing cases, building, packaging and `pnpm verify:push`. Before running browser tests for the first time, run `mise run browser:install`. Repeat after upgrading Playwright. Without mise, run `pnpm exec playwright install chromium`. On a bare Linux runner, use `pnpm exec playwright install --with-deps chromium` with suitable system permissions.

[Playwright’s Chromium](https://playwright.dev/docs/chrome-extensions) loads the test extension in a temporary browser profile and exercises native image decoding, canvas and extension APIs. The [browser fixtures](../e2e/README.md) use synthetic inputs and intercept site requests locally. `pnpm check` currently selects browser cases for every supported change, including its fallback to both suites. Browser focus, E2E and full verification also require Chromium.

## Project commands

| Command                                                                | Scope                                                                                    |
| ---------------------------------------------------------------------- | ---------------------------------------------------------------------------------------- |
| `pnpm dev`                                                             | Start WXT locally. Keep the development server off public or shared networks.            |
| `pnpm build`                                                           | Build and audit the production extension.                                                |
| `pnpm check --base HEAD~2`                                             | Run static and affected checks. Omit the option for automatic selection.                 |
| `pnpm test`                                                            | Run the Vitest unit suite.                                                               |
| `pnpm test:list`                                                       | Discover unit cases and browser specs.                                                   |
| `pnpm test:focus --unit src/popup/app.test.ts -t "accessible preview"` | Run matching unit cases.                                                                 |
| `pnpm test:focus --browser e2e/extension.spec.ts -g "explicit Draw"`   | Build the isolated test extension and run matching browser cases.                        |
| `pnpm test:full`                                                       | Run static checks, coverage, isolated E2E and fresh production packaging.                |
| `pnpm package:build`                                                   | Create a verified production directory and ZIP.                                          |
| `pnpm verify:package`                                                  | Inspect an existing pair without rebuilding.                                             |
| `pnpm release:check COMMIT ZIP_SHA256 PREVIOUS_VERSION`                | Check a [release candidate](../docs/policies/releases.md) offline. This never publishes. |
| `pnpm clean`                                                           | Remove generated intermediates while keeping packages and reports.                       |

The [tooling guide](../tooling/README.md) explains selection, evidence and reruns. Keep accounts, website actions and private data out of testing. Never distribute the E2E or dev build.

## Troubleshoot

- If versions disagree, compare `mise current`, `mise exec -- node --version` and `mise exec -- pnpm --version` from the worktree root. Recheck trust, install the pinned versions and repeat setup.
- If the link audit fails, inspect `git ls-files -s CLAUDE.md` and `git show :CLAUDE.md`. Expect mode `120000` and target `AGENTS.md`. On Windows check `git config --local core.symlinks` and `Get-Item CLAUDE.md` in PowerShell. Preserve any edits before making a fresh link-capable checkout.
- If a new directory fails the audit, add its ownership README and stage the files together. The audit reads the Git index.
- If browser startup fails, check the bundled Chromium installation. Inspect the current run's HTML report and trace. Keep the previous failure evidence when rerunning.
- If package comparison fails, check the current version and output inventory. Rebuild from reviewed sources and use the matching unpacked directory. Keep older releases separate.

## Propose a change

Choose a [focused branch and conventional subject](../docs/policies/commits-and-branches.md). Write a failing behavior test, implement the change and rerun the relevant checks. Update the [owning documentation](../docs/policies/documentation.md). Follow [quality and hooks](../docs/policies/quality-and-hooks.md) and review the staged diff after automatic fixes.

Use the [PR template](PULL_REQUEST_TEMPLATE.md) to identify the tested revision, results, limitations and outstanding checks. Only include sanitized evidence. See [support](SUPPORT.md) for ordinary reports and [security](SECURITY.md) for private concerns. Contributions use the [MIT license](../LICENSE).
