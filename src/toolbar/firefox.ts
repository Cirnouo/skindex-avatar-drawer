import { isTargetPage } from "../skindex-editor/target.ts";

type Tab = { id?: number; url?: string };
type Toolbar = {
  allowed(): Promise<boolean>;
  tabs(id?: number): Promise<Tab[]>;
  icon(id: number | undefined, original: boolean): Promise<void>;
};

// The global icon is grey only while the site grant exists. Per-tab icons
// either show the original fox or inherit the global icon. Firefox resets
// these overrides on full navigation, but not on a history state change.
export function firefoxToolbar(api: Toolbar) {
  let queue = Promise.resolve();
  async function refresh(id?: number, unreadable = false) {
    // Clear a late write from the previous document without reading this URL.
    if (id !== undefined && unreadable) return api.icon(id, false);
    const allowed = await api.allowed();
    if (id === undefined || !allowed) await api.icon(undefined, !allowed);
    if (!allowed) return;
    const tabs = await api.tabs(id);
    await Promise.all(
      tabs.map(async (tab) => {
        if (tab.id === undefined) return;
        await api.icon(tab.id, isTargetPage(tab.url)).catch(() => {
          // This tab may have closed during the permission check.
        });
      }),
    );
  }
  return (id?: number, unreadable = false) => {
    // A revoke must win over any earlier reads still in progress.
    queue = queue
      .then(() => refresh(id, unreadable))
      .catch(() => {
        // Tabs may disappear and a missing permission must not block the popup.
      });
    return queue;
  };
}
