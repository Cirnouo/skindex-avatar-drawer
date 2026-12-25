# Documentation and ownership

Every tracked human-maintained directory except the repository root has a `README.md` naming its direct children and their owner. This includes hidden configuration folders, locales, icons, test fixtures, and nested domains. Generated/dependency/internal/test-result directories (`node_modules`, `.git`, `.wxt`, `.output`, `.superpowers`, `coverage`, `playwright-report`, `test-results`, Husky `_`) are exempt. A generated file in a human-owned directory does not exempt the directory.

Root README is user-facing: installation, use, limitations, privacy, settings, and troubleshooting. Root AGENTS is a progressive-disclosure index. Every domain owns README, glossary-only CONTEXT, and implementation/test constraints in AGENTS. CONTEXT-MAP describes upstream/downstream relationships. Keep rules out of glossary files. `CLAUDE.md` is a real relative symlink to `AGENTS.md`, tracked with Git mode `120000`; set local `core.symlinks=true` and verify both mode and target. Windows must support creating symlinks; a text copy is not equivalent.

Run `pnpm check:repo` after staging structural changes: the directory audit uses Git's tracked index. Update docs with their owning behavior; avoid link-only policies and architecture details in the user README.
