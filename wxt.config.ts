import { defineConfig } from "wxt";
import { APP_VERSION } from "./src/shared/constants.ts";

export const extensionManifest = {
  version: APP_VERSION,
  minimum_chrome_version: "148",
  name: "__MSG_extensionName__",
  description: "__MSG_extensionDescription__",
  default_locale: "en",
  permissions: ["activeTab", "scripting", "storage"],
  action: { default_title: "__MSG_actionTitle__" },
  icons: {
    16: "icons/icon-16.png",
    32: "icons/icon-32.png",
    48: "icons/icon-48.png",
    128: "icons/icon-128.png",
  },
};

export default defineConfig({
  srcDir: "src",
  manifestVersion: 3,
  manifest: extensionManifest,
});
