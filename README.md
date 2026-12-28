<div align="center">
  <a href="https://github.com/Cirnouo/skindex-avatar-drawer"><img src="public/icons/icon-128.png" alt="Skindex Avatar Drawer" width="88" height="88" /></a>
  <h1>Skindex Avatar Drawer</h1>
  <p><b>Draw your Minecraft skin’s avatar in <a href="https://www.minecraftskins.com/avatar-maker/">Skindex Avatar Maker</a> with one click.</b></p>
  <p><b>English</b> · <a href=".github/README.zh-CN.md">简体中文</a> · <a href=".github/README.zh-TW.md">繁體中文</a> · <a href=".github/README.ja.md">日本語</a> · <a href=".github/README.ko.md">한국어</a> · <a href=".github/README.ru.md">Русский</a></p>
  <p>
    <a href="https://github.com/Cirnouo/skindex-avatar-drawer/releases"><img src="https://img.shields.io/github/v/release/Cirnouo/skindex-avatar-drawer?label=Release&amp;color=2EA44F" alt="Latest stable release" /></a>
    <a href="https://github.com/Cirnouo/skindex-avatar-drawer/releases"><img src="https://img.shields.io/github/downloads/Cirnouo/skindex-avatar-drawer/total?label=Downloads&amp;color=168AF5" alt="Total GitHub release asset downloads" /></a>
    <a href="https://codecov.io/gh/Cirnouo/skindex-avatar-drawer"><img src="https://img.shields.io/codecov/c/github/Cirnouo/skindex-avatar-drawer/main?logo=codecov&amp;logoColor=F01F7A" alt="Line coverage" title="Codecov · Line coverage" /></a>
    <a href="https://github.com/Cirnouo/skindex-avatar-drawer/actions/workflows/ci.yml?query=branch%3Amain+event%3Apush"><img src="https://img.shields.io/github/actions/workflow/status/Cirnouo/skindex-avatar-drawer/ci.yml?branch=main&amp;event=push&amp;label=CI&amp;logo=github&amp;logoColor=959da5" alt="CI status on main" /></a>
    <a href="https://github.com/Cirnouo/skindex-avatar-drawer/actions/workflows/codeql.yml?query=branch%3Amain+event%3Apush"><img src="https://github.com/Cirnouo/skindex-avatar-drawer/actions/workflows/codeql.yml/badge.svg?branch=main&amp;event=push" alt="CodeQL status on main" /></a>
    <a href="LICENSE"><img src="https://img.shields.io/badge/License-MIT-655783" alt="License: MIT" /></a>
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
    <a href="https://github.com/Cirnouo/skindex-avatar-drawer/releases/download/v0.1.3/skindex-avatar-drawer-v0.1.3-chromium.zip"><img src="docs/assets/en/install-chrome.svg" alt="Chrome · Download chromium.zip" width="248" /></a>
    <a href="https://microsoftedge.microsoft.com/addons/detail/djdcmbceckehpalfiikjhmpmgmaoindb"><img src="docs/assets/en/install-edge.svg" alt="Microsoft Edge · Get it from the store" width="248" /></a>
    <a href="https://github.com/Cirnouo/skindex-avatar-drawer/releases/download/v0.1.3/skindex-avatar-drawer-v0.1.3-firefox.zip"><img src="docs/assets/en/install-firefox.svg" alt="Firefox · Download firefox.zip" width="248" /></a>
  </p>
  <p><a href="#how-to-use">How to use</a> · <a href="docs/user-guide/README.md">User guide</a> · <a href="#build-from-source">Build</a></p>
</div>

## Features

- **Preview**  Choose or drop in a Minecraft skin to see its 8×8 avatar. Click the preview to try another skin.
- **One-click drawing**  Fill all 64 squares at once without picking colors by hand. You can still edit the result in Skindex.
- **Download a PNG**  Save the preview as a square PNG for a profile picture. Pixel edges stay sharp and transparent areas stay clear.
- **Languages**  English, 简体中文, 繁體中文, 日本語, 한국어 and Русский.

<a name="install-in-chrome"></a>

## Installation

