# Render README images

Follow [checkout setup](../../.github/CONTRIBUTING.md#prepare-a-checkout) and [install Playwright Chromium](../../.github/CONTRIBUTING.md#when-to-install-chromium) once. Use a system with fonts for English, Simplified and Traditional Chinese, Japanese, Korean and Russian. To match the Linux workflows, use Ubuntu 24.04 with `fonts-noto-core` and `fonts-noto-cjk`. From the repository root, choose a command.

| Command                         | Destination                                                                         |
| ------------------------------- | ----------------------------------------------------------------------------------- |
| `mise run tools:readme --stage` | Preview a complete set in `.reports/readme/` without touching the published images. |
| `mise run tools:readme`         | Refresh the managed files in `docs/assets/`.                                        |

The renderer builds the [isolated extension](../../e2e/README.md) and runs offline. It opens a new Chromium profile per language and theme. The editor is a local fixture. The two original 64×64 PNG files in [fixtures](fixtures/) are documentation inputs only. They stay out of the extension package.

| Popup | File dropped into the real popup |
| ----- | -------------------------------- |
| Light | `c56d661e26165613.png`           |
| Dark  | `9893a943f29dc874.png`           |

The samples illustrate two different skins. Changing the theme in the extension preserves the selected skin. The renderer checks the language, controls, preview pixels and unchanged editor state before clicking Draw in the offline fixture. It verifies one canvas write, one history entry and no Save or upload. The pixel check expects opaque base faces and fully transparent or opaque overlay pixels with at least one visible change.

## Output and review

[Capture](capture.ts) supplies the controls and pixels. [Artwork](artwork.ts) lays out the images and [the renderer](render.ts) encodes and decodes them before [updating the managed files](assets.ts).

- Each language has light and dark posters. At up to 640 CSS pixels, the README selects the 1160×756 `hero-narrow` variant. It keeps both windows at the same scale and reduces the side margins of the 1800×756 desktop layout.
- The five steps use two rows. The first shows the editor, skin selection and preview. The second shows drawing and saving. The `choose`, `drop` and `preview` illustrations show the full 396 CSS pixel popup at 2× resolution with a rounded outline and soft shadow.
- In `choose`, a 144-pixel skin thumbnail overlaps the right edge by 78 pixels and extends 66 pixels beyond it. Keep the surrounding area transparent and draw the pointer and arrow over the outline. The other two frames retain equal 10-pixel margins. Click the `choose` illustration to see the corresponding `drop` view. The localized drop prompt appears in response to real extension event handlers receiving a simulated file drag. The renderer releases the same file and captures the resulting `preview`.
- [The editor illustration](editor.ts) applies [presentation styles](editor.css) only to the isolated browser fixture. The first step places the blank editor inside a simulated Chrome window shared by all languages. In both themes, check that the arrow and cursor point to the pinned fox icon beside the address bar at README column width. The Draw and Save images use the editor alone.
- The Draw illustration places the 237-pixel-wide success popup 15 pixels from the right edge and 79 pixels from the top. The fixture hides the reminder while this popup is visible. The renderer requests reduced motion to keep confetti out of the screenshot. It compares all 200×200 canvas pixels with the corresponding 8×8 preview blocks. For the Save illustration, it removes the popup and hovers over the fixture’s Save control without clicking. It verifies that the live reminder is in the correct language and points to Save before capturing each locale and theme. No live page, account or browser toolbar appears in the images.

## Check the Save reminder

Run `mise run test:focus --browser e2e/extension.spec.ts -g "release artwork"` to check the Russian reminder in both themes. [Browser E2E](../../.github/workflows/ci.yml) includes these cases in the existing Chromium suite. The tests check the system font first, then expand the reminder to its maximum width and check the arrow again. Only the test changes the width.

The 592×392 editor leaves room for the widest reminder between the canvas and the right edge. If you see the canvas message in a capture, check the canvas, reminder and Save bounds in [the fixture](editor.css). The extension falls back to the canvas when pointing at Save would cover the drawing. Keep that fallback intact. After a layout change, run `mise run tools:store` and inspect the [full gallery](#store-artwork) and both themes in all six languages.

## Installation links

The Edge button links to the [published listing](https://microsoftedge.microsoft.com/addons/detail/djdcmbceckehpalfiikjhmpmgmaoindb). Chrome and Firefox download the matching ZIP directly. Keep the three row anchors, browser minimums, source build links and store availability aligned across the six overviews. Use the stable release’s exact versioned download URLs in the badges and the third column. Keep the filename labels short. Refresh these links with the artwork after each publication. Starting with v0.1.2, label both Chromium downloads `chromium.zip` and point them to the same asset. Keep historical links working until the replacement assets are public. The [localized button generator](install.ts) uses the browser application icons from the Windows distributions of Chrome, Microsoft Edge and Mozilla Firefox. These marks identify their respective browsers and stay out of the extension packages.

Use a matching GitHub theme fragment on each outer link, picture source and image. The two theme-specific links for the Choose step each open the matching drop image.

## README badges

All six overviews use [Shields.io static badges](https://shields.io/badges/static-badge) for the license, MV3, Node.js and pnpm. The WXT badge reads the development dependency from the default branch so that Dependabot updates keep the displayed version current. Use green for the release, orange for the manifest, blue for downloads and pnpm, leaf green for Node.js and emerald green for WXT. Keep the Codecov and GitHub status colors. Link the two-part License / MIT badge and the standalone MIT text in the final license section to the same file. Only the documentation links to Shields.io. The renderer, tests and extension work offline. Keep the build labels and their alt text aligned with [package.json](../../package.json) and the manifest.

The [live Shields.io badge](https://shields.io/badges/codecov-with-branch) links to [Codecov](https://codecov.io/gh/Cirnouo/skindex-avatar-drawer) and tracks `main`. After a successful main push, the [coverage workflow](../../.github/workflows/coverage.yml) uploads the Vitest V8 LCOV report from the same CI attempt. Codecov processes the report and Shields.io caches the result. To investigate a stale badge, compare the uploaded commit with the latest successful main CI run. Run `mise run test:coverage` to inspect line counts locally. Keep percentages out of the six overviews and their translated labels.

The [Shields.io CI badge](https://shields.io/badges/git-hub-actions-workflow-status) and [native GitHub CodeQL badge](https://docs.github.com/en/actions/how-tos/monitor-workflows/add-a-status-badge) track pushes to the main branch. Link each badge to its corresponding [CI runs](https://github.com/Cirnouo/skindex-avatar-drawer/actions/workflows/ci.yml?query=branch%3Amain+event%3Apush) or [CodeQL runs](https://github.com/Cirnouo/skindex-avatar-drawer/actions/workflows/codeql.yml?query=branch%3Amain+event%3Apush). The CI Quality job logs the coverage table.

All six READMEs use Shields.io for the [latest release](https://img.shields.io/github/v/release/Cirnouo/skindex-avatar-drawer?label=Release&color=2EA44F) and [total asset downloads](https://img.shields.io/github/downloads/Cirnouo/skindex-avatar-drawer/total?label=Downloads&color=168AF5). The download total counts requests for each release asset, including the checksum file. One person can download several assets or the same file repeatedly. Drafts do not appear in the public data. Keep the localized alt text and [overview assertions](overviews.test.ts) in sync.

## Store artwork

Run `mise run tools:store` from the root of the release checkout with the same Chromium and fonts as above. It rebuilds the isolated extension and runs `tools:readme --stage` first. [Capture](capture.ts) checks the real version text and its visibility inside the popup. [Store artwork](store.ts) uses only these fresh staged images and the project icon. It leaves the tracked README images unchanged.

Each locale has four screenshots in the existing `store-` artifact. Pair them with the [localized listing copy](store-copy.md) for Chrome Web Store, Microsoft Edge Add-ons and Firefox Add-ons. The [Edge gallery tool](../edge-screenshots.md) updates existing four- or five-image galleries to the same four screenshots.

Review the four 1280×800 PNG files per language in `.reports/store/{en,zh-CN,zh-TW,ja,ko,ru}/` in filename order. Check the version under the popup title in screenshots 1–3. The fourth screenshot shows the manual Save reminder. The shared 440×280 promotional tile is `.reports/store/tile-440x280.png`. Check all 25 files because fonts and Chromium can also change the pixels. Generated files stay outside the extension packages. Uploading them to a store requires separate authorization.

The renderer prints how many local PNGs it replaced. Repeating a render on the same machine should replace zero files. The [comparison](store-manifest.ts) in `.reports/store-report/manifest.json` and `summary.md` uses the [reviewed store record](../../docs/evidences/store-artwork.json) instead. An identical rerun keeps the same comparison until that record changes.

| Status       | What to check                                                                                                                                                                       |
| ------------ | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `unverified` | No confirmed source exists for this slot. On first use, compare each image with the current listing and have the maintainer select replacements. Leave unresolved slots unverified. |
| `changed`    | The source PNG bytes differ. Review the image and confirm that the listing still matches the recorded source before replacing it.                                                   |
| `unchanged`  | The source PNG matches the recorded SHA-256. Keep the existing image unless the listing has changed independently.                                                                  |

## Release artwork workflow

Publishing a stable, immutable GitHub Release triggers [Release artwork](../../.github/workflows/artwork.yml). Publish the reviewed draft as a maintainer. GitHub suppresses most follow-up events caused by the repository's own `GITHUB_TOKEN`. For recovery, dispatch the workflow from `main` with the exact published tag. Both paths render the tag's checkout. A later fixture fix on `main` therefore applies only to releases that include it. Releases through v0.1.1 predate `tools:store` and require the original local rendering process.

The job verifies the release ID, tag, commit and package version before capturing the isolated extension. Download the matching `readme-`, `store-`, `downloads-` and `store-report-` artifacts from the same successful attempt within 30 days. Each name includes the tag, commit, run ID and attempt. Check both themes and all six languages. Review README replacements in a separate signed documentation PR. Review any authorized store changes before submitting the version. The workflow has read-only repository access and cannot change a release, a branch or a store listing.

After the store upload, `mise run tools:store:report` checks the staged PNGs again, writes the job summary and records the release and upload identifiers in `manifest.json`. This Actions step runs without another capture. The report archive contains only that manifest and `summary.md`. Check the exact `store-` artifact ID and archive SHA-256 against `artifactId` and `artifactSha256`, then check each extracted PNG against its own `sha256`. A local render lacks the upload receipt. If the evidence is incomplete, recover the workflow and review its new attempt as a unit.

The `downloads-` artifact contains the six overviews at their repository paths and `README.patch`. The generator reads the published release metadata, checks the versioned Chromium and Firefox assets and preserves store links. It updates the two download badges and the three direct download cells in each language. For an offline rehearsal, pass the saved release JSON to `mise run tools:readme:downloads RELEASE.json` in a clean checkout at the published tag with no existing `.reports/downloads/`.

For a manual update, review the patch against the newest stable release. From a clean documentation branch, run `git apply --check PATH/README.patch`, then `git apply PATH/README.patch`. If the check fails or a newer release exists, reconcile the current overviews before applying any changes. Review all six languages alongside the new artwork, check the ZIP links and submit the changes in the same locally signed documentation PR. Release artwork itself never commits the files. The optional [publishing workflow](#publish-a-signed-readme-pr) handles automated PRs.

## Check the published README

[Check release README](../../.github/workflows/readme-follow-up.yml) runs separately after Release artwork and Edge store update finish, and when a README or its images change on `main`. You can also dispatch it from `main`. It reads the latest stable release, verifies all five download links per language and compares every managed image with the matching Release artwork ZIP. A successful Edge submission for the same tag is reported separately. Store approval and the images adopted by the store require their own evidence.

Run `mise run tools:readme:check` from the checkout to review using an authenticated GitHub CLI with read access to contents and Actions. Exit 0 means the links and artwork match. Exit 1 identifies pending changes. Exit 2 means verification is incomplete. The Actions report annotates pending work with a warning while the signed documentation PR is being prepared. It fails on incomplete evidence. It cannot modify the repository, release or store.

Read the job summary for the affected pages and image paths. Follow the signed PR procedure above using the same attempt for both artifacts. If the artwork is unavailable or expired, run Release artwork again from `main` with the latest stable tag and review that attempt. Merging the documentation changes triggers another comparison. Check the summary for matching links and images before closing out the release.

## Publish a signed README PR

[Publish release README](../../.github/workflows/readme-release-pr.yml) has writes disabled by default. When enabled, a successful publication run of Release artwork in this repository starts an update. A maintainer can also [select the original run](#recheck-an-existing-release) from main. The workflow reads the latest stable GitHub release and the two matching ZIPs from that exact run and attempt. It checks their digests and file inventories. It reconstructs the six download link updates on the trusted main checkout and requires byte-for-byte agreement with the staged pages. It never applies an artifact patch or runs downloaded code. It accepts changed WebP images from the managed inventory. Unexpected changes to installation badges or other page content require manual review.

The job compares each proposed image replacement with the original Git blob at the release tag. If a maintainer has since changed the file on main, it keeps the maintainer's version and stops for review. Files that match the new artwork already need no update.

The dedicated GitHub App creates a new `docs/readme-vX-Y-Z` branch at the checked main commit. It uses [createCommitOnBranch](https://docs.github.com/en/graphql/reference/commits#createcommitonbranch) and checks the GitHub signature, bot identity, unique parent and every changed Git blob before opening a PR. The commit and PR title follow `docs(i18n): refresh six README downloads and artwork for vX.Y.Z`. The squash subject includes the assigned PR number. A manual change still requires a local SSH signature. Identical files need no PR. A name collision stops the update without overwriting the branch.

The job waits up to 90 polls, 20 seconds apart, for the three PR workflows and their six required checks. It verifies the browser artifacts against the tested merge commit, checks the release, main and PR again and requests one squash merge with the verified head SHA. The existing main ruleset stays in force. After the merge, check main CI and the separate [README comparison](#check-the-published-readme).

If the job stops or the merge response is uncertain, inspect the run, branch, PR and main history before acting. Never retry a write solely because its response was lost. Leave changed or unsigned commits for review. Resolve a stale base or a conflicting edit in a locally SSH-signed documentation PR using the [release artwork procedure](#release-artwork-workflow). Rebuilding artwork manually does not start a new publishing job.

### Recheck an existing release

From Actions, run **Publish release README** on `main` with the latest stable tag, its original Release artwork run ID and the successful attempt number. Start with **preview**. This separate, read-only job lists the planned files, commit subject and overlapping PR numbers in the job summary. It uses no deployment environment or App credentials. The repository switch can stay off. Inspect the list alongside the release artifacts.

An automatic run stops if another open PR from this repository to main touches any planned file. A maintainer can explicitly authorize **publish** to replace an earlier update when every overlapping file is a modification with identical content. The job checks for conflicts again before merging. It leaves the earlier PR and branch intact. Confirm the new main checks before closing any superseded PR.

After authorization and [App setup](../../docs/policies/repository-governance.md#release-readme-automation), select **publish** with the same inputs to create and merge the PR. This operation requires `README_AUTO_PR=true`. It checks the inputs again against the latest release and current main. Both modes require a release-triggered source run. They do not republish a release or start an Edge upload.

## Record adopted artwork

1. Confirm which images the store actually adopted. Keep the original source PNGs and matching release report for recovery. A generated image, draft save or submission alone does not establish adoption. The store can re-encode an image, so a hash of served bytes may differ from the source.
2. In a separate documentation PR, copy the matching report's `manifest.json` object into the `sources` array of the [store record](../../docs/evidences/store-artwork.json). Keep only confirmed rows in its `files` array. Preserve the release, tag commit, run, attempt and artifact fields together. Each row keeps its locale, slot, relative path, dimensions and source SHA-256. The optional historical `status` has no bearing on the next comparison. The tile has a null locale and slot and requires separate review.
3. For a partial rollout, remove only those same slots from older groups. Keep other slots with their original source and remove empty groups. Never duplicate a slot or carry forward a source you can no longer verify. Run `mise run test:focus --unit tooling/readme/store-manifest.test.ts`, inspect the next comparison and sign the documentation commit locally with SSH. A rerun at an old tag still uses that tag's record.
4. If an adoption record was mistaken, correct only the affected rows in a reviewed follow-up. To restore earlier artwork, verify the saved PNGs against the earlier report and obtain authorization for the store update. Record the earlier source again only after confirming the restoration. If the source is uncertain, omit its row until verified.

## Review and recovery

Compare all six languages at desktop and phone widths in both themes. Check the control labels, avatar edges, font coverage and the overlap of the two windows. Font and Chromium versions can affect pixels. A second run on the same setup should report zero changes. Review the diff before committing. The separate [guide screenshots](../../e2e/README.md#guide-screenshots) keep their own capture procedure.

A capture or encoding failure stops the update. For a file lock or disk error, close the locking application or free space before retrying. If rollback reports an error, keep the indicated backup directory until the previous files have been recovered. Never redirect the output through a symlink or junction.
