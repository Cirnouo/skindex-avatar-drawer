# Popup interaction

The [document shell](../../src/entrypoints/popup/index.html) and [production wiring](../../src/entrypoints/popup/main.ts) form the only WXT entrypoint. They supply the browser, conversion and storage adapters. The popup coordinates them through domain APIs.

The current implementation is in [`app.ts`](../../src/popup/app.ts), [`view.ts`](../../src/popup/view.ts), [`style.css`](../../src/popup/style.css). The unit cases are in [`app.test.ts`](../../src/popup/app.test.ts).

## Lifecycle and transitions

`mountPopup(root, dependencies)` returns startup `ready` and idempotent `dispose()`. Startup loads preferences, resolves language/theme, and checks active-page eligibility. `pagehide` disposes media, preference, and DOM listeners. Late asynchronous completions cannot render after disposal. The production entrypoint supplies the real conversion, editor, and storage boundaries.

Eligible input transitions empty/error/applied → decoding → ready/error. Only an explicit Draw transitions ready/error → drawing → applied/error/unavailable. Selection clears obsolete preview/errors, resets the native input for same-file selection, and never writes to the page. An unsupported-page Draw result, whether a transaction status or structured operation error, clears the selected file, matrix, metadata, preview raster, and retry before becoming unavailable. Settings, the target explanation/address, and recheck stay usable. A successful recheck starts empty. Other Draw failures keep the preview for explicit retry. Conversion failure keeps the selected file for explicit decode retry. Unavailable/checking hide all workflow controls. The target address is inspectable/copyable. Popup clicks never navigate.

The native button drop zone supports Enter/Space without synthetic keyboard emulation. Status and errors have text plus an icon, live regions, and focused outcomes. Settings update in place so language changes retain focus. Filenames are text data. All user-facing and accessibility labels come from typed catalogs. Preference failures show independent localized warnings while current session choices remain active.

## Preview precision

Preview rendering requests a float16 sRGB 2D backing store and verifies the returned runtime attributes. The validated matrix becomes one 8×8 byte ImageData buffer, written once with `putImageData`. CSS color parsing and blending are not used for data pixels. This preserves low-alpha RGB values that a default 8-bit backing store loses during premultiplication. Missing, rejected, malformed, or throwing precision APIs fail closed to the localized decode error and withhold Draw. Retry remains explicit. Happy DOM tests model the native canvas boundary, while compiled Chromium tests verify all 256 low-alpha preview bytes.

The popup uses a restrained pixel workbench with warm paper/ink surfaces, pixel fox mark shared with the toolbar, Bahnschrift-led local typography, monospaced measurements, square outlines, and a dominant nearest-neighbor preview. Both themes share semantic color/space/size tokens. The popup scrolls within Chrome's height limit. No external fonts or assets are fetched.

## When changing this domain

Keep extraction and page mutations in their respective domains. Test file selection, drop, keyboard focus, live status, duplicate actions and same-file reselection through DOM interactions. Exercise all five languages and both themes, including settings on unsupported pages. See the [browser cases](../../e2e/extension.spec.ts) for real canvas checks and the [editor outcomes](skindex-editor.md) for recovery.
