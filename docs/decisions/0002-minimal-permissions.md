# ADR 0002: User-triggered capability grants

Status: accepted. Date: 2026-09-15.

Use only activeTab, scripting, and storage in production. A toolbar interaction provides temporary active-page access; explicit Draw injects once. No persistent host access, background worker, automatic content script, or public extension resources are needed. A manifest audit rejects capability drift and test identity/host leakage. Browser tests may need an isolated exact-host permission to reproduce toolbar-granted access; their build never replaces production output.

The concrete test configuration is `wxt.e2e.config.ts`, emitting `.output/e2e/chrome-mv3`. It adds a fixed public key (deterministic extension ID without a worker) and a grant for only the target HTTPS host. There are no runtime test hooks. Production `wxt.config.ts` never imports this test configuration. Browser E2E is followed by a fresh production build/ZIP, manifest audit, and extracted-archive inventory comparison before artifacts are delivered.
