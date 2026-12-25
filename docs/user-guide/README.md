# From a skin to a Skindex avatar

[Overview](../../README.md) · **English** · [简体中文](README.zh-CN.md)

## Load the extension

Use Chrome 148 or newer. Follow [Install in Chrome](../../README.md#install-in-chrome). If Chrome cannot find the manifest, open the extracted folder and select the level that contains `manifest.json`. Keep it in place. After replacing the files of an installed copy, use **Reload** on its Extensions card.

## Preview the face

1. Open [Skindex Avatar Maker](https://www.minecraftskins.com/avatar-maker/) yourself. Wait for the editor, then open **Avatar Uploader** from the toolbar. On other pages, the popup shows a copyable address and settings. It cannot open the page for you.
2. Click **Choose PNG**, drop a single file, or focus the picker and press Enter or Space. Use a static 64×64 Minecraft skin no larger than 5 MiB. Animation and older 64×32 skins are unsupported.
3. Check the 8×8 face. The preview combines the base and overlay and shows a checkerboard through transparent areas. Compare the file name and dimensions if you have several skins.

![English light popup showing the fox preview, transparent corners and enabled Draw on canvas button](../assets/guide-en-light.png)

At this point the page is unchanged. Use **Choose another file** to replace the preview. You can select the same file again.

## Draw, inspect and decide whether to save

**Draw on canvas** writes the preview into the page’s avatar canvas and updates its edit history. The popup stays open with a confirmation. Inspect the result on the page. Closing the popup leaves the edit on the page and never saves it.

After drawing, the page can read the avatar pixels from its canvas. The original skin file stays local. Click the website’s **Save** only if you decide to save through the site. Account requirements, uploads and server errors belong to the website. The extension has no background worker or persistent access to the site.

## Adjust language and theme

**Settings** is available even on other pages. Automatic language uses supported Simplified Chinese browser settings and falls back to English. You can select either language explicitly. Automatic theme follows system changes while the popup is open. Chrome may sync both preferences. The skin is never part of these settings.

## Recover from a problem

| What happened                                 | Next step                                                                                                                                                      |
| --------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| The file is rejected or unreadable            | Check the size and dimensions. Export a real static PNG. Renaming a JPEG cannot convert it. Try a different skin in a current supported Chrome version.        |
| The active page changed                       | Return to the editor and reopen the popup or choose **Check page again**. If page access was lost during Draw, choose the file again after the check succeeds. |
| The editor cannot be reached                  | Wait for the page to finish loading. Check the current canvas before retrying if a draw was in progress.                                                       |
| This editor version is unsupported            | The initial compatibility check stopped drawing. Use the website editor directly until a compatible update is available.                                       |
| The previous canvas and history were restored | The extension verified restoration. Choose **Try again** to retry the failed action.                                                                           |
| Restoration could not be verified             | Stop and inspect the page before saving or trying again. The previous image may have changed.                                                                  |
| Settings cannot be loaded or saved            | Choose the language and theme for this session. The next popup may use different settings.                                                                     |

For [help](../../.github/SUPPORT.md), describe the failed step using synthetic data. Keep personal skins, cookies and account information private.
