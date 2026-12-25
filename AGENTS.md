# Contributor entry point

Read the instructions for the operation and the domains you change.

- Start a checkout or troubleshoot tasks with the [contributor guide](.github/CONTRIBUTING.md).
- Choose a branch and commit scope using [commits and branches](docs/policies/commits-and-branches.md). The original implementation branch remains valid for historical work.
- For product changes, follow the [context map](CONTEXT-MAP.md), [source ownership](src/README.md) and relevant domain README, glossary and AGENTS. Consult [decisions](docs/decisions/README.md) when changing an accepted constraint.
- For validation changes, read [tooling](tooling/README.md), [quality and hooks](docs/policies/quality-and-hooks.md) and the [browser fixture contract](e2e/README.md) as applicable.
- For documentation, permissions, privacy or release work, follow the corresponding [policy](docs/policies/README.md).

Use pnpm 12.30.1 and Node 26.15.1. Preserve the lockfile. Develop behavior test-first. Run focused tests, then the applicable quality gates. Stage structural changes before the repository audit. Never push, open a PR, merge, tag, publish or change GitHub settings without an explicit request.

Production permissions must remain exactly `activeTab`, `scripting`, `storage`. Never add a background worker, content script, host permission or web-accessible resource. Never upload, invoke page Save, navigate or introduce network or telemetry behavior. Shared invariants belong in `src/shared/constants.ts`. Domain `CONTEXT.md` files contain glossary terms only. Implementation rules belong in domain `AGENTS.md`.
