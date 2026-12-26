# Drawing in the page

The [page reference](../references/skindex-editor.md) describes a private interface. [ADR 0003](../decisions/0003-main-world-transaction.md) records the reasons for one synchronous transaction.

The current implementation is in [`browser.ts`](../../src/skindex-editor/browser.ts), [`adapter.ts`](../../src/skindex-editor/adapter.ts), [`target.ts`](../../src/skindex-editor/target.ts), [`request.ts`](../../src/skindex-editor/request.ts), [`transaction.ts`](../../src/skindex-editor/transaction.ts). The unit cases are in [`adapter.test.ts`](../../src/skindex-editor/adapter.test.ts), [`target.test.ts`](../../src/skindex-editor/target.test.ts), [`request.test.ts`](../../src/skindex-editor/request.test.ts), [`transaction.test.ts`](../../src/skindex-editor/transaction.test.ts).

## Target and transport

Eligibility requires HTTPS, the exact host `www.minecraftskins.com` without user credentials, and `/avatar-maker` after removing trailing slashes. Query and fragment are ignored. The request builder validates and copies the matrix into a row-major, JSON-only request.

`editor.checkTarget()` returns `{ ok: true, value: boolean }` or a structured app error. `editor.draw(matrix)` validates and snapshots the matrix, re-queries the active tab, and injects `drawInPage` in the MAIN world. Its successful transport result contains one of the five `EditorDrawResult` statuses. `ok: true` alone does not mean pixels were applied. Tab lookup failures use `tab-unavailable`. Scripting transport failures, malformed results, and overlapping draws use `script-failed`. A new Draw is allowed after the preceding call settles.

## Mutation and recovery

Preflight requires two distinct 200×200 canvases and 2D contexts, the private view-model module and components, the shared mutable history list, native method presence, writable integer steps, and usable PNG history strings. The module registry may be an object or a callable CanJS container, but its `modules` property must remain an object. Inherited setters and CanJS-style array-like lists are supported. Descriptor checks reject non-extensible history or non-writable/non-configurable entries before writes. They cannot prove arbitrary custom setter or method behavior.

The draw image and snapshot must have different backing buffers before image construction begins. One `putImageData` commits the 8×8 logical matrix as 64 exact 25×25 blocks. Native `cPush` owns normal history advancement. Identical input gets an explicit duplicate entry. Both paths truncate redo and synchronize the two steps. Verification checks every RGBA byte, independently checks block values, and checks current-last history identity/URL plus native Save eligibility. After both step assignments, every history entry is compared with the exact preserved prefix plus the final PNG, detecting side effects from synchronous setters. Recovery attempts every pixel/history/identity/step restoration independently and verifies complete history after all restoration setters, plus private original pixel bytes. `rollback-failed` means the prior state could not be verified.

The grid is never written. The extension never activates Save, calls the page’s save method, sends requests or navigates. The private contract can drift. Fixture coverage does not guarantee future live-page compatibility. Real browser canvas alpha conversion may prevent exact byte round trips. Such a mismatch fails verification instead of silently claiming success.

## Manual Save reminder

The popup passes the current language and two fixed messages with the matrix. After successful verification the same injection may show a noninteractive reminder for six seconds. Its [read-only positioning exception](../policies/security-and-privacy.md) is outside the rollback path. Layout or rendering failures cannot change the verified result. No other result launches a reminder.

Point to a single visible, enabled Save control with free space. If the control is missing, ambiguous, obscured or lacks space, use the canvas message without an arrow. Avoid covering Save and the canvas. Hide the reminder if neither position fits. Use the page background for contrast, follow scroll and resize, and let the timer run independently of the popup. Dismiss the previous reminder and cancel its timer and listeners before another Draw writes, even if that edit later fails.

## When changing this domain

Re-query the active tab before injection and recheck its URL in the injected function. Pass only explicit data to a self-contained function. Keep Save, navigation and networking out of the transaction. Cover no-write failures, duplicate edits, redo truncation, exact pixels and failed restoration with the [in-memory transaction fixture](../../src/skindex-editor/transaction-fixture.ts) and [isolated browser suite](../../e2e/extension.spec.ts).
