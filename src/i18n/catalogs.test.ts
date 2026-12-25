import { readFileSync } from "node:fs";
import { describe, expect, it, vi } from "vitest";
import { APP_ERROR_CODES } from "../shared/constants.ts";
import type { PopupState } from "../shared/types.ts";
import { catalogs, type MessageKey, translate } from "./catalogs.ts";

const controls: MessageKey[] = [
  "app.title",
  "app.subtitle",
  "file.choose",
  "file.dropHint",
  "file.requirements",
  "file.reselect",
  "file.name",
  "file.size",
  "file.dimensions",
  "file.format",
  "file.multiple",
  "preview.title",
  "preview.empty",
  "preview.transparency",
  "preview.dimensions",
  "action.draw",
  "action.retry",
  "action.checkAgain",
  "page.explanation",
  "page.addressLabel",
  "applied.title",
  "applied.manualSave",
  "privacy.title",
  "privacy.local",
  "privacy.draw",
  "privacy.settings",
  "settings.title",
  "settings.description",
  "language.label",
  "language.auto",
  "language.en",
  "language.zh-CN",
  "language.hint",
  "theme.label",
  "theme.auto",
  "theme.light",
  "theme.dark",
  "theme.hint",
  "a11y.fileInput",
  "a11y.dropZone",
  "a11y.preview",
  "a11y.draw",
  "a11y.status",
  "a11y.warning",
  "a11y.error",
];
const states = [
  "checking-page",
  "unavailable",
  "empty",
  "decoding",
  "ready",
  "drawing",
  "applied",
  "error",
] as const satisfies readonly PopupState[];

describe("complete runtime catalogs", () => {
  it.each(["en", "zh-CN", "ja", "ko", "ru"] as const)(
    "provides nonempty %s text for all planned controls, states, and structured errors",
    (locale) => {
      const required: MessageKey[] = [
        ...controls,
        ...states.map((state) => `state.${state}` as const),
        ...APP_ERROR_CODES.map((error) => `error.${error}` as const),
      ];
      expect(Object.keys(catalogs[locale]).sort()).toEqual(required.sort());
      for (const key of required) {
        expect(translate(locale, key).trim(), key).not.toBe("");
      }
    },
  );
  it("has exact runtime key parity", () => {
    expect(Object.keys(catalogs.en).length).toBeGreaterThan(60);
    expect(Object.keys(catalogs.en).sort()).toEqual(
      Object.keys(catalogs["zh-CN"]).sort(),
    );
  });
  it("switches runtime language without browser metadata translation", () => {
    vi.stubGlobal("browser", {
      i18n: {
        getMessage() {
          throw new Error("Metadata cannot translate runtime UI");
        },
      },
    });
    try {
      const english = translate("en", "action.draw");
      const chinese = translate("zh-CN", "action.draw");
      expect(english).toMatch(/[a-z]/i);
      expect(chinese).toMatch(/[\u4e00-\u9fff]/);
      expect(english).not.toBe(chinese);
      expect(translate("en", "action.draw")).toBe(english);
    } finally {
      vi.unstubAllGlobals();
    }
  });
  it("maps every failure to fixed localized text without exception interpolation slots", () => {
    for (const error of APP_ERROR_CODES) {
      for (const locale of ["en", "zh-CN", "ja", "ko", "ru"] as const) {
        const text = translate(locale, `error.${error}`);
        expect(text).not.toMatch(/\{[^}]*\}|%s|\$\d/);
        expect(text).not.toBe(error);
      }
    }
  });
  it("keeps Chrome metadata to exactly the three nonempty packaging keys", () => {
    for (const locale of ["en", "zh_CN", "ja", "ko", "ru"]) {
      const messages: Record<string, { message: string }> = JSON.parse(
        readFileSync(
          new URL(
            `../../public/_locales/${locale}/messages.json`,
            import.meta.url,
          ),
          "utf8",
        ),
      );
      expect(Object.keys(messages).sort()).toEqual([
        "actionTitle",
        "extensionDescription",
        "extensionName",
      ]);
      for (const entry of Object.values(messages))
        expect(entry.message.trim()).not.toBe("");
    }
  });
});
