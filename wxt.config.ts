import { defineConfig } from "wxt";
import { APP_VERSION, FIREFOX_ID } from "./src/shared/constants.ts";
import { browserTarget } from "./tooling/targets.ts";

export const commonManifest = {
  version: APP_VERSION,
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

export function manifestFor(browser: string) {
  if (browserTarget(browser) === "firefox")
    return {
      ...commonManifest,
      browser_specific_settings: {
        gecko: {
          id: FIREFOX_ID,
          strict_min_version: "140.0",
          data_collection_permissions: { required: ["none" as const] },
        },
      },
    };
  return { ...commonManifest, minimum_chrome_version: "148" };
}

export default defineConfig({
  srcDir: "src",
  manifestVersion: 3,
  manifest: ({ browser }) => manifestFor(browser),
  zip: {
    zipSources: false,
    artifactTemplate:
      "{{name}}-v{{packageVersion}}-{{browser}}{{modeSuffix}}.zip",
  },
});
