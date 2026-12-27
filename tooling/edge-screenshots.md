# Updating the Edge gallery from Windows

Use the signed, reviewed checkout for the release. Install the pinned tools and frozen dependencies as described in [Contributing](../.github/CONTRIBUTING.md). The screenshot task runs locally when a maintainer or an authorized agent starts it. GitHub Actions never connects to the PC. Only the upload and certification jobs use the Microsoft API key.

## Prepare one dedicated session

Use a private Windows account with Google Chrome, GitHub CLI and the 1Password browser extension. The local GitHub identity must be able to read releases, Actions runs, pending environments and artifacts. Authenticate before running background tasks. Do not paste credentials into a command or chat.

Set `EDGE_STORE_PUBLISHER` in the interactive terminal to the public publisher display name, then run:

```powershell
mise run store:edge:login
```

This is the only command that opens a visible window. If necessary, install and unlock the official [1Password extension](https://support.1password.com/save-use-passkeys/) in that dedicated profile. Check the Microsoft sign-in origin, choose the intended passkey and approve it yourself. Open this product's English draft dashboard in that same tab. The login task waits for a matching Partner Center address for up to ten minutes and closes its window. It stores the public publisher name and a dashboard address without query parameters or fragments. The headless preflight independently checks the actual draft. Session lifetime and additional verification are controlled by Microsoft.

The directory `%LOCALAPPDATA%\SkindexAvatarDrawer-Edge` holds the dedicated profile, including sensitive session data. Keep it out of worktrees, sync folders, CI, artifacts and other users' sessions. Never copy your everyday Chrome profile or export cookies. A separate directory cannot isolate processes running as the same user. Run only reviewed code under a trusted account. The tool rejects linked profile roots and concurrent access. After an interrupted process, check that no task or dedicated browser still has the profile open before removing a stale `busy` file. To retire the profile, revoke the Microsoft session, close the dedicated browser and remove only the verified dedicated directory.

## Inspect before writing

Wait for [Release artwork](../.github/workflows/artwork.yml) to finish and [Edge store update](../.github/workflows/edge-update.yml) to be waiting at `edge-submit`. Keep all other editors out of the draft until the submission finishes.

```powershell
mise run store:edge:screenshots
```

The default is read-only. It selects one pending Edge upload and one successful automatic artwork run for the latest immutable stable release. To specify both IDs, including for a manual artwork recovery, use `mise run store:edge:screenshots -- --edge-run EDGE_ID --artwork-run ARTWORK_ID`. Use the same pair for each subsequent action. Never mix attempts. Absent, ambiguous, expired or inconsistent evidence stops the task.

The tool verifies the tag commit separately from the workflow commits. It checks the Edge upload receipt, run and pending environment, the release's Chromium asset ID and SHA-256, and the report and store artifact digests. All three downloaded ZIPs are bounded and checked in memory against closed file inventories. Use the [reviewed artwork record](readme/README.md#store-artwork) for that release. Review the 440×280 tile separately. Only the four 1280×800 screenshots in each of the six languages are eligible for replacement.

## Initialize the Traditional Chinese listing

Run the read-only gallery command with both run IDs first. It verifies the release, upload receipt, pending submission and all existing galleries before showing a plan. Review the exact [Traditional Chinese description](edge-listing.ts), the four full-resolution screenshots in slot order, the two run IDs and the current draft. Only the missing description and empty screenshot slots in this listing can be initialized. The other five galleries follow their normal reviewed replacement rules in the same run.

- `MISSING` requires one explicit Add Chinese (Traditional) button. No generic language picker or copy command is used.
- `EMPTY` and `PARTIAL` require a named Description field and exactly four numbered inputs. Every occupied slot must match the corresponding image. The tool stops on unexpected text, images, product, languages or layout.
- The report digest covers the images. The separate draft digest binds the reviewed description, release, upload, runs, publisher, fields and ordered slots. Neither replaces the owner's approval. The tool only prints the proposed text and digests, never the observed listing text.

After explicit approval for these changes, substitute the reviewed values in this command.

```powershell
mise run store:edge:screenshots -- --edge-run EDGE_RUN --artwork-run ARTWORK_RUN --apply --initialize-zh-tw --reviewed REPORT_SHA256 --reviewed-draft DRAFT_SHA256
```

A stale digest stops the operation. A partially completed save requires fresh inspection and approval for the remaining changes. Once initialized, use the ordinary gallery command for future releases. Recheck the saved description and all six galleries before requesting separate submission approval. No command here publishes the draft. If a control differs from the offline fixture, leave the draft for manual review.

## Apply and recheck

Obtain the owner's approval for the draft changes. Where an adopted source exists, a replacement must match the expected prior screenshot or already have the desired bytes. For a first update or missing source, inspect the original artwork and all proposed replacements separately. After explicit confirmation pass the exact 64-character report digest printed by preflight as `--reviewed REPORT_SHA256`. It identifies the report from that attempt. A flag cannot establish that a human reviewed it.

```powershell
mise run store:edge:screenshots --apply
mise run store:edge:screenshots
```

If your mise version consumes option-like arguments, use the explicit separator, for example `mise run store:edge:screenshots -- --apply --reviewed REPORT_SHA256`.

The background task uses a headless browser. It never opens a native file chooser, sends desktop input, starts login, switches to a visible browser or approves a deployment. It checks the product GUID, publisher, version and editable state. It preflights all languages before writing. Only individually addressable file inputs for the original four slots and a draft Save control are supported. An unfamiliar layout, translated controls, a missing original PNG or a transcoded thumbnail requires review. Never delete an entire gallery or use Duplicate across languages.

Each changed language is saved separately and reopened. A final read-only pass checks all six languages. `VERIFIED` means the saved gallery matched. `SAVED` identifies an individual language saved and reread. `CHANGE_REQUIRED` and `REVIEW_REQUIRED` leave work outstanding. A successful command alone does not authorize submission.

- `AUTH_REQUIRED` means the maintainer must renew the session at a convenient time. No automatic login follows.
- `CHECK_REQUIRED` means a prerequisite, identity, page control, save result or approval could not be confirmed. Stop and inspect the last confirmed language. Do not blindly retry a write. Run the read-only command again after resolving the cause. Already matching images are skipped. Never automatically roll back another editor's changes.
- If the pending review ends or another edit appears, stop. After owner authorization, repeat the read-only checks immediately before the [single deployment approval](../docs/policies/releases.md#authorize-one-edge-submission). Verify the permissions, tile, descriptions and all other pending changes independently. The Microsoft endpoint submits the current draft and cannot lock it to a previous check.

[Offline browser cases](../e2e/edge-page.spec.ts) exercise synthetic pages. A passing fixture cannot establish compatibility with the current live Partner Center. Keep real account checks, store writes and final certification under separate owner authorization.
