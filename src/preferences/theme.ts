import type { ResolvedTheme, ThemePreference } from "../shared/types.ts";

export interface ThemeChange {
  readonly matches: boolean;
}
export interface ThemeMediaQuery {
  readonly matches: boolean;
  addEventListener(
    type: "change",
    listener: (event: ThemeChange) => void,
  ): void;
  removeEventListener(
    type: "change",
    listener: (event: ThemeChange) => void,
  ): void;
}
export type MatchMedia = (query: string) => ThemeMediaQuery;
export interface ThemeController {
  getTheme(): ResolvedTheme;
  setPreference(preference: ThemePreference): void;
  subscribe(listener: (theme: ResolvedTheme) => void): () => void;
  dispose(): void;
}
export function createThemeController(
  preference: ThemePreference,
  matchMedia?: MatchMedia,
): ThemeController {
  let media: ThemeMediaQuery | undefined;
  try {
    const query = matchMedia ?? globalThis.matchMedia?.bind(globalThis);
    media = query?.("(prefers-color-scheme: dark)");
  } catch {
    // Browser setting resolution is optional; manual choices still work.
  }
  let currentPreference = preference;
  let theme: ResolvedTheme =
    preference === "auto"
      ? media?.matches === true
        ? "dark"
        : "light"
      : preference;
  const listeners = new Set<(theme: ResolvedTheme) => void>();
  function apply(value: ResolvedTheme) {
    if (theme === value) return;
    theme = value;
    for (const listener of listeners) listener(theme);
  }
  function onChange(event: ThemeChange) {
    if (currentPreference === "auto") apply(event.matches ? "dark" : "light");
  }
  media?.addEventListener("change", onChange);
  return {
    getTheme: () => theme,
    setPreference(value) {
      currentPreference = value;
      apply(
        value === "auto" ? (media?.matches === true ? "dark" : "light") : value,
      );
    },
    subscribe(listener) {
      listeners.add(listener);
      return () => {
        listeners.delete(listener);
      };
    },
    dispose() {
      media?.removeEventListener("change", onChange);
      listeners.clear();
    },
  };
}
