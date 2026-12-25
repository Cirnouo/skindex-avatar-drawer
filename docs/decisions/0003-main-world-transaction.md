# ADR 0003: One-shot MAIN-world editor transaction

Status: accepted. Date: 2026-09-15.

The existing editor exposes canvas and CanJS history state in the page's MAIN world. Pass a fully serializable request to a self-contained synchronous function, preflight all private contracts, snapshot pixels/history/steps, commit one complete image, and verify Save-compatible history. Roll back and verify on mutation failure. Do not call native Save; it remains the user's action.

The private `_define.modules["can-view-model"]` registry and shared cPushArray/cStep model can change without notice. Fail closed before mutation if contracts drift and report rollback failure distinctly if restoration cannot be verified. Contract fixture tests reduce regressions but cannot promise future compatibility with the live website.

Read-only live-page inspection on 2026-09-15/16 confirmed both canvases are 200×200, the canvas and presets components share one history list, native `cPush()` updates only its canvas view model's step, and Save reads the current PNG data URL while requiring `history.length > 1 && step > 0`. The extension synchronizes both steps after native history advancement. Because native `cPush()` skips identical input, explicit Draw creates a duplicate next entry in that case and removes any redo branch. It never invokes Save.

The request supplies every page selector/dimension/module/history invariant through the shared `PageContract`; the injected function has no runtime imports or captured bindings. Its original pixel verification copy is never passed to page methods. The transaction verifies the complete image and logical blocks independently, and restores history with the original shared object's `splice` rather than replacing it. Descriptor checks provide a fail-closed preflight for known writable fields, but cannot guarantee that a private setter or custom method will honor those writes; postconditions and verified rollback handle that boundary.

The browser adapter permits only one Draw in flight. It rejects overlap with a stable app error instead of queuing another mutation or associating one matrix with another caller's result. The MAIN-world URL check closes navigation races between tab lookup and script execution. Missing or multiple execution results fail safely; a transport failure cannot prove whether a page disappeared after mutation. The original record left real raster and extension integration for browser tests.

**Current interpretation.** [Isolated Chromium coverage](../../e2e/README.md) now exercises the compiled extension and low-alpha preview. The [transaction](../specs/skindex-editor.md) still checks exact editor pixels because canvas conversion may change channel values. See the [dated observation](../evidences/2026-09-16-skindex-editor.md) for the scope of the original inspection.
