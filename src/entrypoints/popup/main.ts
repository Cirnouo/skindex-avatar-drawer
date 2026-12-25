import { browser } from "wxt/browser";
import { mountPopup } from "../../popup/app.ts";
import { createPreferenceStore } from "../../preferences/store.ts";
import { convertSkinFile } from "../../skin-conversion/decode.ts";
import { editor } from "../../skindex-editor/browser.ts";

const root = document.querySelector<HTMLElement>("#app");
if (root) {
  mountPopup(root, {
    preferences: createPreferenceStore(browser.storage.sync),
    editor,
    convert: convertSkinFile,
    getBrowserLanguage: () => browser.i18n.getUILanguage(),
  });
}
