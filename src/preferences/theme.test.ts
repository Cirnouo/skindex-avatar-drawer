import { describe, expect, it, vi } from "vitest";
import {
  createThemeController,
  type ThemeChange,
  type ThemeMediaQuery,
} from "./theme.ts";

function systemTheme(dark: boolean) {
  const listeners = new Set<(event: ThemeChange) => void>();
  const media: ThemeMediaQuery = {
    matches: dark,
    addEventListener(type, listener) {
      expect(type).toBe("change");
      listeners.add(listener);
    },
    removeEventListener(type, listener) {
      expect(type).toBe("change");
      listeners.delete(listener);
    },
  };
  return {
    listeners,
    matchMedia(query: string) {
      expect(query).toBe("(prefers-color-scheme: dark)");
      return media;
    },
    emit(matches: boolean) {
      Object.assign(media, { matches });
      for (const listener of listeners) listener({ matches });
    },
  };
}

describe("popup-lifetime theme resolution", () => {
  it.each([
    ["auto", true, "dark"],
    ["auto", false, "light"],
    ["light", true, "light"],
    ["dark", false, "dark"],
  ] as const)(
    "resolves %s with dark=%s to %s",
    (preference, dark, expected) => {
      const controller = createThemeController(
        preference,
        systemTheme(dark).matchMedia,
      );
      expect(controller.getTheme()).toBe(expected);
      controller.dispose();
    },
  );
  it("follows OS changes only in auto and resolves current OS when switched back", () => {
    const system = systemTheme(false);
    const controller = createThemeController("auto", system.matchMedia);
    const seen: string[] = [];
    controller.subscribe((value) => seen.push(value));
    system.emit(true);
    expect(controller.getTheme()).toBe("dark");
    controller.setPreference("light");
    system.emit(true);
    expect(controller.getTheme()).toBe("light");
    controller.setPreference("auto");
    expect(controller.getTheme()).toBe("dark");
    system.emit(false);
    expect(seen).toEqual(["dark", "light", "dark", "light"]);
    controller.dispose();
  });
  it("unsubscribes consumers and removes the actual media listener on disposal", () => {
    const system = systemTheme(false);
    const controller = createThemeController("auto", system.matchMedia);
    const seen: string[] = [];
    const stop = controller.subscribe((value) => seen.push(value));
    expect(system.listeners.size).toBe(1);
    system.emit(false);
    expect(seen).toEqual([]);
    stop();
    system.emit(true);
    expect(seen).toEqual([]);
    controller.dispose();
    controller.dispose();
    expect(system.listeners.size).toBe(0);
    system.emit(false);
    expect(controller.getTheme()).toBe("dark");
  });
  it("uses the native matchMedia boundary by default", () => {
    const system = systemTheme(true);
    vi.stubGlobal("matchMedia", system.matchMedia);
    try {
      const controller = createThemeController("auto");
      expect(controller.getTheme()).toBe("dark");
      controller.dispose();
      expect(system.listeners.size).toBe(0);
    } finally {
      vi.unstubAllGlobals();
    }
  });
  it("falls back to light if matchMedia is unavailable", () => {
    vi.stubGlobal("matchMedia", undefined);
    try {
      const controller = createThemeController("auto");
      expect(controller.getTheme()).toBe("light");
      controller.setPreference("dark");
      expect(controller.getTheme()).toBe("dark");
      controller.setPreference("auto");
      expect(controller.getTheme()).toBe("light");
      controller.dispose();
    } finally {
      vi.unstubAllGlobals();
    }
  });
  it("falls back to light if the browser cannot resolve the query", () => {
    const controller = createThemeController("auto", () => {
      throw new Error("unavailable");
    });
    expect(controller.getTheme()).toBe("light");
    controller.dispose();
  });
});
