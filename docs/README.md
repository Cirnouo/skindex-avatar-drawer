# Documentation map

For installation and use, start with the [English](../README.md), [简体中文](../.github/README.zh-CN.md), [繁體中文](../.github/README.zh-TW.md), [日本語](../.github/README.ja.md), [한국어](../.github/README.ko.md) or [Русский](../.github/README.ru.md) overview. For a first change, start with [Contributing](../.github/CONTRIBUTING.md). Read [AGENTS](../AGENTS.md) before editing.

| I want to…                                               | Start here                                                                                                                                            |
| -------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------- |
| Turn a skin into an avatar or recover from a failed draw | [User guide](user-guide/README.md) · [简体中文指南](user-guide/README.zh-CN.md)                                                                       |
| Find the code and tests behind a behavior                | [Context map](#context-map) and [glossary](glossary.md)                                                                                               |
| Diagnose a difference between preview and drawing        | [Conversion](specs/skin-conversion.md) → [popup](specs/popup.md) → [editor](specs/skindex-editor.md)                                                  |
| Trace settings or text                                   | [Preferences](specs/preferences.md), [language](specs/i18n.md) and [shared types](specs/shared.md)                                                    |
| Assess a site change                                     | [Assumed interface](references/skindex-editor.md), [dated observation](evidences/2026-09-16-skindex-editor.md) and [fixture limits](../e2e/README.md) |
| Reproduce a failure or inspect a package                 | [Local verification](../tooling/README.md#local-verification) and [build contract](specs/build-and-release.md)                                        |
| Understand why an approach was chosen                    | [Decision register](decisions/README.md)                                                                                                              |
| Change maintenance rules, CI or release preparation      | [Contributor policies](policies/README.md)                                                                                                            |

## Context map

Use this map to find consumers of a change. See the [glossary](glossary.md) for terms and [commit policy](policies/commits-and-branches.md) for scope names.

```mermaid
flowchart LR
  Skin["Skin conversion"] -->|Avatar matrix| Popup
  Preferences -->|Language choice| I18n["Locale and catalogs"]
  Preferences -->|Theme and warnings| Popup
  I18n -->|Labels and errors| Popup
  Popup -->|Explicit Draw| Editor["Skindex editor"]
  Editor -->|Result| Popup
  Editor -->|Verified edit| Canvas["Page canvas and history"]
```

[The WXT entrypoint](../src/entrypoints/popup/main.ts) wires the adapters into the popup. All domains use [shared contracts](specs/shared.md). The page owns Save.

| Change                                        | Inspect downstream                                                                                                |
| --------------------------------------------- | ----------------------------------------------------------------------------------------------------------------- |
| [Skin conversion](specs/skin-conversion.md)   | [Popup preview](specs/popup.md) and [editor request validation](specs/skindex-editor.md) both consume the matrix. |
| [Preferences](specs/preferences.md)           | [Locale resolution](specs/i18n.md), current theme and storage warnings affect the open popup.                     |
| [Page integration](specs/skindex-editor.md)   | Popup recovery depends on a precise result after every attempt.                                                   |
| [Shared types and constants](specs/shared.md) | Check every consumer, including fixtures and [production packaging](specs/build-and-release.md).                  |

For executable selection rules, see [local verification](../tooling/README.md#local-verification).
