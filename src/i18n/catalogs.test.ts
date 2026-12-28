import { readFileSync } from "node:fs";
import { describe, expect, it, vi } from "vitest";
import englishMetadata from "../../public/_locales/en/messages.json";
import { APP_ERROR_CODES } from "../shared/constants.ts";
import type { PopupState } from "../shared/types.ts";
import { catalogs, type MessageKey, translate } from "./catalogs.ts";

const controls: MessageKey[] = [
  "a11y.fileInput",
  "a11y.preview",
  "a11y.status",
  "a11y.warning",
  "action.draw",
  "action.drawing",
  "action.failed",
  "action.uncertain",
  "app.subtitle",
  "app.title",
  "applied.manualSave",
  "applied.title",
  "download.cancel",
  "download.down",
  "download.failed",
  "download.hint",
  "download.save",
  "download.label",
  "download.size",
  "download.title",
  "download.up",
  "file.again",
  "file.choose",
  "file.dimensions",
  "file.dropHere",
  "file.dropHint",
  "file.issue",
  "file.multiple",
  "file.replaceHint",
  "file.requirements",
  "file.reselect",
  "language.auto",
  "language.label",
  "page.addressLabel",
  "page.explanation",
  "page.failed",
  "page.hint",
  "privacy.draw",
  "privacy.local",
  "reminder.save",
  "reminder.canvas",
  "theme.switchTo.dark",
  "theme.switchTo.light",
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
  it.each(["en", "zh-CN", "zh-TW", "ja", "ko", "ru"] as const)(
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
  it("omits paragraph-final periods in Chinese controls, announcements and errors", () => {
    for (const locale of ["zh-CN", "zh-TW"] as const)
      for (const [key, message] of Object.entries(catalogs[locale]))
        expect(message, key).not.toMatch(/。$/);
    expect(catalogs["zh-CN"]["applied.manualSave"]).toContain("。");
  });
  it("has exact runtime key parity", () => {
    expect(Object.keys(catalogs).sort()).toEqual([
      "en",
      "ja",
      "ko",
      "ru",
      "zh-CN",
      "zh-TW",
    ]);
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
      for (const locale of [
        "en",
        "zh-CN",
        "zh-TW",
        "ja",
        "ko",
        "ru",
      ] as const) {
        const text = translate(locale, `error.${error}`);
        expect(text).not.toMatch(/\{[^}]*\}|%s|\$\d/);
        expect(text).not.toBe(error);
      }
    }
  });
  it("names Avatar Drawer consistently in English in Chrome and the popup", () => {
    expect(englishMetadata.extensionName.message).toBe("Skindex Avatar Drawer");
    expect(englishMetadata.actionTitle.message).toBe("Open Avatar Drawer");
    expect(translate("en", "app.title")).toBe("Avatar Drawer");
  });

  it("keeps Chrome metadata to exactly the three nonempty packaging keys", () => {
    for (const locale of ["en", "zh_CN", "zh_TW", "ja", "ko", "ru"]) {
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
