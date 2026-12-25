# Popup interaction

The [document shell](../../src/entrypoints/popup/index.html) and [production wiring](../../src/entrypoints/popup/main.ts) form the only WXT entrypoint. They supply the browser, conversion and storage adapters. The popup coordinates them through domain APIs.

The current implementation is in [`app.ts`](../../src/popup/app.ts), [`view.ts`](../../src/popup/view.ts), [`style.css`](../../src/popup/style.css). The unit cases are in [`app.test.ts`](../../src/popup/app.test.ts).

## Lifecycle and transitions

`mountPopup(root, dependencies)` returns startup `ready` and idempotent `dispose()`. Startup loads preferences, resolves language/theme, and checks active-page eligibility. `pagehide` removes preference and DOM listeners. Late asynchronous completions cannot render after disposal. The production entrypoint supplies the real conversion, editor, and storage boundaries.

The window keeps its identity and two circular preference controls throughout the workflow. The theme button shows a sun in light mode and a moon in dark mode. Its accessible name announces the current appearance and the effect of activating it. One activation switches and saves the theme without a menu. The language control uses a globe for automatic mode and a local flag alongside the selected language's accessible name for manual mode. Keyboard and pointer users can select a single file, drop one, or choose the same file again by activating the preview. Mouse movement over the preview fades in a folder icon on a translucent layer confined to the pixels. A stationary pointer after file selection leaves the new face clear. The cue never covers conversion errors. Reduced motion disables the fade. Cancelling retains the preview. Only a matrix may enable Draw. A new selection clears earlier pixels and timers. Conversion failures show the localized problem in the same square and require fresh input.

When a file enters an eligible popup, show a full-window drop prompt above the header. Inspect only drag types until drop. Moving between controls keeps the prompt visible. Leaving the popup, cancelling or dropping removes it. Text and link drags, unavailable pages and busy states never show the prompt. Dropped files follow the same validation as the picker.

Draw writes once per explicit activation and cannot repeat during progress or feedback. Success lasts two seconds and failure lasts three, measured from the result, then the same button returns to ready. Keep the matrix for a retry. Distinguish a confirmed rollback from an uncertain result. An unsupported page clears all work and permits rechecking the current tab. Settings changes retain the preview. Disposal cancels timers and late responses.

## Editor access

Center the notice over the entire popup when the current tab is ineligible. Make the underlying workflow inert, including drop handlers. Leave the two header controls available. Retry checks eligibility in place. An unsuccessful retry leaves the notice visible and a successful check returns to a fresh picker.

Only a trusted click or keyboard activation of the fixed editor link opens an active new tab. The destination comes from the shared constant, never from page data. No permission changes or automatic writes to the page occur. The user must click the extension again there. The [browser fixtures](../../e2e/README.md) isolate this navigation and do not model the browser toolbar grant.

## Preview precision

Preview rendering requests a float16 sRGB 2D backing store and verifies the returned runtime attributes. The validated matrix becomes one 8×8 byte ImageData buffer, written once with `putImageData`. CSS color parsing and blending are not used for data pixels. This preserves low-alpha RGB values that a default 8-bit backing store loses during premultiplication. Missing, rejected, malformed, or throwing precision APIs fail closed to the localized decode error and withhold Draw. Retry remains explicit. Happy DOM tests model the native canvas boundary, while compiled Chromium tests verify all 256 low-alpha preview bytes.

Both themes use apricot actions and a subtle field of dots that fades out before the header. The toolbar keeps the pixel fox. The popup header pairs the supplied [Skindex wordmark](../../src/popup/skindex_logo.svg), bundled inline, with the localized title. The accessible heading and document title include the full name. Decorative artwork uses local SVG. No external fonts or assets are fetched.

## When changing this domain

Keep extraction and page mutations in their respective domains. Test file selection, drop, keyboard focus, live status, duplicate actions and same-file reselection through DOM interactions. Exercise all five languages and both themes, including settings on unsupported pages. See the [browser cases](../../e2e/extension.spec.ts) for real canvas checks and the [editor outcomes](skindex-editor.md) for recovery.
