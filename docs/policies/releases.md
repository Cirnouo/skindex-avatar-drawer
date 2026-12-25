# Versions, changelog, and releases

Use Semantic Versioning 2.0.0: `MAJOR.MINOR.PATCH`; no leading zeros. After 1.0, incompatible public changes increment major, compatible features increment minor, and compatible fixes increment patch. During 0.x, minor releases may change the evolving public contract; document every breaking change explicitly. Prerelease/build metadata is permitted in release branch names; Chrome's production manifest must use its supported numeric version. Keep package, WXT manifest, and changelog release versions consistent.

Maintain Keep a Changelog with `[Unreleased]` and dated releases, newest first. Standard categories are Added, Changed, Deprecated, Removed, Fixed, and Security; use only categories containing entries. Explain user-visible behavior rather than copying commit history. The initial release is `[0.1.0] - 2026-09-15`.

Before packaging run frozen install, format check, lint, typecheck, unit tests, browser E2E, repository audit, production build, and ZIP. Inspect the unpacked manifest and ZIP inventory, then verify the extracted ZIP again. Deliver `.output/chrome-mv3` and the WXT Chrome ZIP. Keep the MIT license with `Copyright (c) 2026 Cirnouo`. Use `release` scope only for indivisible version aggregation; split other cross-scope work. No push, tag, PR, GitHub release, store submission, or publication without explicit authorization.
