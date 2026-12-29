# Contributing

Use the [installation and usage guide](../README.md) for the extension itself. Use the [documentation map](../docs/README.md) to find the owner of a change. Read the [contributor instructions](../AGENTS.md) and the affected [domain specifications](../docs/README.md#context-map) before changing behavior. Follow the [code of conduct](CODE_OF_CONDUCT.md).

## Record changes as you work

Update [Unreleased](../CHANGELOG.md#unreleased) in the same PR as each user-visible change. Describe what users can now do or what was fixed. Keep pending entries current when revising or reverting work. For changes with no user impact, explain why in the PR description using the [changelog rule](../docs/policies/repository-governance.md#changelog-in-each-pr).

## Prepare a checkout

Use **mise** to provision the toolchain and run project tasks. Use **pnpm** to manage dependencies. List the available tasks with `mise tasks`.

Review [package.json](../package.json), [mise.toml](../mise.toml) and the task commands before trusting the checkout. Run the following commands from its root.

```sh
mise trust
mise install
mise run setup
```

- `mise install` reads both versions from `package.json`. The mise template selects Node from `engines.node` and the pnpm integration reads `packageManager`. Stop here if you only need the tools. Check the pnpm source with `mise ls --current pnpm --json`.
- `mise run setup` initializes each worktree. It installs frozen dependencies, generates WXT types, installs Husky hooks and runs `mise run check:repo` to check the checkout. A bare `pnpm install` only installs dependencies. Repeat setup after creating a worktree to initialize its generated files and hooks.
- `mise run` selects the project toolchain. Tasks use `pnpm exec` for dependency binaries and `node` for the repository’s own tooling. Keep the `mise` executable on the PATH used by Git and your editor.

## When to install Chromium

Skip the browser download for setup, unit tests, listing cases, building, packaging and `mise run verify:push`. Before running browser tests for the first time, run `mise run browser:install` to install Chromium and Firefox. Repeat after upgrading Playwright. On a bare Linux runner, use `mise run browser:install --with-deps` with suitable system permissions.

[Playwright’s Chromium](https://playwright.dev/docs/chrome-extensions) loads the test extension in a temporary browser profile. Both engines exercise native image decoding, preview and editor canvas behavior. The [browser fixtures](../e2e/README.md) use synthetic inputs and intercept site requests locally. `mise run check` currently selects browser cases for every supported change, including its fallback to both suites. Install both browsers before browser focus, E2E and full verification.

## Project commands

| Command                                                                    | Scope                                                                                |
| -------------------------------------------------------------------------- | ------------------------------------------------------------------------------------ |
| `mise run dev:chrome`, `mise run dev:edge` or `mise run dev:firefox`       | Start WXT for one browser. Keep the development server on a private network.         |
| `mise run build`                                                           | Build and verify the directory and ZIP for Chrome, Edge and Firefox.                 |
| `mise run build:chrome`, `mise run build:edge` or `mise run build:firefox` | Build and verify only the selected browser. Leave the other outputs intact.          |
| `mise run check --base HEAD~2`                                             | Run static and affected checks. Omit the option for automatic selection.             |
| `mise run lint`                                                            | Run the [Biome checks](../docs/policies/quality-and-hooks.md#biome-checks).          |
| `mise run test`                                                            | Run the Vitest unit suite.                                                           |
| `mise run tools:readme`                                                    | Render [README images](../tooling/readme/README.md) offline. Preview with `--stage`. |
| `mise run test:list`                                                       | Discover unit cases and browser specs.                                               |
| `mise run test:focus --unit src/popup/app.test.ts -t "accessible preview"` | Run matching unit cases.                                                             |
| `mise run test:focus --browser e2e/extension.spec.ts -g "explicit Draw"`   | Build the isolated test extension and run matching browser cases.                    |
| `mise run test:full`                                                       | Run static checks, coverage, isolated E2E and fresh production packaging.            |
| `mise run verify:package`                                                  | Recheck all three pairs. Append `:chrome`, `:edge` or `:firefox` to inspect one.     |
| `mise run release:preview VERSION BASELINE`                                | Preview two release ZIPs from three independently verified packages.                 |
| `mise run release:admin`                                                   | Check immutable releases, main and code scanning with the maintainer's GitHub CLI.   |
| `mise run release:audit`                                                   | Audit dependencies including developer tools.                                        |
| `mise run release:check COMMIT ZIP_SHA256 PREVIOUS_VERSION BROWSER`        | Check a [release candidate](../docs/policies/releases.md) offline.                   |
| `mise run clean`                                                           | Remove generated intermediates while keeping packages and reports.                   |

Use the [verification policy](../docs/policies/verification.md) to choose scope and the [tooling guide](../tooling/README.md#local-verification) to rerun failures. For deliverables, check the [production pair](../docs/specs/build-and-release.md). Keep accounts, website actions and private data out of testing. Never distribute the E2E or dev build.

## Load a production package locally

Use the verified unpacked directory or extract the matching ZIP from `.output/`. Use a fresh browser profile for each target. Load only a production directory, never a development or E2E build.

| Browser              | Manual loading                                                                                                                                                                  |
| -------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Chrome 148+          | At `chrome://extensions`, enable Developer mode and use **Load unpacked** on `chrome-mv3/`.                                                                                     |
| Edge 148+            | At `edge://extensions`, enable Developer mode and use **Load unpacked** on `edge-mv3/`.                                                                                         |
| Desktop Firefox 140+ | At `about:debugging#/runtime/this-firefox`, choose **Load Temporary Add-on** and select `firefox-mv3/manifest.json`. The unsigned extension must be loaded again after restart. |

For browser acceptance, follow the [offline toolbar checks](../e2e/README.md#production-toolbar-checks). These local packages do not imply store availability.

## Troubleshoot

- If versions disagree, compare `mise current`, `mise exec -- node --version` and `mise exec -- pnpm --version` from the worktree root. Recheck trust, install the pinned versions and repeat setup.
- If browser startup fails, check the bundled Chromium and Firefox installations. Inspect the current run's HTML report and trace. Keep the previous failure evidence when rerunning.
- If package comparison fails, check the current version and output inventory. Rebuild from reviewed sources and use the matching unpacked directory. Keep older releases separate.

## Propose a change

Choose a [focused branch and conventional subject](../docs/policies/commits-and-branches.md). Write a failing behavior test, implement the change and rerun the relevant checks. Update the [owning documentation](../docs/policies/documentation.md). Follow [quality and hooks](../docs/policies/quality-and-hooks.md) and review the staged diff after automatic fixes.

Check [repository governance](../docs/policies/repository-governance.md#review-a-change) before opening a PR. Use the [PR template](PULL_REQUEST_TEMPLATE.md) to identify the tested revision, results, limitations and outstanding checks. Only include sanitized evidence. See [support](SUPPORT.md) for ordinary reports and [security](SECURITY.md) for private concerns. Contributions use the [MIT license](../LICENSE).
