# Changelog

All notable changes are recorded here using Keep a Changelog categories and Semantic Versioning.

## [Unreleased]

### Added

- Install Skindex Avatar Drawer from [Firefox Add-ons](https://addons.mozilla.org/en-US/firefox/addon/skindex-avatar-drawer/) on desktop Firefox 140 or later.

### Changed

- Bug reports now ask for your browser name and version and where you installed the extension.

## [0.1.6] - 2026-12-29

### Changed

- Outside Skindex Avatar Maker, the toolbar now shows a plain gray fox. You can still click it to open the extension.
- Dropping a file into the popup on another page briefly shakes the editor button and draws attention to the hint below it. Both animations respect your reduced motion preference.

### Fixed

- When the drop hint wraps, the blocked icon now sits beside the first line of text in all six languages.

## [0.1.5] - 2026-12-29

### Changed

- When you open the extension outside Skindex Avatar Maker, the popup now offers a button to open the editor in a new tab. Reopen the extension there to choose a skin and draw your avatar.
- Dragging a file over the popup on another page highlights the editor button without reading the file or opening a tab.

### Removed

- **Breaking change.** You can no longer download the preview as a PNG or choose an export size. You can still draw the avatar on the Skindex canvas and click Save on the website.

## [0.1.4] - 2026-12-28

### Added

- Download the preview as a square PNG without changing the Skindex canvas. The file name ends in `_avatar.png` and the image keeps sharp pixel edges and transparency.
- Choose one of five sizes or click Custom to enter a multiple of 8 from 8 to 2048 pixels. The default is 512 × 512.

## [0.1.3] - 2026-12-28

### Added

- The toolbar fox turns gray with a red and white minus sign outside Avatar Maker. Click it to open the popup and find the editor link.
- Firefox requests access to www.minecraftskins.com to switch the icon. If you revoke access, the original orange fox stays visible on every page.

### Changed

- The Draw button now animates as it switches between drawing, success and error messages.
- A successful draw launches five taller, fuller bursts of confetti. Both effects respect your reduced motion preference.

## [0.1.2] - 2026-12-27

### Added

- Use Avatar Drawer in Traditional Chinese. System default recognizes Traditional Chinese browser settings for Taiwan, Hong Kong and Macao.
- Switch languages in the same keyboard-accessible menu in Chrome, Edge and Firefox. Flags identify each language, including the one selected by System default.

### Changed

- Switch between a gold sun and a lavender moon as the new theme spreads from the top right. Both animations respect reduced motion.
- Hover over the avatar or its adjacent swap icon to see the same folder hint. Click either to choose a different skin.
- Chinese popup messages now omit the final full stop.
- Chrome and Edge share the Chromium ZIP. Firefox still has its own ZIP, and you can also install Avatar Drawer from Microsoft Edge Add-ons.

## [0.1.1] - 2026-12-26

### Fixed

- After you draw an avatar, the reminder now points to the Save link beside Cancel when space allows. You still choose when to save.
- Opening the extension outside Avatar Maker no longer highlights the editor link automatically. Press Tab to focus it.

## [0.1.0] - 2026-12-26

### Added

- Choose or drop a static 64 × 64 PNG Minecraft skin up to 5 MiB. Preview the face and its outer layer together as an 8 × 8 avatar.
- Draw the preview on the Skindex Avatar Maker canvas with one click. Continue editing or undo the change before you save.
- A short confetti animation confirms a successful draw. A temporary reminder points to Save when space permits. You always choose when to save on the website.
- Use the extension in English, Simplified Chinese, Japanese, Korean or Russian, with light, dark or system appearance.
- Download a separate package for Chrome 148+, Microsoft Edge 148+ or Firefox 140+. The Firefox ZIP is for temporary installation.

### Security

- Images are processed locally. The extension does not upload or retain your skin, request permanent site access or collect telemetry.
- Drawing checks the editor and verifies the result. If a write fails, the extension attempts to restore the previous canvas and history.
