# Shared contracts

The current [constants](../../src/shared/constants.ts) and [types](../../src/shared/types.ts) are the baseline for the [product domains](../README.md#context-map). The shared layer has no browser dependencies. It defines serializable shapes and stable values. The receiving domain owns construction, validation and errors.

| Change                                                          | Consumers and evidence                                                                                                                                                                |
| --------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Target URL, canvas dimensions, selectors or private field names | [Request builder](../../src/skindex-editor/request.ts), [target tests](../../src/skindex-editor/target.test.ts) and [transaction tests](../../src/skindex-editor/transaction.test.ts) |
| Skin limits, head coordinates or matrix layout                  | [PNG checks](../../src/skin-conversion/png.test.ts), [composition](../../src/skin-conversion/compose.test.ts) and [value constructors](../../src/skin-conversion/values.test.ts)      |
| Storage keys, error codes or UI states                          | [Preference tests](../../src/preferences/store.test.ts), [catalog parity](../../src/i18n/catalogs.test.ts) and [popup interactions](../../src/popup/app.test.ts)                      |
| Version                                                         | [Repository audit](../../tooling/audit.ts), [production pair](build-and-release.md) and [release checks](../../tooling/release.test.ts)                                               |

Keep invariants here and instance construction in the owning domain. A TypeScript declaration gives no runtime assurance about browser storage, file bytes or page objects. Test invalid values at the consuming boundary.
