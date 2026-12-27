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
    const chinese = /^zh(?:-(hans|hant))?(?:-([a-z]{2}|[0-9]{3}))?$/.exec(
      language,
    );
    if (!chinese) return "en";
    const [, script, region] = chinese;
    if (script) return script === "hant" ? "zh-TW" : "zh-CN";
    if (!region || region === "cn" || region === "sg") return "zh-CN";
    return ["hk", "mo", "tw"].includes(region) ? "zh-TW" : "en";
  } catch {
    return "en";
  }
}
