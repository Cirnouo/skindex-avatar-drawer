<div align="center">
  <a href="https://github.com/Cirnouo/skindex-avatar-drawer"><img src="public/icons/icon-128.png" alt="Skindex Avatar Drawer" width="88" height="88" /></a>
  <h1>Skindex Avatar Drawer</h1>
  <p><b>Draw your Minecraft skin’s avatar in <a href="https://www.minecraftskins.com/avatar-maker/">Skindex Avatar Maker</a> with one click.</b></p>
  <p><b>English</b> · <a href=".github/README.zh-CN.md">简体中文</a> · <a href=".github/README.ja.md">日本語</a> · <a href=".github/README.ko.md">한국어</a> · <a href=".github/README.ru.md">Русский</a></p>
  <p>
    <a href="https://github.com/Cirnouo/skindex-avatar-drawer/releases"><img src="https://img.shields.io/badge/Release-Unreleased-4f6279" alt="No public release yet" /></a>
    <a href="https://github.com/Cirnouo/skindex-avatar-drawer/releases"><img src="https://img.shields.io/badge/Downloads-0-30648a" alt="0 GitHub release asset downloads" /></a>
    <a href="tooling/readme/README.md#readme-badges"><img src="https://img.shields.io/badge/codecov-91.76%25-brightgreen?logo=codecov&amp;logoColor=F01F7A" alt="Line coverage 91.76%" title="Vitest V8 · Line coverage 91.76%" /></a>
    <a href="https://github.com/Cirnouo/skindex-avatar-drawer/actions/workflows/ci.yml?query=branch%3Amain+event%3Apush"><img src="https://img.shields.io/github/actions/workflow/status/Cirnouo/skindex-avatar-drawer/ci.yml?branch=main&amp;event=push&amp;label=CI&amp;logo=github&amp;logoColor=959da5" alt="CI status on main" /></a>
    <a href="LICENSE"><img src="https://img.shields.io/badge/License-MIT-655783" alt="MIT" /></a>
  </p>
  <a href="docs/assets/en/hero-light.webp#gh-light-mode-only">
    <picture>
      <source media="(max-width: 640px)" srcset="docs/assets/en/hero-narrow-light.webp#gh-light-mode-only" />
      <img src="docs/assets/en/hero-light.webp#gh-light-mode-only" width="100%" alt="Two Minecraft faces in the light and dark themes of Skindex Avatar Drawer" />
    </picture>
  </a>
  <a href="docs/assets/en/hero-dark.webp#gh-dark-mode-only">
    <picture>
      <source media="(max-width: 640px)" srcset="docs/assets/en/hero-narrow-dark.webp#gh-dark-mode-only" />
      <img src="docs/assets/en/hero-dark.webp#gh-dark-mode-only" width="100%" alt="Two Minecraft faces in the light and dark themes of Skindex Avatar Drawer" />
    </picture>
  </a>
  <p>
    <a href="#install-chrome"><img src="docs/assets/en/install-chrome.svg" alt="Chrome · Manual install" width="248" /></a>
    <a href="#install-edge"><img src="docs/assets/en/install-edge.svg" alt="Microsoft Edge · Manual install" width="248" /></a>
    <a href="#install-firefox"><img src="docs/assets/en/install-firefox.svg" alt="Firefox · Temporary install" width="248" /></a>
  </p>
  <p>Not yet in browser stores. Choose a browser for installation instructions.</p>
  <p><a href="#how-to-use">How to use</a> · <a href="docs/user-guide/README.md">User guide</a> · <a href="#build-from-source">Build</a></p>
</div>

## Features

- **Preview**  Choose or drop in a Minecraft skin to see its 8×8 avatar. Click the preview to try another skin.
- **One-click drawing**  Fill all 64 squares at once without picking colors by hand. You can still edit the result in Skindex.
- **Languages**  English, 简体中文, 日本語, 한국어 and Русский.

<a name="install-in-chrome"></a>

## Installation

