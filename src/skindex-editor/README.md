# skindex-editor

Exact-target detection and a one-shot draw transaction.

The skindex-editor domain maintainers own:

- `CONTEXT.md` (glossary) and `AGENTS.md` (implementation/test constraints).
- `target.ts` and `target.test.ts`: exact HTTPS origin/path eligibility, with query/hash ignored and trailing slashes removed.
- `request.ts` and `request.test.ts`: matrix validation and fresh JSON-only row-major RGBA request construction using the shared page contract.
- `adapter.ts` and `adapter.test.ts`: active current-window tab lookup immediately before injection, structured browser failure results, and rejection of overlapping Draw calls.
- `browser.ts`: WXT browser wiring for the public `editor` adapter.
- `transaction.ts` and `transaction.test.ts`: the synchronous, self-contained MAIN-world function; private-contract preflight; full raster/history verification; verified rollback.
- `transaction-fixture.ts`: test-only real DOM elements with an in-memory raster backend and the observed CanJS `cPush` behavior. It is not imported by production modules.

`editor.checkTarget()` returns `{ ok: true, value: boolean }` or a structured app error. `editor.draw(matrix)` validates and snapshots the matrix, re-queries the active tab, and injects `drawInPage` in the MAIN world. Its successful transport result contains one of the five `EditorDrawResult` statuses; `ok: true` alone does not mean pixels were applied. Tab lookup failures use `tab-unavailable`; scripting transport failures, malformed results, and overlapping draws use `script-failed`. A new Draw is allowed after the preceding call settles.

Preflight requires two distinct 200×200 canvases and 2D contexts, the private view-model module and components, the shared mutable history list, native method presence, writable integer steps, and usable PNG history strings. The module registry may be an object or a callable CanJS container, but its `modules` property must remain an object. Inherited setters and CanJS-style array-like lists are supported. Descriptor checks reject non-extensible history or non-writable/non-configurable entries before writes; they cannot prove arbitrary custom setter or method behavior.

The draw image and snapshot must have different backing buffers before image construction begins. One `putImageData` commits the 8×8 logical matrix as 64 exact 25×25 blocks. Native `cPush` owns normal history advancement; identical input gets an explicit duplicate entry. Both paths truncate redo and synchronize the two steps. Verification checks every RGBA byte, independently checks block values, and checks current-last history identity/URL plus native Save eligibility. After both step assignments, every history entry is compared with the exact preserved prefix plus the final PNG, detecting side effects from synchronous setters. Recovery attempts every pixel/history/identity/step restoration independently and verifies complete history after all restoration setters, plus private original pixel bytes. `rollback-failed` means the prior state could not be verified.

The grid is never written. Save is never queried or invoked, and the adapter never sends requests or navigates. The private contract can drift; fixture coverage does not guarantee future live-page compatibility. Real browser canvas alpha conversion may prevent exact byte round trips; such a mismatch fails verification instead of silently claiming success.
