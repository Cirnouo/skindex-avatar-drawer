# Updating the Edge gallery from Windows

Run this command yourself in a private Windows terminal to **update all six existing screenshot galleries** for the latest eligible stable release.

```powershell
mise run store:edge screenshots
```

Running `screenshots` without flags authorizes the update. To inspect the proposed changes without editing the draft, use `mise run store:edge screenshots --preview`. Running `mise run store:edge` alone or `mise run store:edge --help` prints help and stops.

Use the signed, reviewed checkout and [install the pinned tools](../.github/CONTRIBUTING.md#prepare-a-checkout). Wait for [Release artwork](../.github/workflows/artwork.yml) to finish and [Edge store update](../.github/workflows/edge-update.yml) to be waiting at `edge-submit`. Keep other editors out of the draft.

The update requests one minimized, dedicated Chrome window. It previews the draft, applies changes and checks each saved gallery in that window. A valid session needs no further input. If Microsoft requests authentication, open that window, complete sign-in yourself and minimize it again. Chrome and Windows control window activation. The update leaves the promotional tile, listing text and [first-time Traditional Chinese setup](#initialize-the-traditional-chinese-listing) outside its scope.

Keep a single dashboard tab open during automation. A second tab, popup, unexpected dialog or new sign-in challenge stops the review. An external navigation by an attached child frame of the dashboard is blocked without interrupting the review. Successful single-tab sessions close automatically. Headless sessions always clean up on exit.

The `screenshots` command never approves a deployment, requests certification or publishes a listing. The [Edge release workflows](../docs/policies/releases.md#microsoft-edge-updates) use the separate `store:edge` subcommands `dispatch`, `upload`, `source`, `confirm` and `submit` in CI.

## Prepare one dedicated session

Use a private Windows account with Google Chrome and GitHub CLI. The local GitHub identity needs read access to releases, Actions runs, pending environments and artifacts. Authenticate GitHub CLI in advance. GitHub Actions never connects to the PC. Keep Microsoft API keys and browser credentials out of the terminal, reports and chat.

For first use, confirm the product and public publisher, then set `EDGE_STORE_PUBLISHER` to the exact name shown for the intended account on the Partner Center dashboard. The account menu can display a different name from the public store listing. The update and inspection commands can reuse the saved name on subsequent runs. To prepare or renew the profile separately, run the following command with the publisher set.

```powershell
mise run store:edge login
```

If necessary, install and unlock the official [1Password extension](https://support.1password.com/save-use-passkeys/) in the dedicated profile. Check the Microsoft sign-in origin, choose the intended passkey and approve it yourself. If Microsoft returns you to the Edge product list, the command follows only a unique Skindex Avatar Drawer link to the configured product on Partner Center. It stops on ambiguous listings. The profile records the expected dashboard name and a checked dashboard address without query parameters or fragments. Microsoft controls session lifetime and additional verification.

The tool waits for the dashboard identity and draft version to load. It tolerates padding around control labels and recognizes the current package validation message only on the package page. Duplicate controls, unrecognized alerts and unresolved account or draft details stop the update.

The directory `%LOCALAPPDATA%\SkindexAvatarDrawer-Edge` holds the dedicated profile, including sensitive session data. Keep it out of worktrees, sync folders, CI, artifacts and other users' sessions. Never copy your everyday Chrome profile or export cookies. A separate directory cannot isolate processes running as the same user. Run only reviewed code under a trusted account. The tool rejects linked profile roots and concurrent access. After an interrupted process, check that no task or dedicated browser still has the profile open before removing a stale `busy` file. To retire the profile, revoke the Microsoft session, close the dedicated browser and remove only the verified dedicated directory.

## Inspect before writing

For a read-only check, reuse the saved profile in a headless browser. The command still writes [local evidence](#local-evidence).

```powershell
mise run store:edge screenshots --preview
```

If the headless request returned HTTP 403 or you need to sign in, run this check in an interactive terminal. It asks Chrome to start the dedicated window minimized and leaves the draft unchanged.

```powershell
mise run store:edge screenshots --preview --session
```

Automatic selection requires one pending Edge upload and one successful publication-triggered artwork run for the latest immutable stable release. For ambiguous results or manual artwork recovery, specify both IDs together.

```powershell
mise run store:edge screenshots --preview --edge-run EDGE_ID --artwork-run ARTWORK_ID
```

Add `--session` to this preview if you need the Chrome window. Explicit run IDs require either `--preview` or `--apply`. These flags are mutually exclusive. Keep the same run pair for each subsequent explicit action. Never mix attempts. Missing, expired or inconsistent evidence stops the task.

The tool verifies the tag commit separately from the workflow commits. It checks the Edge upload receipt, run and pending environment, the release's Chromium asset ID and SHA-256, and the report and store artifact digests. All three downloaded ZIPs are bounded and checked in memory against closed file inventories. Use the [reviewed artwork record](readme/README.md#store-artwork) for that release. Review the 440×280 tile separately. Each of the six languages has four 1280×800 screenshots. The update also [removes the former fifth screenshot](#upgrade-an-existing-gallery) from older galleries.

### Local evidence

After validating the release inputs, the command stages local evidence under `.reports/edge-store/vX.Y.Z/`. Keep the directory private and outside version control. Open `review.html` locally to inspect the 24 proposed PNGs in gallery order. The page embeds the images and makes no network requests.

| File            | What to check                                                                                                                 |
| --------------- | ----------------------------------------------------------------------------------------------------------------------------- |
| `plan.json`     | Version, run IDs, tag commit, Chromium digest, report digest, screenshot slots and the draft digest when available.           |
| `review.html`   | Proposed images, names and hashes. Each status compares against the recorded source.                                          |
| `progress.json` | Package dashboard checkpoints created as changes begin. Keep these across interruptions.                                      |
| `result.json`   | Current attempt status and verification by language. A completed update requires `verified: true` and `VERIFIED` for the run. |

The package dashboard serves resized previews. The tool checks their ordered asset identities against the upload checkpoints. A matching filename alone cannot verify a replacement. It checks the other fields before each change, appends a new image before removing the corresponding old one, saves one language at a time and reopens it. A final read-only pass verifies all six. A repeated update skips galleries already verified for this release and draft.

### Upgrade an existing gallery

Keep slots 1–4 in their original order. The `store-` archive must contain the 24 localized screenshots and one shared tile. Earlier adoption records for slots 1–4 remain valid. Review any fifth screenshot in the draft before authorizing its removal.

On the package dashboard the tool accepts four ordered originals and an optional fifth named `5-download-dark.png` or `5-link-dark.png`. It replaces the first four in order and removes the old fifth only after confirming all four uploaded identities. A temporary extra image on entry requires matching checkpoint evidence for a pending replacement. An unknown order, repeated identity or changed draft stops the operation. Resume with the same release and review evidence. Never copy checkpoints between versions.

On the numbered layout an occupied fifth slot requires an enabled **Delete screenshot 5** button and a reviewed draft digest, even when the first four images already match. The digest covers the fifth image's original bytes. A missing control in any language stops the update before the first write. An empty **Add screenshot 5** row stays empty.

## Initialize the Traditional Chinese listing

First [preview the draft with both run IDs](#inspect-before-writing). Review the exact [Traditional Chinese description](edge-listing.ts), the [local 128 px icon](../public/icons/icon-128.png), the 440 × 280 tile from the artwork run, the four full-resolution PNGs, the two run IDs and the current draft. The tool saves the new listing before updating the other five galleries.

- On the package dashboard, `MISSING` requires a unique Chinese (Taiwan) entry under Add language. An existing incomplete form must have no media and either an empty description (`EMPTY`) or the exact proposed text (`PARTIAL`). Reconcile conflicting text or partially populated media manually.
- On the layout with individually numbered inputs, a missing language requires one explicit Add Chinese (Traditional) button. An incomplete listing requires a named Description field and four numbered inputs. Every occupied slot must match the corresponding image. The tool fills only the missing description and empty screenshot slots.
- The report digest covers the images. The separate draft digest binds the reviewed description, release, upload, runs, publisher, fields and ordered slots. Neither replaces the owner's approval. The tool only prints the proposed text and digests, never the observed listing text.

After explicit approval for these changes, substitute the reviewed values in this command. This initialization is the only operation that permits `--session` together with `--apply`.

```powershell
mise run store:edge screenshots --apply --initialize-zh-tw --session --edge-run EDGE_RUN --artwork-run ARTWORK_RUN --reviewed REPORT_SHA256 --reviewed-draft DRAFT_SHA256
```

A stale digest stops the operation. A partially completed save requires fresh inspection and approval for the remaining changes. Once initialized, use the ordinary gallery command for future releases. Recheck the saved description and all six galleries before requesting separate submission approval. No command here publishes the draft. If a control differs from the offline fixture, leave the draft for manual review.

## Apply a separately reviewed plan

For an explicitly selected run pair, review the proposed images and the current draft. After approval, supply both 64-character digests from the matching preview. This path uses the saved profile in a headless browser. The ordinary `mise run store:edge screenshots` command binds its own fresh preview automatically.

```powershell
mise run store:edge screenshots --apply --edge-run EDGE_RUN --artwork-run ARTWORK_RUN --reviewed REPORT_SHA256 --reviewed-draft DRAFT_SHA256
```

The layout with individually numbered inputs also supports `--apply` without a draft digest for ordinary replacements. If you supply a draft digest, it must match the current draft before any edit. The tool checks the original PNG bytes against the adopted sources. A missing source requires explicit `--reviewed REPORT_SHA256`. Keep the promotional tile and all changes outside the screenshots under separate review.

## Recover an interrupted update

If login or review fails in a visible session, the terminal asks you to inspect Chrome. The tool cancels pending browser actions and releases its navigation guard. Leave the terminal running while you inspect the open tabs. Close all windows of the dedicated Chrome profile when you are finished. The command then releases the profile lock and reports the failure. Closing a single tab or signing in again does not resume the interrupted task.

Keep the reports and dedicated profile intact. Use the read-only check to inspect the draft before retrying. The tool checks the release, uploader, draft fields and current image order against the saved checkpoints. An unexpected change requires inspection. Never delete the gallery or discard the checkpoint to force a retry.

- `VERIFIED` identifies a matching gallery. `SAVED` means one language was saved and reopened. `CHANGE_REQUIRED` and `REVIEW_REQUIRED` leave work outstanding.
- `AUTH_REQUIRED` can indicate an interrupted dashboard or a sign-in challenge. Check the active account and close extra tabs. If Microsoft requires a new sign-in, run `mise run store:edge login` or [inspect the draft interactively](#inspect-before-writing).
- `ACCESS_DENIED` means access was refused. If a headless request returned HTTP 403, run `mise run store:edge screenshots --preview --session`. A persistent denial needs separate account or service investigation.
- `CHECK_REQUIRED` means a prerequisite, identity, page control, save result or approval could not be confirmed. Stop and inspect the last confirmed language. Recheck after resolving the cause. Never automatically roll back another editor's changes.
- If the pending review ends or another edit appears, stop. After owner authorization, repeat the read-only checks immediately before the [single deployment approval](../docs/policies/releases.md#authorize-one-edge-submission). Verify the permissions, tile, descriptions and all other pending changes independently. The Microsoft endpoint submits the current draft and cannot lock it to a previous check.

The [package dashboard](../e2e/edge-portal.spec.ts) and [numbered inputs](../e2e/edge-page.spec.ts) tests exercise synthetic pages. A passing fixture cannot establish compatibility with the current live Partner Center. The gallery command has no certification step.
