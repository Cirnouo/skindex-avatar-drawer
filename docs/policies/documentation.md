# Documentation and ownership

## Instruction progressive disclosure

Keep the common workflow, preservation rules, permission limits and authorization boundaries in [root AGENTS](../../AGENTS.md). Each conditional entry names an operation, when to consult its owner and a direct relative link. Keep domain constraints and tests with the relevant specification. Link each source path from the root instructions so contributors can find the applicable rules before editing. Keep a complete procedure with one owner.

[Contributing](../../.github/CONTRIBUTING.md) is the human entry for setup, commands and troubleshooting. When instructions move, update callers in the same change. Check the path from each entry, retain existing anchors and resolve conflicting obligations before delivery.

## Choose a home for each fact

| Content                                  | Canonical home                                                                                                                                                                         |
| ---------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| First use and limitations                | [English overview](../../README.md) and the four [localized overviews](../README.md) in `.github/`.                                                                                    |
| User tasks and recovery                  | [Localized guides](../user-guide/README.md) with [offline screenshots](../../e2e/README.md#guide-screenshots)                                                                          |
| Public help, conduct and private reports | [Support](../../.github/SUPPORT.md), [conduct](../../.github/CODE_OF_CONDUCT.md) and [security](../../.github/SECURITY.md)                                                             |
| Terms and relationships                  | [Glossary](../glossary.md) for definitions and [context map](../README.md#context-map) for dependencies                                                                                |
| Implemented behavior and limitations     | [Source specifications](../../AGENTS.md#source-rules) and [build contract](../specs/build-and-release.md). Link the implementation baseline, code and tests.                           |
| Maintenance rules and rationale          | [Policies](README.md) for rules and [numbered decisions](../decisions/README.md) for tradeoffs                                                                                         |
| External assumptions and observations    | [Interface references](../references/skindex-editor.md) and [dated evidence](../evidences/2026-09-16-skindex-editor.md). Label fixture results and historical observations separately. |
| Published changes                        | [Changelog](../../CHANGELOG.md) under the [release policy](releases.md#establish-the-comparison)                                                                                       |

Write maintenance documents and changelog entries in English. Preserve quoted material in its original language. Update the owning document when behavior changes. Keep plans, private paths, session notes, credentials and unreviewed reports outside maintained documentation. Record proposed designs as proposals until implemented.

Decision numbers are permanent. Retain the rationale and date. For a partial change, state which part changed and link to its current interpretation. For replacement, update both records and the register with status and successor links. Age alone leaves a decision in force.

## Maintain user guidance

Keep all five overviews and both user guides aligned by task and consequence. Retain the English and Chinese installation anchors. Link every overview to the other four and name the language of any guide offered in a different language. Check labels against the [runtime catalogs](../../src/i18n/catalogs.ts). Lead with a successful preview, explain the separate Draw and website Save actions, then cover settings and recovery. Distinguish a verified restoration from an uncertain page state. Keep implementation details in the specs.

Use the [README renderer](../../tooling/readme/README.md) for overview artwork and the [capture procedure](../../e2e/README.md#guide-screenshots) for matching user guide screenshots. Review the changed pages at narrow and wide widths, in light and dark themes. Check image decoding, alt text, tables, link targets, heading fragments and the language switch in both directions. Avoid promises about releases, account eligibility or current website behavior without supporting evidence.

## When a README helps

Add or keep a README only when it helps a user or developer complete a concrete task and costs little to maintain. Useful examples include the installation guide, decision register and browser fixture instructions. A file list or repeated ownership notice adds little value. Prefer a link from an existing entry when the reader already starts there. Keep documentation out of the extension’s static asset directory.

Review accuracy, links and illustrations in the final diff. The repository audit checks versions, lockfile policy, changelog structure and locale metadata. Documentation quality needs a separate review.
