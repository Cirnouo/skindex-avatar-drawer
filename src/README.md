# Source ownership

`entrypoints/` composes WXT entrypoints. Product domains are `skin-conversion/` (local PNG/head conversion), `skindex-editor/` (page adapter/transaction), `preferences/` (settings persistence), `i18n/` (runtime language), `popup/` (UI behavior), and `shared/` (cross-domain data/constants). Each domain owns its README, glossary CONTEXT, and AGENTS constraints. Domain code must not import popup composition.
