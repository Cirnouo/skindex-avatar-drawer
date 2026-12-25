import { describe, expect, it, vi } from "vitest";
import { readSystemTheme } from "./theme.ts";

describe("initial system appearance", () => {
  it.each([true, false])("samples the system once for dark=%s", (matches) => {
    const listen = vi.fn();
    const query = vi.fn(() => ({ matches, addEventListener: listen }));
    expect(readSystemTheme(query)).toBe(matches ? "dark" : "light");
    expect(query).toHaveBeenCalledExactlyOnceWith(
      "(prefers-color-scheme: dark)",
    );
    expect(listen).not.toHaveBeenCalled();
  });
  it("uses the browser query by default", () => {
    vi.stubGlobal("matchMedia", () => ({ matches: true }));
    try {
      expect(readSystemTheme()).toBe("dark");
    } finally {
      vi.unstubAllGlobals();
    }
  });
  it("uses light when the browser cannot resolve a theme", () => {
    vi.stubGlobal("matchMedia", undefined);
    try {
      expect(readSystemTheme()).toBe("light");
      expect(
        readSystemTheme(() => {
          throw new Error("unavailable");
        }),
      ).toBe("light");
    } finally {
      vi.unstubAllGlobals();
    }
  });
});
