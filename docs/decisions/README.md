# Architecture decisions

| Record                                                                   | Status   | Current interpretation                                                                                                             |
| ------------------------------------------------------------------------ | -------- | ---------------------------------------------------------------------------------------------------------------------------------- |
| [0001 · WXT and Manifest V3](0001-wxt-mv3.md)                            | Accepted | WXT owns builds. [Current pins](../../package.json) can advance independently of the initial version.                              |
| [0002 · User-triggered capability grants](0002-minimal-permissions.md)   | Revised  | [ADR 0004](0004-toolbar-status.md) revises the toolbar permissions. Explicit Draw is still required.                               |
| [0003 · One-shot MAIN-world transaction](0003-main-world-transaction.md) | Accepted | The [editor contract](../specs/skindex-editor.md) depends on [historical observations](../evidences/2026-09-16-skindex-editor.md). |
| [0004 · Toolbar page indicator](0004-toolbar-status.md)                  | Accepted | The icon reflects the URL. Users can still open the popup on every page.                                                           |

To replace a decision, preserve its number and rationale and link the successor in both directions. See [documentation policy](../policies/documentation.md#choose-a-home-for-each-fact).
