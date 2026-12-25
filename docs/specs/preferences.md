# Preferences and appearance

The popup creates a store for language and theme. Sync storage can be unavailable, so each choice takes effect in the session before the write completes.

The current implementation is in [`store.ts`](../../src/preferences/store.ts), [`theme.ts`](../../src/preferences/theme.ts). The unit cases are in [`store.test.ts`](../../src/preferences/store.test.ts), [`theme.test.ts`](../../src/preferences/theme.test.ts).

## Storage and session choices

Create one store per popup with `createPreferenceStore(browser.storage.sync)`. Its `SyncStorage` interface is structurally compatible with WXT's browser storage. Tests use a stateful in-memory boundary. Await `load()` during startup before enabling settings. `getSnapshot()` returns immutable `{ language, theme }`, initially `auto` and `light` while loading. Missing or invalid language values use `auto`. Reads request only the shared language and theme keys. A fresh or legacy profile initializes the theme once as described below.

`setLanguage(value)` and `setTheme(value)` apply the typed enum and synchronously notify subscribers before awaiting persistence. A manual save normally writes both enum values under `STORAGE_KEYS`. After a failed read it writes only the changed field to protect the other stored choice. Writes are serialized so older requests cannot finish after newer requests. A failed write resolves to `{ warning: "storage-write-failed" }` and leaves the chosen session values active. Later saves still run. A failed read returns `{ warning: "storage-read-failed" }` without replacing the current snapshot. Success returns `{ warning: null }`. A read started before a manual change cannot overwrite that session choice. Popup composition maps warning codes through the runtime catalog and owns warning visibility.

`subscribe(listener)` returns an unsubscribe function and does not send an initial notification. Read `getSnapshot()` for initial rendering. Keep subscribers synchronous and nonthrowing. No storage-change watcher is installed. A new popup loads saved settings again.

Every `load()` invocation and manual setting change advances one monotonic generation. Only a read whose generation is still current can apply a snapshot or notify subscribers. A newer load supersedes older loads immediately, even if it later fails. A manual change supersedes every pending load. Each load returns its own storage outcome (`warning: null` for a successful read, `storage-read-failed` for a failed read), including stale loads, but returns no stored values. Consumers that overlap loads should use the newest invocation's result for warning visibility.

## Theme resolution

When the stored value is `light` or `dark`, use it directly. Otherwise, including legacy `auto`, sample `(prefers-color-scheme: dark)` on the first successful settings read. Fall back to light when the query fails or is unavailable. Persist just the resolved theme through the ordered write queue. An unsuccessful initial write leaves the theme usable for this session and reports a warning. A failed storage read does not cause an automatic write.

The popup does not subscribe to system appearance changes. Each explicit click switches the current value and persists the new one. Locale resolution and all visible warning text belong to i18n. Popup composition connects the domains.

## When changing this domain

Use the storage interface for tests. Cover malformed fields, overlapping reads, ordered writes, failures, initial system sampling, migration, reopening and disposal. Keep translations in [i18n](i18n.md) and rendering in the [popup](popup.md).
