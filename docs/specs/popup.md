# Popup interaction

The [document shell](../../src/entrypoints/popup/index.html) and [production wiring](../../src/entrypoints/popup/main.ts) form the popup entrypoint. The [toolbar indicator](../decisions/0004-toolbar-status.md) runs separately. They supply the browser, conversion and storage adapters. The popup coordinates them through domain APIs.

The current implementation is in [`app.ts`](../../src/popup/app.ts), [`view.ts`](../../src/popup/view.ts), [`style.css`](../../src/popup/style.css). The unit cases are in [`app.test.ts`](../../src/popup/app.test.ts).

## Lifecycle and transitions

`mountPopup(root, dependencies)` returns startup `ready` and idempotent `dispose()`. Startup loads preferences, resolves language/theme, and checks active-page eligibility. `pagehide` removes preference and DOM listeners. Late asynchronous completions cannot render after disposal. The production entrypoint supplies the real conversion, editor, and storage boundaries.

The header shows the installed version below the localized name in every state. Its value comes from the same version constant as the manifest and needs no additional permission. The window keeps its identity and two circular preference controls throughout the workflow. The theme button shows a sun in light mode and a moon in dark mode. The tooltip and accessible name describe only the next action. One activation switches and saves the theme without a menu. All three browsers share a select-only combobox with a listbox. The button keeps focus. Arrows, Home, End and prefix search highlight options without changing preferences. Enter, Space or a pointer choice commits. Tab, Escape, loss of focus and outside clicks dismiss pending navigation. The active descendant and selected option remain distinct. Every row has a decorative local flag. The automatic row uses the browser UI language sampled on opening, independently of the saved preference. The trigger reflects the effective language, while the checkmark and accessible description distinguish an automatic choice from a manual one. Keyboard and pointer users can select a single file, drop one, or choose the same file again by activating the preview. Mouse movement over the preview or its adjacent swap control fades in a folder icon (86% to full size in 180 ms) on a translucent layer confined to the pixels. A stationary pointer after file selection leaves the new face clear. The cue never covers conversion errors. Reduced motion disables the fade and scale. Cancelling retains the preview. Only a matrix may enable Draw. A new selection clears earlier pixels and timers. Conversion failures show the localized problem in the same square and require fresh input.

When a file enters an eligible popup, show a full-window drop prompt above the header. Inspect only drag types until drop. Moving between controls keeps the prompt visible. Leaving the popup, cancelling or dropping removes it. Text and link drags, unavailable pages and busy states never show the prompt. Dropped files follow the same validation as the picker.

Draw writes once per explicit activation and cannot repeat during progress or feedback. Success lasts two seconds and failure lasts three, measured from the result, then the same button returns to ready. Keep the matrix for a retry. Distinguish a confirmed rollback from an uncertain result. An unsupported page clears the current workflow. Settings changes retain the preview. Disposal cancels timers and late responses.

The Draw label moves up as the progress label enters over 190 ms. The result replaces it immediately with a 320 ms bounce on success or a short horizontal shake on failure. Only the current label contributes to the accessible name. A fast result can skip the visible spinner. Changing language or theme never restarts these transitions. Reduced motion skips them without changing feedback timing.

Only a verified `applied` result launches five simultaneous fans from one point 26 pixels above Draw. The 224 round and rectangular pieces rise up to 222 pixels, then fall and fade within the two-second feedback window. A separate decorative canvas stays above the label and ignores pointer events. Reduced motion keeps the static success feedback. Changing the skin or disposing the popup clears the effect, and changing settings cannot replay it.

## Editor access

Center the notice over the entire popup when the current tab is ineligible. Make the underlying workflow inert, including drop handlers. Leave the two header controls available. On startup, focus the notice heading without a ring unless the user has already focused a control during the page check. Tab moves from the heading to the editor link with a visible focus ring. If the page becomes ineligible during Draw, move focus to the link for recovery. Each fresh popup checks the active tab and starts with an empty picker when eligible.

Only a trusted click or keyboard activation of the fixed editor link opens an active new tab. The destination comes from the shared constant, never from page data. No permission changes or automatic writes to the page occur. The user must click the extension again there. The [browser fixtures](../../e2e/README.md) isolate this navigation and do not model the browser toolbar grant.

## Preview precision

Chrome and Edge request a float16 sRGB 2D backing store and verify its runtime attributes. The validated matrix becomes one 8×8 byte ImageData buffer, written once with `putImageData`. Firefox uses a [local preview image](../../src/popup/firefox-preview.ts) containing only those same 256 RGBA bytes in unfiltered PNG rows. The popup verifies a native straight-alpha readback of the encoded pixels and waits for the image to decode before enabling Draw. The image stays in the popup, with dragging disabled. Clearing the workflow removes it and invalidates pending work.

Both paths avoid the low-alpha color loss of an 8-bit premultiplied 2D backing store. Missing, malformed or throwing precision APIs show the localized decode error and withhold Draw. Retry remains explicit. Happy DOM tests model the native canvas boundary. [Offline browser tests](../../e2e/preview.spec.ts) check all 256 low-alpha preview bytes. Firefox also checks the visible composite over black.

Only an explicit theme toggle morphs the outlined gold sun and gray-purple moon (290 ms) and reveals the new palette from the top right (420 ms). The inert, temporary copy of the previous theme cannot take focus or intercept input. A new toggle or teardown discards it. Reduced motion skips both effects.

Both themes use apricot actions and a subtle field of dots that fades out before the header. The toolbar uses the [pixel fox icon](../../public/icons/icon-128.png). The popup header pairs the supplied [Skindex wordmark](../../src/popup/skindex_logo.svg), bundled inline, with the localized title. The accessible heading and document title include the full name. The installed version sits below the title. The popup bundles its SVG controls and three decorative animal cards locally. No external fonts or assets are fetched.

## Download a PNG

A ready preview offers a download icon above the swap control next to the face. Opening it shows a centered modal dialog with a thumbnail of the verified face. Respect reduced motion. Preset and input changes update only the dialog. Use a two-row, three-column grid of equal tiles. Focusing the sixth tile lifts Custom to the upper left before revealing the selected value. Keep the label there after blur. Choosing a preset hides the value and returns the label to the center. Keep the header controls and their animations untouched. Block replacement, editor actions and duplicate saves during the dialog. Escape and Cancel return focus to the trigger.

Start at 512 px for each new skin. Offer 8, 128, 256, 512 and 1024 px and a custom side length from 8 through 2048 in steps of 8. Allow incomplete edits but require a valid length before saving. Use a numeric keyboard with no step controls. Validate the full string of one to four decimal digits, including pasted values. Do not accept a valid prefix of an invalid entry.

Only confirmation runs the [local encoder](../../src/popup/avatar-png.ts) on the verified RGBA matrix. Suggest the input stem followed by `_avatar.png`. Request a save location when the browser offers a file picker. Otherwise follow its download settings. Keep the dialog available on picker cancellation or write failure. Do not draw on the site, invoke Save, retain handles or change permissions.

## When changing this domain

Keep extraction and page mutations in their respective domains. Test file selection, drop, keyboard focus, live status, duplicate actions and same-file reselection through DOM interactions. Exercise all six languages and both themes, including settings on unsupported pages. See the [browser cases](../../e2e/extension.spec.ts) for real canvas checks and the [editor outcomes](skindex-editor.md) for recovery.
