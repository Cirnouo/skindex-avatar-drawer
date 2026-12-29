# Contributor entry point

Preserve unrelated edits, the lockfile and existing history. Check the branch, worktree and staged changes before editing. Use the exact Node and pnpm versions in [package.json](package.json). Use [mise tasks](mise.toml) for project commands and pnpm for dependency management. Write a failing test for changed behavior, implement it, run the focused cases and follow the [verification policy](docs/policies/verification.md). Review the diff again after hooks.

For each PR, [record user-visible changes](docs/policies/repository-governance.md#changelog-in-each-pr) in `CHANGELOG.md` under `## [Unreleased]` alongside the implementation. Revise or remove pending entries when behavior changes again. Otherwise explain the absence of user impact in the PR description with a `No user impact - ` line.

## Before you start a task

Read the relevant rows only. For each affected source path, consult its specification before editing.

| Before you…                                      | Read                                                                                                                                                                      |
| ------------------------------------------------ | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Prepare a checkout or troubleshoot a command     | [Contributing](.github/CONTRIBUTING.md#prepare-a-checkout) and [local hooks](docs/policies/quality-and-hooks.md)                                                          |
| Create a branch or commit                        | [Branch names, subjects and scopes](docs/policies/commits-and-branches.md)                                                                                                |
| Change product behavior                          | [Context map](docs/README.md#context-map), [glossary](docs/glossary.md) and the matching source rules below                                                               |
| Change permissions, storage or page access       | [Security and privacy](docs/policies/security-and-privacy.md), [editor assumptions](docs/references/skindex-editor.md) and [accepted decisions](docs/decisions/README.md) |
| Change a validator, test boundary or build       | [Tooling](tooling/README.md), [browser isolation](e2e/README.md) or [build contract](docs/specs/build-and-release.md) for that change                                     |
| Edit docs, instructions or screenshots           | [Documentation policy](docs/policies/documentation.md) and [capture procedure](e2e/README.md#guide-screenshots) for images                                                |
| Prepare or review a PR, workflow or merge        | [Repository governance](docs/policies/repository-governance.md) and [PR template](.github/PULL_REQUEST_TEMPLATE.md)                                                       |
| Edit the changelog, version or release candidate | [Release policy](docs/policies/releases.md)                                                                                                                               |

## Source rules

| Before changing                    | Read the current contract and its test obligations                        |
| ---------------------------------- | ------------------------------------------------------------------------- |
| `src/entrypoints/` or `src/popup/` | [Popup lifecycle, preview and recovery](docs/specs/popup.md)              |
| `src/skin-conversion/`             | [Decode limits, precision and composition](docs/specs/skin-conversion.md) |
| `src/skindex-editor/`              | [Target, transaction and rollback](docs/specs/skindex-editor.md)          |
| `src/preferences/`                 | [Storage ordering and theme listeners](docs/specs/preferences.md)         |
| `src/i18n/` or `public/_locales/`  | [Runtime strings and Chrome metadata](docs/specs/i18n.md)                 |
| `src/shared/`                      | [Shared contracts and consumer tests](docs/specs/shared.md)               |

## Boundaries for every change

Keep `activeTab`, `scripting` and `storage`. Only the [toolbar indicator](docs/decisions/0004-toolbar-status.md) may use a background entrypoint, with `declarativeContent` on Chromium or the sole `https://www.minecraftskins.com/*` host grant on Firefox. Keep all image processing local. Never add network calls, telemetry, other grants, content scripts or web-accessible resources. Only explicit Draw may write to the editor. Never invoke the website’s Save action, upload or navigate an existing tab. Only a direct activation of the unavailable-page editor link may open the fixed `TARGET_URL` in a new foreground tab. Use isolated local fixtures with synthetic data.

Keep shared invariants in [constants.ts](src/shared/constants.ts). Keep popup composition out of the other domains. Obtain explicit authorization for each push, PR, merge, settings change, tag or publication.
