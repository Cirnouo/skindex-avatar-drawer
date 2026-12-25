# Contributor entry point

Read only the domain you are changing after this index:

- [Policies](docs/policies/README.md): commit/branch rules, quality gates, documentation, privacy, and release procedure.
- [Context map](CONTEXT-MAP.md): domain vocabulary and relationships.
- [Source map](src/README.md): domain ownership and implementation boundaries.
- [Decisions](docs/decisions/README.md): WXT/MV3, permission model, and private editor contract.
- [Tooling](tooling/README.md): repository validator commands and shared policy source.
- [Browser tests](e2e/README.md): browser fixture safety and verification.

Work in `codex/build-avatar-uploader` for this implementation. Use pnpm 12.4.2 and Node 24.21.0. Preserve the lockfile. Run focused tests for changed behavior, then the applicable quality gates. Domain behavior is developed test-first. Never push, tag, publish, open a PR, or change GitHub settings without an explicit request.

Production permissions must remain exactly `activeTab`, `scripting`, `storage`; never add a background worker, content script, host permission, or web-accessible resource. Never upload, invoke page Save, navigate, or introduce network/telemetry behavior. Shared invariants belong in `src/shared/constants.ts`. Domain `CONTEXT.md` files contain glossary terms only; implementation rules belong in domain `AGENTS.md`.
