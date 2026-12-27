import { describe, expect, it, vi } from "vitest";
import { TARGET_URL } from "../shared/constants.ts";
import { isTargetPage } from "../skindex-editor/target.ts";
import { foxPixels, pageUrl } from "./chromium.ts";
import { firefoxToolbar } from "./firefox.ts";

describe("toolbar page status", () => {
  it.each([16, 32] as const)(
    "uses the original opaque orange pixels at %i px",
    (size) => {
      const pixels = foxPixels(size);
      const at = (x: number, y: number) => [
        ...pixels.slice(4 * (size * y + x), 4 * (size * y + x + 1)),
      ];
      expect(at(0, 0)).toEqual([0, 0, 0, 0]);
      expect(at(size / 8, size / 8)).toEqual([248, 121, 46, 255]);
      expect(at(size / 2, size / 2)).toEqual([255, 172, 73, 255]);
    },
  );
  it.each([
    TARGET_URL,
    TARGET_URL.slice(0, -1),
    `${TARGET_URL}//?a=1#top`,
    "https://www.minecraftskins.com:443/avatar-maker/?x",
    "https://www.minecraftskins.com:444/avatar-maker/",
    "https://evil.www.minecraftskins.com/avatar-maker/",
    "https://wwwXminecraftskins.com/avatar-maker/",
    "https://www.minecraftskinsXcom/avatar-maker/",
    "https://www.minecraftskins.com/skin-editor/",
    "http://www.minecraftskins.com/avatar-maker",
    "chrome://extensions/",
    "about:blank",
    `${TARGET_URL}child`,
  ])("matches the popup on %s", (value) => {
    const url = new URL(value);
    url.search = "";
    url.hash = "";
    const matches =
      url.hostname === pageUrl.hostEquals &&
      new RegExp(pageUrl.originAndPathMatches).test(url.href);
    expect(matches).toBe(isTargetPage(value));
  });
  it("keeps rejecting credentials even though Chromium strips them for icon matching", () => {
    const url = new URL(
      "https://user:pass@www.minecraftskins.com/avatar-maker/",
    );
    expect(isTargetPage(url.href)).toBe(false);
    expect(url.hostname).toBe(pageUrl.hostEquals);
    expect(
      new RegExp(pageUrl.originAndPathMatches).test(url.origin + url.pathname),
    ).toBe(true);
  });
  it("clears an in-flight override after a navigation with no readable URL", async () => {
    const icon = vi.fn(
      async (_id: number | undefined, _original: boolean) => {},
    );
    const tabs = vi.fn(async () => [{ id: 3, url: TARGET_URL }]);
    const update = firefoxToolbar({ allowed: async () => true, tabs, icon });
    await Promise.all([update(3), update(3, true)]);
    expect(icon.mock.calls).toEqual([
      [3, true],
      [3, false],
    ]);
    expect(tabs).toHaveBeenCalledTimes(1);
  });
  it("restores the original fox on revocation and never reads a URL without permission", async () => {
    const allowed = vi.fn(async () => false);
    const tabs = vi.fn(async () => [{ id: 1, url: TARGET_URL }, { id: 2 }]);
    const icon = vi.fn(async (_id: number | undefined, _state: boolean) => {});
    const update = firefoxToolbar({ allowed, tabs, icon });
    await update();
    expect(icon).toHaveBeenCalledWith(undefined, true);
    expect(tabs).not.toHaveBeenCalled();
    allowed.mockResolvedValue(true);
    await update();
    expect(icon).toHaveBeenCalledWith(undefined, false);
    expect(icon).toHaveBeenCalledWith(1, true);
    expect(icon).toHaveBeenCalledWith(2, false);
    await update(1);
    expect(tabs).toHaveBeenLastCalledWith(1);
    allowed.mockResolvedValue(false);
    await update();
    expect(icon).toHaveBeenLastCalledWith(undefined, true);
    expect(tabs).toHaveBeenCalledTimes(2);
  });
  it("survives closed tabs and resets a tab when only the route changes", async () => {
    const tabs = vi
      .fn()
      .mockRejectedValueOnce(new Error("closed"))
      .mockResolvedValueOnce([{ id: 1, url: TARGET_URL }, { id: 2 }, {}])
      .mockResolvedValueOnce([{ id: 1, url: `${TARGET_URL}other` }]);
    const icon = vi.fn(async (id: number | undefined, _original: boolean) => {
      if (id === 2) throw new Error("closed");
    });
    const update = firefoxToolbar({ allowed: async () => true, tabs, icon });
    await Promise.all([update(3), update(), update(1)]);
    expect(icon.mock.calls).toEqual([
      [undefined, false],
      [1, true],
      [2, false],
      [1, false],
    ]);
  });
});
