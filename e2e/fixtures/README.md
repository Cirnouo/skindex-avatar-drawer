# Browser fixtures

Testing maintainers own `editor.html` and `png.ts`. `editor.html` reproduces the two canvases, the live page's callable `_define` registry with `_define.modules["can-view-model"]`, both components with shared mutable history, native `cPush` duplicate/redo behavior, and Save's current-canvas `toDataURL("image/png", 1)` source with its history-length/step eligibility gate. The Save regression deliberately makes canvas and history PNGs differ, then compares the captured payload with both independently. Counters observe canvas writes, history pushes, and Save invocations. Its POST is intercepted by Playwright and never reaches a server. There is no real account data.

`png.ts` belongs to testing maintainers and constructs deterministic static/corrupt PNG byte buffers for conversion unit and real-browser tests. It encodes fixture colors directly, computes chunk CRCs, and compresses sample scanlines with Node's built-in zlib. It creates no files and has no Python dependency.

Its `layoutPng` helper and literal `PNG_LAYOUT_CASES` cover every legal static PNG color-type/bit-depth combination in noninterlaced and Adam7 form; expected lengths are independent of production layout arithmetic. Surplus byte/row fixtures retain valid container CRCs and zlib framing.
