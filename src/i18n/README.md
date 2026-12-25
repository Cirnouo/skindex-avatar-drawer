# i18n

Typed English/Simplified Chinese runtime catalogs and locale resolution.

The i18n domain maintainers own these direct children:

- `CONTEXT.md`: glossary.
- `AGENTS.md`: implementation and test constraints.
- `locale.ts` and `locale.test.ts`: manual language selection, exact browser-language mapping, and unavailable-language fallback.
- `catalogs.ts` and `catalogs.test.ts`: complete typed English/Simplified Chinese runtime catalogs, fixed error text, key parity, and metadata boundary checks.

`resolveLocale(preference, () => browser.i18n.getUILanguage())` returns `en` or `zh-CN`. Manual preferences return directly without querying the browser. Auto normalizes case and underscores, then maps exactly `zh`, `zh-CN`, `zh-SG`, and `zh-Hans` to `zh-CN`. English locales, Traditional Chinese (`zh-TW`, `zh-HK`, `zh-Hant`), compound or unsupported tags, non-string values, missing providers, and thrown browser errors resolve to `en`.

`translate(locale, key)` looks up a typed `MessageKey` in `catalogs`. A consumer can use ``translate(locale, `state.${state}`)`` and ``translate(locale, `error.${error}`)`` for the shared popup states and app errors. Every catalog is a `Catalog` (`Readonly<Record<MessageKey, string>>`), so TypeScript rejects missing or extra keys. Tests additionally verify exact runtime parity, nonempty values, and all shared errors. Changing the locale takes effect on the next lookup; runtime translation never calls `browser.i18n.getMessage`.

The 68 keys cover app identity; file picker/drop/requirements/reselection/metadata/multiple-file feedback; preview and transparency; Draw/retry/page checks; supported-page explanation; applied/manual Save instructions; privacy/storage hints; settings; all language/theme choices; accessibility labels; all eight popup states; and all 15 shared errors. Error messages are fixed strings with no interpolation interface, so raw exceptions cannot be supplied to translation. File names and numeric metadata remain data, paired with catalog labels and rendered as text by popup composition.

Chrome metadata remains separate in `public/_locales/en/messages.json` and `public/_locales/zh_CN/messages.json`: both have exactly the nonempty `extensionName`, `extensionDescription`, and `actionTitle` keys. Runtime catalogs belong here, never in shared constants or popup markup. The document shell starts with metadata; popup composition updates its title and all visible/accessibility labels from runtime catalogs. Popup DOM tests verify both languages, live status, errors, and settings warnings; Chromium E2E verifies English/light and Chinese/dark product flows.
