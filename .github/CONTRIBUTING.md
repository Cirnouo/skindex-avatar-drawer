# Contributing

Use the [installation and usage guide](../README.md) for the extension itself. Read the [contributor index](../AGENTS.md) and the affected domain’s README, glossary and rules before changing behavior. Follow the [code of conduct](CODE_OF_CONDUCT.md).

## Prepare a checkout

Use Git with symbolic links enabled. On Windows, enable Developer Mode or obtain permission to create links **before** checkout. Clone with `git clone -c core.symlinks=true <repository-url>`. Each worktree needs its own dependencies and generated Husky scripts. Review [mise.toml](../mise.toml) and the [pnpm scripts](../package.json) before trusting them. In the checkout root, run the following commands with [mise](https://mise.jdx.dev/).

```sh
mise trust
mise install
mise run setup
mise tasks
```

`mise install` installs Node from `mise.toml` and pnpm from `package.json`’s `packageManager` field. Check the pnpm source with `mise ls --current pnpm --json`.

`mise run setup` installs dependencies from the frozen lockfile, prepares WXT and the local hooks, and checks the tracked checkout. Without mise, use Node 26.15.1 and pnpm 12.30.1 and run `pnpm install --frozen-lockfile` followed by `pnpm check:repo`. Preserve the lockfile. Install Playwright’s Chromium once before browser checks with `mise run browser:install`. Repeat after a Playwright upgrade. On a bare Linux runner use `pnpm exec playwright install --with-deps chromium` with suitable system permissions.

## Iterate

| Task                                                                          | What to expect                                                                |
| ----------------------------------------------------------------------------- | ----------------------------------------------------------------------------- |
| `mise run dev`                                                                | Start WXT locally. Keep the development server off public or shared networks. |
| `mise run build`                                                              | Build and audit production without running the browser suite.                 |
| `mise run test:list`                                                          | Discover case names and browser specs.                                        |
| `mise run test:focus -- --unit src/popup/app.test.ts -t "accessible preview"` | Run a named group of unit cases.                                              |
| `mise run test:focus -- --browser e2e/extension.spec.ts -g "explicit Draw"`   | Build an isolated test extension and run matching fixture cases.              |
| `mise run check -- --base HEAD~2`                                             | Run static and affected checks. Omit the option for automatic selection.      |
| `mise run test`                                                               | Run static checks, coverage, isolated E2E and fresh production packaging.     |
| `mise run package:build` / `mise run verify:package`                          | Build a verified pair or inspect the retained pair.                           |
| `mise run clean`                                                              | Remove generated intermediates while keeping packages and reports.            |

The [tooling guide](../tooling/README.md) explains selection, evidence and reruns. Use [browser fixtures](../e2e/README.md) for visual checks, including English/light and Chinese/dark screenshots. Only use synthetic inputs. Keep accounts, website actions and private data out of testing. Never distribute the E2E or dev build.

## Troubleshoot

- If versions disagree, compare `mise current`, `mise exec -- node --version` and `mise exec -- pnpm --version` from the worktree root. Recheck trust, install the pinned versions and repeat setup.
- If the link audit fails, inspect `git ls-files -s CLAUDE.md` and `git show :CLAUDE.md`. Expect mode `120000` and target `AGENTS.md`. On Windows check `git config --local core.symlinks` and `Get-Item CLAUDE.md` in PowerShell. Preserve any edits before making a fresh link-capable checkout.
- If a new directory fails the audit, add its ownership README and stage the files together. The audit reads the Git index.
- If browser startup fails, check the bundled Chromium installation. Inspect the current run's HTML report and trace. Keep the previous failure evidence when rerunning.
- If package comparison fails, check the current version and output inventory. Rebuild from reviewed sources and use the matching unpacked directory. Keep older releases separate.

## Propose a change

Choose a [focused branch and conventional subject](../docs/policies/commits-and-branches.md). Write a failing behavior test, implement the change and rerun the relevant checks. Update the [owning documentation](../docs/policies/documentation.md). Follow [quality and hooks](../docs/policies/quality-and-hooks.md) and review the staged diff after automatic fixes.

Use the [PR template](PULL_REQUEST_TEMPLATE.md) to identify the tested revision, results, limitations and outstanding checks. Only include sanitized evidence. See [support](SUPPORT.md) for ordinary reports and [security](SECURITY.md) for private concerns. Contributions use the [MIT license](../LICENSE).
