# Skindex editor interface

This is a private, unversioned page interface. The baseline comes from a [dated observation](../evidences/2026-09-16-skindex-editor.md) and the fields recorded in [PAGE_CONTRACT](../../src/shared/constants.ts). Treat changes in the site as possible incompatibilities. The extension’s response to drift is specified in [Drawing in the page](../specs/skindex-editor.md).

| Surface          | Expected shape                                                                                                    | Compatibility risk                                                                                 |
| ---------------- | ----------------------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------- |
| Document         | The HTTPS Avatar Maker page has two distinct 200×200 canvases, `#avatarCanvas` and `#gridCanvas`.                 | The grid is a separate layer. A valid URL alone says nothing about canvas identity.                |
| Module lookup    | `_define.modules["can-view-model"]` resolves the component view models for `avatar-canvas` and `avatar-presets`.  | The registry can be callable. Ordinary DOM attributes cannot establish the private model contract. |
| History          | Both models reference one mutable `cPushArray` with a `cStep` on each model. The canvas model provides `cPush()`. | Native push can skip identical images. Shared list identity does not imply synchronized steps.     |
| Save eligibility | The observed page required more than one history entry and a positive step, then read the current canvas PNG.     | Eligibility does not establish account state, network acceptance or server persistence.            |

The optional [manual Save reminder](../specs/skindex-editor.md#manual-save-reminder) looks for a visible button, button input, button role or editor action link labeled Save. In the observed Chrome accessibility tree, Cancel and Save were links with the same `regBtn` identifier. Check all matching links by label and use the canvas fallback if the target is ambiguous. Drawing works independently of that lookup. The fixture’s `#native-save` identifier supplies no evidence about the live site's controls.

[The synthetic editor](../../e2e/fixtures/editor.html) models these assumptions. An offline regression can show incompatibility with the model. Confirmation of the current site requires independent evidence. Keep account activity and live Save outside tests.
