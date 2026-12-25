# Commits and branches

Follow Conventional Commits 1.0.0. Every non-merge commit has `<type>(<scope>)!: <subject>`; omit `!` unless the change is breaking. Exactly one lowercase kebab-case scope is required. Types are `build`, `chore`, `ci`, `docs`, `feat`, `fix`, `perf`, `refactor`, `revert`, `style`, and `test`. Scopes are `extension`, `skin-conversion`, `skindex-editor`, `preferences`, `i18n`, `popup`, `shared`, `testing`, `tooling`, `governance`, `dependencies`, and `release`.

The whole header is at most 100 characters. Type and scope are lowercase. Subject is nonempty and does not end in a period. Separate the header from body/footer with a blank line; separate the body from footer with a blank line. Breaking changes use `!` and/or `BREAKING CHANGE: <explanation>` and describe the compatibility impact. A breaking marker is a semantic assertion, reviewed by a human. Only merge commits are ignored. Reverts still use the conventional form, for example `revert(popup): revert preview change`; the Git default `Revert "..."` is invalid. PR titles obey the same rules because squash merging uses them as commit subjects.

Product scopes follow the [domain relationships](../README.md#context-map). Use `extension` for manifest and packaging, `testing` for shared test infrastructure, `tooling` for local build and check machinery, `governance` for repository policy and `dependencies` for pins.

The executable type/scope source and grammar are in `tooling/governance.ts`. Commitlint extends `@commitlint/config-conventional`, imports that source, and applies the same validator used by CI and tests. Do not duplicate an executable list.

Message text alone never proves a merge: `Merge branch 'pretend' into main` is invalid when supplied to commitlint or used for an ordinary commit/PR title. The local hook exempts only a Git-confirmed in-progress merge via its resolved MERGE_HEAD; range validation excludes only commits with multiple parents. Default commitlint ignores remain disabled.

## Scope evolution

Add a scope only for a stable, recurring domain or cross-cutting responsibility, never for one file, issue, person, temporary feature, or migration. The same change updates the shared commitlint source, this policy, the [context map](../README.md#context-map) when dependencies change, and the applicable specification or [glossary](../glossary.md) when the domain changes. Use `chore(governance): add <name> scope`. A deleted or renamed scope needs governance migration notes; historical commits are never rewritten. Split cross-scope changes into coherent commits; use `release` only for indivisible version aggregation.

## Branch grammar

The trunk is `main`. Work branches use `feat/`, `fix/`, `hotfix/`, `chore/`, `docs/`, `refactor/`, `test/`, `ci/`, or `codex/` followed by a nonempty lowercase kebab description (letters/digits separated by single hyphens). Dots and SemVer prerelease/build separators are allowed only in `release/<semver>`, with valid SemVer 2.0.0 and no leading zeros in numeric identifiers. The initial implementation used `codex/build-avatar-uploader`. Preserve compatibility with that history. For new work, use a focused topic branch with a prefix matching the change. Base dependent topics on their immediate predecessor and review each difference separately.
