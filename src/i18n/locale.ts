import type { LanguagePreference, ResolvedLocale } from "../shared/types.ts";

export function resolveLocale(
  preference: LanguagePreference,
  getBrowserLanguage?: () => unknown,
): ResolvedLocale {
  if (preference !== "auto") return preference;
  try {
    const value = getBrowserLanguage?.();
    if (typeof value !== "string") return "en";
    const language = value.replaceAll("_", "-").toLowerCase();
    const primary = /^(ja|ko|ru)(?:-[a-z]{2}|-[0-9]{3})?$/.exec(language)?.[1];
    if (primary === "ja" || primary === "ko" || primary === "ru")
      return primary;
    return ["zh", "zh-cn", "zh-sg", "zh-hans"].includes(language)
      ? "zh-CN"
      : "en";
  } catch {
    return "en";
  }
}
