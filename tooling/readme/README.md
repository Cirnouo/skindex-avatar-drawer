# Render README images

Follow [checkout setup](../../.github/CONTRIBUTING.md#prepare-a-checkout) and [install Playwright Chromium](../../.github/CONTRIBUTING.md#when-to-install-chromium) once. Use a system with fonts for English, Simplified Chinese, Japanese, Korean and Russian. From the repository root, choose a command.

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

- Each language has light and dark posters. At up to 640 CSS pixels, the README selects the 1160×756 `hero-narrow` variant. It keeps both windows at the same scale and reduces the side margins of the 1800×756 desktop layout. The first step shows the blank editor and the popup's shortcut from other pages. Capture the shortcut with the link unfocused, without changing the extension's keyboard styles.
- The `choose`, `drop` and `preview` illustrations preserve the captured popup at 2× resolution. The popup keeps its 396 CSS pixel width, rounded outline and soft shadow. In `choose`, a 144-pixel skin thumbnail overlaps the right edge by 78 pixels and extends 66 pixels beyond it. Keep the surrounding area transparent and draw the pointer and arrow over the outline. The `drop` and `preview` frames retain equal 10-pixel margins. Click the illustration to see the corresponding `drop` view. The localized drop prompt appears in response to real extension event handlers receiving a simulated file drag. The renderer releases the same file and captures the resulting `preview`. The header uses the existing extension icon.
- [The editor illustration](editor.ts) applies [presentation styles](editor.css) only to the isolated browser fixture. It uses the project's existing Skindex logo and sample controls. Only the blank editor is shared across languages.
- The Draw illustration places the 237-pixel-wide success popup 15 pixels from the right edge and 79 pixels from the top. The fixture hides the reminder while this popup is visible. The renderer requests reduced motion to keep confetti out of the screenshot. It compares all 200×200 canvas pixels with the corresponding 8×8 preview blocks. For the Save illustration, it removes the popup and hovers over the fixture’s Save control without clicking. It verifies that the live reminder is in the correct language and points to Save before capturing each locale and theme. No live page, account or browser toolbar appears in the images.

## Installation links

The Edge button links to the [published listing](https://microsoftedge.microsoft.com/addons/detail/djdcmbceckehpalfiikjhmpmgmaoindb). Chrome and Firefox download the matching ZIP directly. Keep the three row anchors, browser minimums, source build links and store availability aligned across the five overviews. Use the stable release’s exact versioned download URLs in the badges and the third column. Keep the filename labels short. Refresh these links with the artwork after each publication. Starting with v0.1.2, label both Chromium downloads `chromium.zip` and point them to the same asset. Keep historical links working until the replacement assets are public. The [localized button generator](install.ts) uses the browser application icons from the Windows distributions of Chrome, Microsoft Edge and Mozilla Firefox. These marks identify their respective browsers and stay out of the extension packages.

Use a matching GitHub theme fragment on each outer link, picture source and image. The two theme-specific links for the Choose step each open the matching drop image.

## README badges

All five overviews use [Shields.io static badges](https://shields.io/badges/static-badge) for line coverage, the license, MV3, Node.js and pnpm. The WXT badge reads the development dependency from the default branch so that Dependabot updates keep the displayed version current. Use green for the release, orange for the manifest, blue for downloads and pnpm, leaf green for Node.js and emerald green for WXT. Keep the Codecov and GitHub status colors. Link the two-part License / MIT badge and the standalone MIT text in the final license section to the same file. Only the documentation links to Shields.io. The renderer, tests and extension work offline. Keep the build labels and their alt text aligned with [package.json](../../package.json) and the manifest.

The line coverage badge displays a snapshot from Vitest with V8. It uses the Codecov logo for styling. No coverage data is sent to Codecov. Run `mise run test:coverage` and use the **All files** value in **% Lines**. The current report covers 1,297 of 1,454 lines (89.2%). When refreshing it, update the badge URL, each translated alt text and title, this count and the [overview check](overviews.test.ts) together. The badge links back to this section.

The [Shields.io CI badge](https://shields.io/badges/git-hub-actions-workflow-status) and [native GitHub CodeQL badge](https://docs.github.com/en/actions/how-tos/monitor-workflows/add-a-status-badge) track pushes to the main branch. Link each badge to its corresponding [CI runs](https://github.com/Cirnouo/skindex-avatar-drawer/actions/workflows/ci.yml?query=branch%3Amain+event%3Apush) or [CodeQL runs](https://github.com/Cirnouo/skindex-avatar-drawer/actions/workflows/codeql.yml?query=branch%3Amain+event%3Apush). The CI Quality job logs the coverage table.

All five READMEs use Shields.io for the [latest release](https://img.shields.io/github/v/release/Cirnouo/skindex-avatar-drawer?label=Release&color=2EA44F) and [total asset downloads](https://img.shields.io/github/downloads/Cirnouo/skindex-avatar-drawer/total?label=Downloads&color=168AF5). The download total counts requests for each release asset, including the checksum file. One person can download several assets or the same file repeatedly. Drafts do not appear in the public data. Keep the localized alt text and [overview assertions](overviews.test.ts) in sync.

## Store artwork

Run `mise run tools:store` from the root of the release checkout with the same Chromium and fonts as above. It rebuilds the isolated extension and runs `tools:readme --stage` first. The capture verifies the popup version before rendering. [Store artwork](store.ts) uses only these fresh staged images and the project icon. It leaves the tracked README images unchanged.

Review the four 1280×800 PNG files per language in `.reports/store/{en,zh-CN,ja,ko,ru}/` in filename order. Check the drawing, skin selection, preview and manual save reminder against the matching release. The shared 440×280 promotional tile is `.reports/store/tile-440x280.png`. Repeating the command on the same machine should report zero changes. Generated files stay outside the extension packages. Uploading them to a store requires separate authorization.

## Release artwork workflow

Publishing a stable, immutable GitHub Release triggers [Release artwork](../../.github/workflows/artwork.yml). Publish the reviewed draft as a maintainer. GitHub suppresses most follow-up events caused by the repository's own `GITHUB_TOKEN`. For recovery, dispatch the workflow from `main` with the exact published tag. Releases through v0.1.1 predate `tools:store` and require the original local rendering process.

The job verifies the tag, commit and package version before capturing the isolated extension. Download the matching `readme-`, `store-` and `downloads-` artifacts from the same run within 30 days. Each name includes the tag, commit, run ID and attempt. Check both themes and all five languages. Review README replacements in a separate signed documentation PR. Upload store screenshots in Partner Center before submitting the version. The workflow has read-only repository access and cannot change a release, a branch or a store listing.

The `downloads-` artifact contains the five overviews at their repository paths and `README.patch`. The generator reads the published release metadata, checks the versioned Chromium and Firefox assets and preserves store links. It updates the two download badges and the three direct download cells in each language. For an offline rehearsal, pass the saved release JSON to `mise run tools:readme:downloads RELEASE.json` in a clean checkout at the published tag with no existing `.reports/downloads/`.

Review the patch against the newest stable release. From a clean documentation branch, run `git apply --check PATH/README.patch`, then `git apply PATH/README.patch`. If the check fails or a newer release exists, reconcile the current overviews before applying any changes. Review all five languages alongside the new artwork, check the ZIP links and submit the changes in the same locally signed documentation PR. A workflow run never commits the files.

## Review and recovery

Compare all five languages at desktop and phone widths in both themes. Check the control labels, avatar edges, font coverage and the overlap of the two windows. Font and Chromium versions can affect pixels. A second run on the same setup should report zero changes. Review the diff before committing. The separate [guide screenshots](../../e2e/README.md#guide-screenshots) keep their own capture procedure.

A capture or encoding failure stops the update. For a file lock or disk error, close the locking application or free space before retrying. If rollback reports an error, keep the indicated backup directory until the previous files have been recovered. Never redirect the output through a symlink or junction.
