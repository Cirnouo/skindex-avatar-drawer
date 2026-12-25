# preferences

Language/theme choices and browser sync persistence.

The preferences domain maintainers own these direct children:

- `CONTEXT.md`: glossary.
- `AGENTS.md`: implementation and test constraints.
- `store.ts` and `store.test.ts`: sync-storage boundary, sanitized immutable snapshots, immediate session choices, warning codes, subscriptions, and ordered persistence.
- `theme.ts` and `theme.test.ts`: browser system-theme resolution, manual overrides, change notifications, and listener disposal.

Create one store per popup with `createPreferenceStore(browser.storage.sync)`. Its `SyncStorage` interface is structurally compatible with WXT's browser storage; tests use a stateful in-memory boundary. Await `load()` during startup before enabling settings. `getSnapshot()` returns immutable `{ language, theme }`, both initially `auto`. Invalid or missing persisted fields independently become `auto`; reads request only the centralized shared language/theme keys and never repair storage implicitly.

`setLanguage(value)` and `setTheme(value)` apply the typed enum and synchronously notify subscribers before awaiting persistence. Each save writes only the two exact enum values under `STORAGE_KEYS`. Writes are serialized so older requests cannot finish after newer requests. A failed write resolves to `{ warning: "storage-write-failed" }` and leaves the chosen session values active; later saves still run. A failed read returns `{ warning: "storage-read-failed" }` without replacing the current snapshot. Success returns `{ warning: null }`. A read started before a manual change cannot overwrite that session choice. Popup composition maps warning codes through the runtime catalog and owns warning visibility.

`subscribe(listener)` returns an unsubscribe function and does not send an initial notification: read `getSnapshot()` for initial rendering. Keep subscribers synchronous and nonthrowing. No storage-change watcher is installed; a new popup loads saved settings again.

Every `load()` invocation and manual setting change advances one monotonic generation. Only a read whose generation is still current can apply a snapshot or notify subscribers. A newer load supersedes older loads immediately, even if it later fails; a manual change supersedes every pending load. Each load returns its own storage outcome (`warning: null` for a successful read, `storage-read-failed` for a failed read), including stale loads, but returns no stored values. Consumers that overlap loads should use the newest invocation's result for warning visibility.

Create `createThemeController(preference)` after loading settings. Its optional second argument is the `matchMedia` boundary for tests; production defaults to the browser's bound `globalThis.matchMedia`. `getTheme()` yields `light` or `dark`. Auto queries `(prefers-color-scheme: dark)`, follows live changes, and falls back to light when the browser cannot resolve the setting. Manual choices ignore media changes; switching to auto reads the current media result immediately. `setPreference` applies changes; `subscribe` reports only changed resolved themes and returns an unsubscribe function. Call `dispose()` when the popup is torn down to remove the exact media listener and all consumer subscriptions. Disposal is safe to repeat; the disposed controller is not reused.

The store and theme controller import shared contracts only. Locale resolution and all visible warning text belong to i18n; popup composition connects the domains.
