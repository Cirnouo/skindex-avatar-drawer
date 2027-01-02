# From a skin to a Skindex avatar

[Overview](../../README.md) · **English** · [简体中文](README.zh-CN.md)

## Load the extension

Install from [Microsoft Edge Add-ons](https://microsoftedge.microsoft.com/addons/detail/djdcmbceckehpalfiikjhmpmgmaoindb) on Edge 148+ or [Firefox Add-ons](https://addons.mozilla.org/en-US/firefox/addon/skindex-avatar-drawer/) on desktop Firefox 140+.

For manual installation on Chrome 148+, Edge 148+ or desktop Firefox 140+, [download the ZIP for your browser](../../README.md#installation), extract it and locate the folder containing `manifest.json`.

- **Chrome** — Open `chrome://extensions`, turn on **Developer mode**, select **Load unpacked** and choose the folder.
- **Edge** — Open `edge://extensions`, turn on **Developer mode**, select **Load unpacked** and choose the folder.
- **Firefox** — Open `about:debugging#/runtime/this-firefox`, select **Load Temporary Add-on** and open `manifest.json`. Load it again after restarting Firefox.

Keep the folder and reload the extension after replacing its files.

The toolbar fox is gray on other pages and orange in Skindex Avatar Maker. You can click it on either page.

## Preview the face

1. Click the fox in the browser toolbar to open **Avatar Drawer**.
   - If you’re already in [Skindex Avatar Maker](https://www.minecraftskins.com/avatar-maker/), you can choose a skin right away.
   - On another page, click **Open Skindex Avatar Maker**. The editor opens in a new tab and your original tab stays open. Follow the hint below the button and click the fox again in the new tab.
2. Click **Choose skin**, drop a single file into the popup, or focus the picker and press Enter or Space. Use a static 64×64 Minecraft PNG skin no larger than 5 MiB. Animation and older 64×32 skins are unsupported.
3. Check the 8×8 face. The preview combines the base and overlay and shows a checkerboard through transparent areas. The extension checks file constraints and reads the two face regions. It cannot tell whether the rest of the image follows the Minecraft skin layout.

![English light popup showing the white bear hood preview and enabled Draw on canvas button](../assets/guide-en-light.png)

At this point the page is unchanged. Hover over the avatar or its swap icon to see a folder fade in over the preview. Click the avatar or its swap icon, press Enter or Space on the focused preview, or drop a new file. Dragging a file over the popup shows **Drop a skin here**. Move it out to keep the current preview or release it to choose the new file. Cancelling the picker also keeps the preview. You can choose the same file again. If an image fails validation, its error replaces the preview. Choose a valid file to resume.

On other pages, dragging a file into the popup changes the hint below the button. The extension doesn’t read the file. Open the editor, reopen the extension there and drop the file again.

## Draw, inspect and decide whether to save

**Draw on canvas** writes the preview into the page’s avatar canvas and updates its edit history. The same button shows success for two seconds or a failure for three seconds before it becomes available again. Inspect the result on the page. Closing the popup leaves the edit on the page and never saves it.

On success, confetti appears above the button unless you prefer reduced motion. If there’s room, a reminder appears beside **Save** or near the canvas. It disappears after about six seconds, even if you close the popup.

After drawing, the page can read the avatar pixels from its canvas. The original skin file stays local. Click the website’s **Save** only if you decide to save through the site. Account requirements, uploads and server errors belong to the website. Chrome and Edge match the editor address using a browser rule. Firefox requests access to `https://www.minecraftskins.com/*` at installation to choose the toolbar icon. If you revoke access, the fox stays orange on all pages. The popup still checks the page when you open it.

## Adjust language and theme

Use the two controls at the top right without losing your preview. The gold sun means light mode. The lavender moon means dark mode. The first time you open the extension, it remembers the system theme. Click the icon to switch. The new theme spreads from the top right unless you prefer reduced motion.

Open the flag menu to choose Simplified Chinese, Traditional Chinese, English, Japanese, Korean or Russian. **System default** shows the flag for the language matched to your browser. Unsupported languages use English. The checkmark shows your choice. Use the arrow keys to browse, Enter to confirm or Escape to cancel. Your browser may sync these preferences. The image is never synced.

## Recover from a problem

| What happened                                 | Next step                                                                                                                                            |
| --------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------- |
| The file is rejected or unreadable            | Check the size and dimensions. Export a real static PNG. Renaming a JPEG cannot convert it. Try a different skin in an up-to-date supported browser. |
| The active page changed                       | Return to the editor and reopen the popup. If page access was lost during Draw, choose the file again after the check succeeds.                      |
| The editor cannot be reached                  | Wait for the page to finish loading. Check the current canvas before retrying if a draw was in progress.                                             |
| This editor version is unsupported            | The initial compatibility check stopped drawing. Use the website editor directly until a compatible update is available.                             |
| The previous canvas and history were restored | The extension verified restoration. Click **Draw on canvas** again after the button resets.                                                          |
| Restoration could not be verified             | Stop and inspect the page before saving or trying again. The previous image may have changed.                                                        |
| Settings cannot be loaded or saved            | Choose the language and theme for this session. The next popup may use different settings.                                                           |

For [help](../../.github/SUPPORT.md), describe the failed step using synthetic data. Keep personal skins, cookies and account information private.
