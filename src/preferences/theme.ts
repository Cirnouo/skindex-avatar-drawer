import type { ResolvedTheme } from "../shared/types.ts";

export type MatchMedia = (query: string) => { readonly matches: boolean };

export function readSystemTheme(matchMedia?: MatchMedia): ResolvedTheme {
  try {
    const query = matchMedia ?? globalThis.matchMedia?.bind(globalThis);
    return query?.("(prefers-color-scheme: dark)")?.matches === true
      ? "dark"
      : "light";
  } catch {
    return "light";
  }
}
