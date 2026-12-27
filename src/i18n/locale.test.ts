import { describe, expect, it } from "vitest";
import { resolveLocale } from "./locale.ts";

describe("runtime locale resolution", () => {
  it.each([
    ["zh", "zh-CN"],
    ["zh-CN", "zh-CN"],
    ["zh-SG", "zh-CN"],
    ["zh-Hans", "zh-CN"],
    ["ZH_cn", "zh-CN"],
    ["zH_sG", "zh-CN"],
    ["ZH_hANS", "zh-CN"],
    ["en", "en"],
    ["en-US", "en"],
    ["en_GB", "en"],
    ["ja", "ja"],
    ["ja-JP", "ja"],
    ["KO_kr", "ko"],
    ["ko", "ko"],
    ["ru", "ru"],
    ["ru-RU", "ru"],
    ["ru-KZ", "ru"],
    ["ru-invalid", "en"],
    ["japanese", "en"],
    ["ko-", "en"],
    ["zh-TW", "zh-TW"],
    ["zh-HK", "zh-TW"],
    ["ZH_mo", "zh-TW"],
    ["zh-Hant", "zh-TW"],
    ["zh_Hant_TW", "zh-TW"],
    ["zh-Hant-CN", "zh-TW"],
    ["zh-Hans-HK", "zh-CN"],
    ["zh-Hans-CN", "zh-CN"],
    ["zh-US", "en"],
    ["zh-Hant-bad", "en"],
    ["zh-TW-extra", "en"],
    ["fr", "en"],
    ["unknown", "en"],
    ["", "en"],
    [undefined, "en"],
    [null, "en"],
    [123, "en"],
  ] as const)(
    "maps auto browser language %j to %s",
    (browserLanguage, expected) => {
      expect(resolveLocale("auto", () => browserLanguage)).toBe(expected);
    },
  );
  it.each(["en", "zh-CN", "zh-TW", "ja", "ko", "ru"] as const)(
    "uses explicit %s without consulting the browser",
    (preference) => {
      let calls = 0;
      expect(
        resolveLocale(preference, () => {
          calls++;
          return "fr";
        }),
      ).toBe(preference);
      expect(calls).toBe(0);
    },
  );
  it("falls back to English when browser UI language is unavailable or throws", () => {
    expect(resolveLocale("auto")).toBe("en");
    expect(
      resolveLocale("auto", () => {
        throw new Error("private details");
      }),
    ).toBe("en");
  });
});
