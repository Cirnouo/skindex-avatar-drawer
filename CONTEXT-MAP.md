# Context map

| Domain          | Ubiquitous language                                                         | Upstream inputs                          | Downstream consumers                                   |
| --------------- | --------------------------------------------------------------------------- | ---------------------------------------- | ------------------------------------------------------ |
| skin-conversion | skin, base head, overlay head, avatar matrix                                | shared RGBA/coordinate vocabulary        | popup preview, skindex-editor request                  |
| skindex-editor  | target page, page contract, draw transaction, history step                  | shared contract, validated avatar matrix | popup draw result; native page Save remains user-owned |
| preferences     | language preference, theme preference, session choice                       | browser settings and storage             | i18n and popup                                         |
| i18n            | runtime catalog, resolved locale, metadata locale                           | preferences and browser UI locale        | popup labels and errors                                |
| popup           | checking-page, unavailable, empty, decoding, ready, drawing, applied, error | all product domains                      | user interactions                                      |
| shared          | RGBA pixel, hex RGBA, page contract, error code                             | product invariants                       | every product domain                                   |

Cross-cutting scope vocabulary: `extension` means extension packaging and manifest; `testing` means shared test infrastructure; `tooling` means local build/check machinery; `governance` means repository policy; `dependencies` means dependency pins; `release` means an indivisible version aggregation. Domain scopes have their names in the table above.
