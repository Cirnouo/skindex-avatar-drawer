# Changelog

All notable changes are recorded here using Keep a Changelog categories and Semantic Versioning.

## [Unreleased]

### Fixed

- A page that becomes unsupported before Draw now clears the selected workflow and shows the unavailable explanation and recheck control while keeping settings usable.
- The live Avatar Maker's callable CanJS module registry is accepted while its nested module and editor contracts remain fail-closed.

## [0.1.0] - 2026-09-15

### Added

- Local selection or drag and drop of one static 64×64 PNG skin up to 5 MiB, with strict PNG validation and deterministic head/overlay composition.
- Large 8×8 pixel preview with transparency checkerboard, metadata, keyboard support, live status, focused outcomes, and explicit Draw.
- Exact-page drawing into the Avatar Maker canvas with synchronized edit history, private-contract preflight, and verified rollback on failure.
- Clear manual Save guidance: the extension never clicks webpage Save, uploads an avatar, or navigates for the user.
- English and Simplified Chinese runtime text, automatic browser language, light/dark/system themes, and session-safe preference warnings.
- Original pixel-workbench artwork and 16/32/48/128 extension icons.
- Unpacked Chrome and ZIP packaging, repository quality gates, local editor-fixture browser coverage, and production permission audits.

### Security

- Minimal `activeTab`, `scripting`, and `storage` production permissions, with no persistent host access, background worker, content script, telemetry, or network requests.
- Browser-test identity and host grants are isolated from production artifacts. No account data is included in tests or packages.

This dated version records the packaged implementation, not a store publication or GitHub release.
