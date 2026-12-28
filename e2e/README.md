# Browser verification

## Evidence by browser

- The `chromium` project runs the compiled extension fixture and ordinary browser cases. Its test-only host grant supplies page access for automation.
- The `firefox` project runs [native decoding](skin-conversion.spec.ts), [preview](preview.spec.ts) and [editor raster cases](editor-raster.spec.ts) against local fixtures. It uses the same Firefox build flag as WXT. Run `mise run test:e2e --project=firefox` to isolate these cases.
- Actual toolbar grants require separate production-package verification in Chrome, Edge and Firefox. Record the package digest, browser version and results independently. Opening the popup by extension URL cannot demonstrate a toolbar grant.

Testing maintainers own `fixtures/` (local editor contracts and generated PNG data), `skin-conversion.spec.ts` (native browser decoding), and `extension.spec.ts` (compiled popup/editor integration). `playwright.config.ts` at root controls reports and Chromium workers.

Follow the [Chromium setup guide](../.github/CONTRIBUTING.md#when-to-install-chromium) before the first browser run and after Playwright upgrades. Run `mise run build:e2e`, then `mise run test:e2e`. The test-only WXT configuration writes `.output/e2e/chrome-mv3`, leaving `.output/chrome-mv3` untouched. It derives from production configuration and adds only a fixed public manifest key and `https://www.minecraftskins.com/*` host permission. Chrome host permissions grant an origin, not a path; production target checking still enforces the exact Avatar Maker path. The fixture uses the production toolbar worker and checks the registered rule and enabled action. It adds no content scripts, test hooks or alternative product adapters.

The [shared launch fixture](fixtures/extension.ts) used by `extension.spec.ts` and the [README renderer](../tooling/readme/README.md) derives a deterministic extension ID from the public key and opens the compiled popup as an extension page while keeping the fixture tab active in the same browser window. This reproduces the browser API/MAIN-world transaction path without an automatable toolbar grant; it does not claim to test Chrome's toolbar chrome. Each case uses a fresh ephemeral persistent context, locally fulfills the exact target URL, captures a fixture-only Save POST, and aborts every other HTTP(S) request. In addition to request routing, the persistent browser runs offline with external DNS resolution disabled and an unreachable loopback proxy. Chrome can start a browser-created tab before Playwright can route it. For the explicit link case only, the test records the requested URL and foreground flag at the tab API and creates a real foreground tab at `about:blank`. Only after Playwright is attached does the test load the intercepted editor fixture in that tab. The production build contains no test-specific navigation code. Packaged extension resources load normally. Fixtures contain no accounts, cookies, remote skins, or credentials.

Coverage includes English/light and Chinese/dark picker → preview → explicit Draw → manually simulated native Save, exact RGBA preview and editor pixels, history/step synchronization, untouched grid, no premature draw/Save/POST/navigation, non-target settings, zero partial writes after private-contract drift, and Enter/Space same-file reselection. Screenshots are stored in test results for visual inspection. DOM unit tests separately cover all structured failures, drop handling, duplicate guards, storage warnings, OS changes, and disposal.

The low-alpha preview regression uses the existing in-memory PNG fixture and checks every one of the 8×8 RGBA pixels equals `[1, 255, 128, 1]`, verifies actual float16/sRGB context attributes, and proves that selection leaves the target's pixels/history/counters unchanged with no Save, POST, or navigation. No low-precision rendering fallback is accepted.

After browser verification, run `mise run build` to build and verify each production directory and its canonical ZIP. CI runs the same [package verification](../tooling/README.md) per target before upload. Neither `.output/e2e` nor its test-only key/host grant is a deliverable. Production toolbar verification is separate and must never invoke webpage Save or upload.

`skin-conversion.spec.ts` verifies the real browser File/decode boundary with PNG fixtures generated in memory. It bundles the adapter without writing build output and executes it on an empty local page in Chromium and Firefox. It covers exact dimensions, byte limits, MIME/signature/CRC/truncation failures, animation rejection, contiguous IDAT, and partial/low-alpha RGBA preservation. It does not exercise the extension popup or editor transaction.

The [native editor raster cases](editor-raster.spec.ts) run the transaction directly in the Chromium and Firefox page realms against the synthetic editor. A dead proxy blocks external traffic and a route serves only the exact target URL. Firefox rejects HTTPS requests before interception in offline mode, so the context switches offline after the synthetic response. This checks real canvas round trips, history and rollback independently of extension permissions.

## Production toolbar checks

Use a disposable profile, [load the production package](../.github/CONTRIBUTING.md#load-a-production-package-locally), and isolate the browser from external traffic before opening any fixture. Fulfill only the exact target and a local non-target page. Use a synthetic skin and record the tested browser, revision and ZIP digest. Never invoke Save or upload.

1. Activate the extension from the browser toolbar on the non-target page. Confirm that drawing is unavailable and settings persist on reopening. Only a direct editor-link activation may open a new foreground tab. The original tab must remain unchanged.
2. Activate the toolbar again on the editor tab to obtain `activeTab`. Check file selection and drop, preview and low-alpha precision. Confirm no page writes before Draw. Open the centered download dialog from the tool above swap, switch presets and click Custom to check that its label moves to the upper left of the same tile. Type a value and confirm it remains visible on blur. Check the two header controls stay still. Exercise a cancelled and a confirmed native picker on Chrome and Edge where available, including focus changes. Verify the actual downloaded PNG, suggested name and size. Check Firefox follows the browser’s download preferences. The automated extension tests simulate the picker and do not verify OS dialogs.
3. Draw a representable matrix and verify exactly one MAIN-world transaction, a single canvas write, a shared history entry, synchronized steps and an unchanged grid. Check undo and redraw. Reject private-interface drift without a write. On loss of low-alpha bytes verify restoration and the reported failure.
4. Record missing or failed checks explicitly. Keep real toolbar results separate from page-only and test-grant results.

## Guide screenshots

The guide captures reuse the two [README skins](../tooling/readme/fixtures/) in English/light and Chinese/dark. Refresh the six localized project overviews separately with the [README renderer](../tooling/readme/README.md).

After [installing Chromium](../.github/CONTRIBUTING.md#when-to-install-chromium), run the two offline cases from the repository root.

```sh
mise run test:focus --browser e2e/extension.spec.ts -g "guide preview"
```

The [PNG fixture](fixtures/png.ts) draws an original fox on a transparent skin. Each case checks the synthetic transparent face first, then selects the corresponding README skin. Independently compare all preview pixels against both layers, check language, theme and the Draw control, and capture the ready state. Verify the page and request counters stayed unchanged. The script prints the run directory. Find `guide-en-light.png` and `guide-zh-CN-dark.png` under its `browser/` results. Review `download-en-light.png` and `download-zh-CN-dark.png` from the same run before updating the guide images.

Inspect the full images for clipping, contrast, translated labels and transparent pixels. Copy only reviewed captures into `docs/assets/` under their existing names. Use only the local fixtures. System fonts can change rasterization across platforms.