For manual installation, extract the ZIP for your browser or [build from source](#build-from-source). Keep the folder containing `manifest.json`.

<table>
  <thead>
    <tr><th align="left">Browser</th><th align="left">Extension store</th><th align="left">Direct download</th></tr>
  </thead>
  <tbody>
    <tr>
      <td><a name="install-chrome"></a><b>Chrome</b> 148+</td>
      <td>Not listed</td>
      <td><a href="https://github.com/Cirnouo/skindex-avatar-drawer/releases/download/v0.1.3/skindex-avatar-drawer-v0.1.3-chromium.zip" title="skindex-avatar-drawer-v0.1.3-chromium.zip">chromium.zip</a></td>
    </tr>
    <tr>
      <td><a name="install-edge"></a><b>Microsoft Edge</b> 148+</td>
      <td><a href="https://microsoftedge.microsoft.com/addons/detail/djdcmbceckehpalfiikjhmpmgmaoindb">Microsoft Edge Add-ons</a></td>
      <td><a href="https://github.com/Cirnouo/skindex-avatar-drawer/releases/download/v0.1.3/skindex-avatar-drawer-v0.1.3-chromium.zip" title="skindex-avatar-drawer-v0.1.3-chromium.zip">chromium.zip</a></td>
    </tr>
    <tr>
      <td><a name="install-firefox"></a><b>Firefox</b> 140+</td>
      <td>Not listed</td>
      <td><a href="https://github.com/Cirnouo/skindex-avatar-drawer/releases/download/v0.1.3/skindex-avatar-drawer-v0.1.3-firefox.zip" title="skindex-avatar-drawer-v0.1.3-firefox.zip">firefox.zip</a></td>
    </tr>
  </tbody>
</table>

Firefox removes temporary add-ons when you restart the browser.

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
    <tr><th width="33%">Download a PNG (optional)</th><th width="33%">Draw on the canvas</th><th width="33%">Save on Skindex</th></tr>
  </thead>
  <tbody>
    <tr>
      <td valign="top">Click the download icon above the swap icon on the right of the preview. Choose a preset or click <b>Custom</b> and enter a side length in steps of 8, then click <b>Download PNG</b>. This leaves the canvas untouched.</td>
      <td valign="top">Click <b>Draw on canvas</b>. The avatar in the preview appears on the editor canvas.</td>
      <td valign="top">If there’s room, a reminder briefly appears on the page. Make any final edits, then click <b>Save</b> on the website.</td>
    </tr>
    <tr>
      <td align="center"><a href="docs/assets/en/download-light.webp#gh-light-mode-only"><img src="docs/assets/en/download-light.webp#gh-light-mode-only" alt="PNG download with size presets and a custom size stepper" width="100%" /></a><a href="docs/assets/en/download-dark.webp#gh-dark-mode-only"><img src="docs/assets/en/download-dark.webp#gh-dark-mode-only" alt="PNG download with size presets and a custom size stepper" width="100%" /></a></td>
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
  <a href="docs/specs/build-and-release.md"><img src="https://img.shields.io/badge/WebExtension-MV3-FF832B" alt="WebExtension · MV3" /></a>
  <a href="package.json"><img src="https://img.shields.io/badge/Node.js-26.15.1-5FA04E?logo=nodedotjs&amp;logoColor=87E475" alt="Node.js 26.15.1" /></a>
  <a href="package.json"><img src="https://img.shields.io/badge/pnpm-12.30.1-168AF5?logo=pnpm&amp;logoColor=73CDFF" alt="pnpm 12.30.1" /></a>
  <a href="package.json"><img src="https://img.shields.io/github/package-json/dependency-version/Cirnouo/skindex-avatar-drawer/dev/wxt?label=WXT&amp;color=04BE82&amp;logo=wxt&amp;logoColor=54F3B6" alt="WXT" /></a>
  <a href="https://mise.jdx.dev"><img src="https://mise-versions.jdx.dev/badge.svg" alt="mise" /></a>
</p>

Clone the repository and follow the [setup instructions](.github/CONTRIBUTING.md#prepare-a-checkout) for mise. Run these commands from the project root.

```sh
mise run setup
mise run build
```

The three verified ZIP files and their matching folders are in `.output/`. Load the unpacked folder for your browser.

<details>
<summary>Single-browser builds and verification</summary>

```sh
mise run build:chrome   # .output/chrome-mv3/
mise run build:edge     # .output/edge-mv3/
mise run build:firefox  # .output/firefox-mv3/
```

Run `mise run verify:package` to recheck all three packages without rebuilding.

</details>

## License

[MIT](LICENSE)
