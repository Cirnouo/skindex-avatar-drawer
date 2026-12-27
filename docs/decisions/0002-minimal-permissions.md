# ADR 0002: User-triggered capability grants

Status: superseded in part by [ADR 0004](0004-toolbar-status.md). Date: 2026-09-15.

Use only activeTab, scripting, and storage in production. A toolbar interaction provides temporary active-page access; explicit Draw injects once. No persistent host access, background worker, automatic content script, or public extension resources are needed. A manifest audit rejects capability drift and test identity/host leakage. Browser tests may need an isolated exact-host permission to reproduce toolbar-granted access; their build never replaces production output.

The concrete test configuration is `wxt.e2e.config.ts`, emitting `.output/e2e/chrome-mv3`. It adds a fixed public key (deterministic extension ID without a worker) and a grant for only the target HTTPS host. There are no runtime test hooks. Production `wxt.config.ts` never imports this test configuration. Browser E2E is followed by a fresh production build and manifest audit.

**Current interpretation.** The original delivery check compared an extracted archive with the production inventory. The [current build contract](../specs/build-and-release.md) reconstructs the deterministic ZIP from the verified production directory and compares bytes without extracting untrusted paths. The user gesture requirement for Draw remains in force.
