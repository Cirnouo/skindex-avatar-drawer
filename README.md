# Skindex Avatar Uploader

A small Chrome extension for previewing the head from a 64×64 Minecraft PNG skin and drawing it in the [Skindex Avatar Maker](https://www.minecraftskins.com/avatar-maker/).

Choose a local skin, inspect its 8×8 head preview, and explicitly draw it on the page. Drawing and saving are separate choices: the extension never presses Save or uploads your avatar.

## Install in Chrome

Use Chrome **148 or newer**. Extract the supplied Chrome ZIP to a folder you will keep, or use the supplied unpacked `chrome-mv3` folder.

1. Open Chrome's Extensions page (`chrome://extensions`).
2. Enable **Developer mode**, choose **Load unpacked**, and select the folder containing `manifest.json`.
3. Pin **Avatar Uploader** from Chrome's extensions menu for easy access.

Keep the folder in place. After replacing an installed version, use **Reload** on its Extensions card. This is an unpacked installation; no Chrome Web Store publication is implied.

## Draw your avatar

1. Open exactly [https://www.minecraftskins.com/avatar-maker/](https://www.minecraftskins.com/avatar-maker/). The extension works only on this HTTPS host and page.
2. Click the extension's toolbar icon. Choose or drop **one static 64×64 PNG skin, at most 5 MiB**. The picker also works with Enter or Space. Legacy 64×32 skins, animated PNGs, and other dimensions are unsupported.
3. Review the enlarged **8×8 preview**. It combines the base front of the head with the head overlay and preserves transparency; the checkerboard shows transparent pixels. Choosing a file changes only this preview.
4. Choose **Draw on canvas** (or **绘制到画布**). The extension updates the webpage's avatar canvas and edit history, and keeps the popup open with a confirmation.
5. Inspect the result. **Click the webpage's own Save button yourself when you want to save/upload it.** Closing the popup does not save it. Any account or saving requirements belong to the webpage.

You can choose the same file again or select another skin. On other pages the popup shows the supported address and settings; copy the address or open the page yourself. Clicking the displayed address does not navigate for you.

## Language and appearance

Open **Settings / 设置** for English, Simplified Chinese, or automatic browser language. Auto supports Simplified Chinese browser locales and otherwise falls back to English. Choose light, dark, or automatic system appearance; automatic appearance follows system changes while the popup is open. Changes take effect immediately.

Only these two preferences are saved using Chrome sync storage. If storage is unavailable, the popup shows a localized warning and retains your choice for the current session.

## Privacy and permissions

Skin processing stays in your browser. The extension does not upload, persist, or export skin images; it makes no network requests and has no analytics, telemetry, remote images, or external fonts. Chrome may sync language/theme preferences through its own storage service.

Its three permissions are:

- `activeTab`: inspect the active page after your toolbar interaction.
- `scripting`: draw only when you explicitly request it on the supported page.
- `storage`: remember language and theme choices.

There is no background worker, automatic content script, persistent website access, or public extension resource. Your separate click on the webpage's Save button is governed by Skindex's own behavior and privacy policy.

## If something goes wrong

- **Choose a PNG / 请选择 PNG:** use a real static PNG, not a renamed JPEG. Check the exact dimensions and 5 MiB limit.
- **PNG could not be read / 无法读取此 PNG:** the file may be corrupt or animated, or your browser may lack the required decoder precision. Try another skin and an up-to-date supported Chrome version.
- **Active tab or editor unavailable / 无法访问当前标签页或连接编辑器:** reopen the popup from its toolbar icon on the supported page and wait for the editor to finish loading.
- **Editor version not supported / 不支持此编辑器版本:** the page's private editor interface has changed. No drawing is applied when the initial contract check fails; use the site's editor normally until a compatible extension update is available.
- **Drawing failed, restored / 绘制失败，已恢复:** the previous canvas and history were restored and verified. You may explicitly retry.
- **Restoration could not be verified / 无法确认是否恢复成功:** inspect the webpage canvas before saving or retrying. Do not assume the prior image is intact.
- **Settings could not be saved / 无法保存设置:** your choice still applies for this session; it may reset next time.

This extension depends on the website's current editor interface, so future website changes can require an update. This independent project is not affiliated with Minecraft or Skindex.

## License

[MIT](LICENSE), copyright 2026 Cirnouo.
