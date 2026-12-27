import { browser } from "wxt/browser";
import { defineBackground } from "wxt/utils/define-background";
import {
  ACTIVE_ICONS,
  INACTIVE_ICONS,
  TOOLBAR_HOST,
} from "../shared/constants.ts";
import { foxPixels, pagePattern } from "../toolbar/chromium.ts";
import { firefoxToolbar } from "../toolbar/firefox.ts";

export default defineBackground(() => {
  if (import.meta.env.BROWSER === "firefox") {
    const refresh = firefoxToolbar({
      allowed: () => browser.permissions.contains({ origins: [TOOLBAR_HOST] }),
      tabs: async (id) =>
        id === undefined
          ? browser.tabs.query({ url: TOOLBAR_HOST })
          : [await browser.tabs.get(id)],
      icon: (tabId, original) =>
        browser.action.setIcon({
          tabId,
          path: original
            ? ACTIVE_ICONS
            : tabId === undefined
              ? INACTIVE_ICONS
              : {},
        }),
    });
    browser.permissions.onAdded.addListener(() => void refresh());
    browser.permissions.onRemoved.addListener(() => void refresh());
    browser.tabs.onUpdated.addListener((id, change, tab) => {
      if (tab.url && (change.url || change.status === "complete"))
        void refresh(id);
    });
    void refresh();
    return;
  }

  browser.runtime.onInstalled.addListener(() => {
    const { onPageChanged, PageStateMatcher, SetIcon } =
      browser.declarativeContent;
    const id = "avatar-maker";
    const condition = new PageStateMatcher({
      pageUrl: { originAndPathMatches: pagePattern },
    });
    const icon = new SetIcon({
      imageData: {
        16: new ImageData(foxPixels(16), 16, 16),
        32: new ImageData(foxPixels(32), 32, 32),
      },
    });
    onPageChanged.removeRules([id], () => {
      onPageChanged.addRules([
        { id, conditions: [condition], actions: [icon] },
      ]);
    });
  });
});
