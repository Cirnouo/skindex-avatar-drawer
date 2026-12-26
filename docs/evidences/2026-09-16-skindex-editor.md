# Editor observation, 2026-09-15 to 2026-09-16

**Source and scope.** [ADR 0003](../decisions/0003-main-world-transaction.md) records a read-only inspection of the Avatar Maker page. This note indexes that historical observation. No current site check or successful account action is implied.

The recorded page had two 200×200 canvases. The canvas and presets components shared a history list. A native history push advanced the canvas component’s step only. The recorded Save logic used the current canvas PNG with a history length above one and a positive step.

**Offline comparison.** See the [assumed interface](../references/skindex-editor.md), [local fixture](../../e2e/fixtures/editor.html) and [browser test](../../e2e/extension.spec.ts). After [browser preparation](../../.github/CONTRIBUTING.md#when-to-install-chromium), run `mise run test:focus --browser e2e/extension.spec.ts -g "explicit Draw"`. The fixture deliberately separates the current canvas from a history entry to identify the simulated payload source. All website requests stay within the fixture.

The comparison exercises the model in Chromium. It cannot date a later website change, verify the Chrome toolbar grant or prove the live service accepts an image.