[Build from source](#build-from-source) or extract the ZIP for your browser. Keep the unpacked folder in place.

<a name="install-chrome"></a>

### Chrome 148+

Open `chrome://extensions`, turn on **Developer mode**, then click **Load unpacked**. Select `.output/chrome-mv3/` or the extracted folder containing `manifest.json`.

<a name="install-edge"></a>

### Microsoft Edge 148+

Open `edge://extensions`, turn on **Developer mode** and click **Load unpacked**. Select `.output/edge-mv3/` or the extracted folder containing `manifest.json`.

<a name="install-firefox"></a>

### Firefox 140+

Open `about:debugging#/runtime/this-firefox`, click **Load Temporary Add-on** and select `manifest.json` inside `.output/firefox-mv3/` or the extracted folder. Load it again after restarting Firefox.

## How to use

<table>
  <thead>
    <tr><th width="33%">Open the editor</th><th width="33%">Choose a skin</th><th width="33%">Preview the avatar</th></tr>
  </thead>
  <tbody>
    <tr>
      <td valign="top">Sign in to Skindex and open <a href="https://www.minecraftskins.com/avatar-maker/">Avatar Maker</a>. On other pages, use the link in the popup.</td>
      <td valign="top">Click <b>Choose skin</b> or drop in a static 64×64 PNG skin up to 5 MiB.</td>
      <td valign="top">The popup shows the 8×8 avatar from your skin.</td>
    </tr>
    <tr>
      <td align="center"><a href="docs/assets/open-light.webp#gh-light-mode-only"><img src="docs/assets/open-light.webp#gh-light-mode-only" alt="Blank canvas in the simulated Skindex editor" width="100%" /></a><a href="docs/assets/open-dark.webp#gh-dark-mode-only"><img src="docs/assets/open-dark.webp#gh-dark-mode-only" alt="Blank canvas in the simulated Skindex editor" width="100%" /></a><br /><a href="docs/assets/en/link-light.webp#gh-light-mode-only"><img src="docs/assets/en/link-light.webp#gh-light-mode-only" alt="The popup links to Avatar Maker when opened on another page." width="100%" /></a><a href="docs/assets/en/link-dark.webp#gh-dark-mode-only"><img src="docs/assets/en/link-dark.webp#gh-dark-mode-only" alt="The popup links to Avatar Maker when opened on another page." width="100%" /></a></td>
      <td align="center"><a href="docs/assets/en/drop-light.webp#gh-light-mode-only" title="View the drop target"><img src="docs/assets/en/choose-light.webp#gh-light-mode-only" alt="A Minecraft skin file being dragged to the popup. Click to see the drop target." width="100%" /></a><a href="docs/assets/en/drop-dark.webp#gh-dark-mode-only" title="View the drop target"><img src="docs/assets/en/choose-dark.webp#gh-dark-mode-only" alt="A Minecraft skin file being dragged to the popup. Click to see the drop target." width="100%" /></a></td>
      <td align="center"><a href="docs/assets/en/preview-light.webp#gh-light-mode-only"><img src="docs/assets/en/preview-light.webp#gh-light-mode-only" alt="Full popup with an 8×8 avatar preview" width="100%" /></a><a href="docs/assets/en/preview-dark.webp#gh-dark-mode-only"><img src="docs/assets/en/preview-dark.webp#gh-dark-mode-only" alt="Full popup with an 8×8 avatar preview" width="100%" /></a></td>
    </tr>
  </tbody>
</table>

<table>
  <thead>
    <tr><th width="50%">Draw on the canvas</th><th width="50%">Save on Skindex</th></tr>
  </thead>
  <tbody>
    <tr>
      <td valign="top">Click <b>Draw on canvas</b>. The avatar in the preview appears on the editor canvas.</td>
      <td valign="top">If there’s room, a reminder briefly appears on the page. Make any final edits, then click <b>Save</b> on the website.</td>
    </tr>
    <tr>
      <td align="center"><a href="docs/assets/en/draw-light.webp#gh-light-mode-only"><img src="docs/assets/en/draw-light.webp#gh-light-mode-only" alt="The popup shows Drawn and the simulated editor shows the same avatar" width="100%" /></a><a href="docs/assets/en/draw-dark.webp#gh-dark-mode-only"><img src="docs/assets/en/draw-dark.webp#gh-dark-mode-only" alt="The popup shows Drawn and the simulated editor shows the same avatar" width="100%" /></a></td>
      <td align="center"><a href="docs/assets/en/save-light.webp#gh-light-mode-only"><img src="docs/assets/en/save-light.webp#gh-light-mode-only" alt="The drawn avatar and the reminder to click Save above the button" width="100%" /></a><a href="docs/assets/en/save-dark.webp#gh-dark-mode-only"><img src="docs/assets/en/save-dark.webp#gh-dark-mode-only" alt="The drawn avatar and the reminder to click Save above the button" width="100%" /></a></td>
    </tr>
  </tbody>
</table>

<sub>The screenshots show a simulated Skindex editor. The extension drew the avatars on its canvas.</sub>

## Further reading

[User guide](docs/user-guide/README.md) · [Troubleshooting](docs/user-guide/README.md#recover-from-a-problem) · [Support](.github/SUPPORT.md) · [Privacy and permissions](docs/policies/security-and-privacy.md) · [Changelog](CHANGELOG.md)

## Build from source

<p>
  <a href="docs/specs/build-and-release.md"><img src="https://img.shields.io/badge/WebExtension-MV3-a6491d" alt="WebExtension · MV3" /></a>
  <a href="mise.toml"><img src="https://img.shields.io/badge/Node.js-26.15.1-3b7244" alt="Node.js 26.15.1" /></a>
  <a href="package.json"><img src="https://img.shields.io/badge/pnpm-12.30.1-935d10" alt="pnpm 12.30.1" /></a>
  <a href="package.json"><img src="https://img.shields.io/badge/WXT-0.21.5-247362" alt="WXT 0.21.5" /></a>
</p>

Clone the repository and follow the [setup instructions](.github/CONTRIBUTING.md#prepare-a-checkout) for mise. Run these commands from the project root.

```sh
mise run setup
mise run build
```

The three verified ZIP files and their matching folders are in `.output/`. Follow the [installation steps](#installation) for your browser.

To build one browser, run `mise run build:chrome`, `mise run build:edge` or `mise run build:firefox`. Run `mise run verify:package` to recheck all three packages without rebuilding.

## License

Released under the [MIT License](LICENSE).

> This project is independent and unaffiliated with Minecraft or Skindex.
