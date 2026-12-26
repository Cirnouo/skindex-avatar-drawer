# Verification policy

Choose the smallest check that can expose the mistake while developing. Use [Contributing](../../.github/CONTRIBUTING.md#project-commands) for commands and [local verification](../../tooling/README.md#local-verification) for exact reruns.

## Match evidence to the change

| Change                    | Evidence                                                                                                                                                                                          |
| ------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Product behavior          | Observe a focused failure first. Cover pure algorithms with Vitest, visible interactions at the DOM boundary, and native decoding or extension APIs with [browser fixtures](../../e2e/README.md). |
| Validator or workflow     | Include valid and invalid examples. Read the actual configuration and exercise failure exits. Keep a missing service or unexecuted workflow visible in the result.                                |
| Documentation or media    | Check links, anchors, commands and localized controls in context. Review captures against the documented state. Use the [documentation policy](documentation.md) for language and ownership.      |
| Dependencies or packaging | Install from the frozen lockfile, review dependency audit results, exercise both browser and production outputs and confirm the [production pair](../specs/build-and-release.md).                 |

## Check the final revision

Distinguish plain browser API tests in Chromium and Firefox, the isolated Chromium extension fixture and production toolbar acceptance. Follow [evidence by browser](../../e2e/README.md#evidence-by-browser) and keep untested environments visible in the report.

- A focused run covers only the named selection. Reject malformed filters and empty matches. Read the selection reasons printed by `mise run check`. Open `run.json` in the reported directory and inspect `inputs` for the merge base and changed paths or the reason the base was unavailable. An unusable baseline, shared input or unknown path requires broad coverage.
- The [pre-push hook](quality-and-hooks.md#local-hooks) builds and audits each production target and excludes Playwright. Use `mise run test:full` to check formatting, lint, types, all units with coverage, the isolated browser build and suite, then three fresh verified pairs. Inspect uncovered failure paths. Repeat affected checks after edits.
- Preserve the run directory, revision, worktree fingerprint, invocation and raw reports. A failed step stops later work. Count interrupted, skipped and unexecuted steps separately. Preserve the first failure and the precise rerun scope. Rebuild the isolated browser extension if its inputs changed.
- Record the exact tested revision, outcomes and remaining limitations in the [PR template](../../.github/PULL_REQUEST_TEMPLATE.md). Share only sanitized evidence. Local selection never reduces [PR or main CI](repository-governance.md#ci). Keep browser fixture results separate from live-site observations and release authorization.

## Release evidence

Keep the local [offline preview](releases.md#rehearse-without-publishing) separate from the two production workflow attempts. Exercise successful uploads, refusal paths and recovery with offline responses. Check the actual dispatch permissions, workflow graph and the three original CI ZIP hashes before authorizing publication. Record the administrator's immutable setting check, draft URL, tag target and all three release file digests separately from the local test report.
