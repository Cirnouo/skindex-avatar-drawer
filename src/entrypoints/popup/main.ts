import { browser } from "wxt/browser";
import { mountPopup } from "../../popup/app.ts";
import { createPreferenceStore } from "../../preferences/store.ts";
import { TARGET_URL } from "../../shared/constants.ts";
import { convertSkinFile } from "../../skin-conversion/decode.ts";
import { editor } from "../../skindex-editor/browser.ts";

const root = document.querySelector<HTMLElement>("#app");
if (root) {
  mountPopup(root, {
    preferences: createPreferenceStore(browser.storage.sync),
    editor,
    async openEditor() {
      await browser.tabs.create({ url: TARGET_URL, active: true });
    },
    convert: convertSkinFile,
    getBrowserLanguage: () => browser.i18n.getUILanguage(),
  });
}
