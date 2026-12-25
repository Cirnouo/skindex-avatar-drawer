# Skindex Avatar Drawer

**English** · [简体中文](docs/README.zh-CN.md) · [User guide](docs/user-guide/README.md) · [Support](.github/SUPPORT.md)

Preview the face from a Minecraft skin in Chrome, then draw it in [Skindex Avatar Maker](https://www.minecraftskins.com/avatar-maker/). **Your PNG stays on your device.** You choose when to draw and whether to save on the website.

## Install in Chrome

Use **Chrome 148 or newer**. Extract the supplied Chrome ZIP into a folder you can keep, or use the unpacked `chrome-mv3` directory. Open `chrome://extensions`, turn on **Developer mode**, select **Load unpacked** and choose the folder containing `manifest.json`. Pin the extension for easy access.

## Draw your avatar

1. Open [Skindex Avatar Maker](https://www.minecraftskins.com/avatar-maker/) and click the extension’s toolbar icon. From any other page, click the editor link in the popup, then click the fox again in the new tab.
2. Choose or drop **one static 64×64 PNG skin up to 5 MiB**. Check the enlarged 8×8 preview. It combines the face and overlay. The checkerboard shows transparent pixels.
3. Choose **Draw on canvas** to update the editor and its history. Inspect the result on the page.
4. Only if you want to save or upload the result, click the website’s own **Save** button. The extension never clicks it.

[See the illustrated walkthrough](docs/user-guide/README.md#preview-the-face) for keyboard controls, changing skins and recovery.

## Language and appearance

Use the round controls at the top right to change the theme or language without losing the preview. On first use the extension remembers the system theme. The sun indicates light mode and the moon indicates dark mode. Click once to switch and save the new theme. Language follows the Chrome interface by default. You can choose Simplified Chinese, English, Japanese, Korean or Russian.

## Privacy and permissions

Chrome grants `activeTab` for temporary access after you click the toolbar icon, `scripting` for the draw operation and `storage` for language and theme. Chrome may sync those two settings. The extension makes no network requests, collects no analytics and never stores or uploads the image. The website handles its own Save action.

## If something goes wrong

If the editor is unavailable, check the address and reopen the popup. If restoration could not be verified, inspect the page **before** saving or retrying. See [recovery by symptom](docs/user-guide/README.md#recover-from-a-problem). Changes to the website’s editor may require an extension update.

## License

[MIT](LICENSE), copyright 2026 Cirnouo. This independent project is unaffiliated with Minecraft or Skindex.

[Development and contributions](.github/CONTRIBUTING.md) · [Documentation map](docs/README.md) · [Changelog](CHANGELOG.md)
