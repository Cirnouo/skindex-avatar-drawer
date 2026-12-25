# Architecture decisions

| Record                                                                   | Status   | Current interpretation                                                                                                                                 |
| ------------------------------------------------------------------------ | -------- | ------------------------------------------------------------------------------------------------------------------------------------------------------ |
| [0001 · WXT and Manifest V3](0001-wxt-mv3.md)                            | Accepted | WXT owns builds. [Current pins](../../package.json) can advance independently of the initial version.                                                  |
| [0002 · User-triggered capability grants](0002-minimal-permissions.md)   | Accepted | The test-only host grant stays isolated. The [package comparison](../specs/build-and-release.md#what-makes-a-valid-pair) now re-encodes the inventory. |
| [0003 · One-shot MAIN-world transaction](0003-main-world-transaction.md) | Accepted | The [editor contract](../specs/skindex-editor.md) depends on [historical observations](../evidences/2026-09-16-skindex-editor.md).                     |

To replace a decision, preserve its number and rationale and link the successor in both directions. See [documentation policy](../policies/documentation.md#choose-a-home-for-each-fact).
