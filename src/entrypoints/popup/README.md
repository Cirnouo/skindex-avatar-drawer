# Popup entrypoint

Popup maintainers own `index.html` (document shell and stylesheet link) and `main.ts` (production domain wiring). Product orchestration and UI modules belong in `src/popup`; this entrypoint only supplies the real browser, storage, and conversion adapters.
