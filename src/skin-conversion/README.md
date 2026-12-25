# skin-conversion

Local PNG decoding and deterministic head composition.

The skin-conversion domain maintainers own these direct children:

- `CONTEXT.md`: glossary.
- `AGENTS.md`: implementation and test constraints.
- `result.ts`: success/error result vocabulary using shared `AppErrorCode`.
- `values.ts` and `values.test.ts`: validated, immutable RGBA pixels, uppercase hex RGBA, and strict row-major avatar matrices.
- `compose.ts` and `compose.test.ts`: pure decoded-buffer extraction and integer source-over parity cases.
- `png.ts` and `png.test.ts`: complete PNG signature/chunk/CRC validation, contiguous compressed image data, and exact filtered byte counts from IHDR layout (including packed samples and Adam7 passes).
- `decode.ts` and `decode.test.ts`: browser File adapter, resource lifetime, and structured failures.

Public consumers call `convertSkinFile(file)` from `decode.ts`. It resolves to `{ ok: true, value: AvatarMatrix }` or `{ ok: false, error: AppErrorCode }`. Pure consumers/tests use `convertDecodedSkin({ width, height, data })` and `composePixel(base, overlay)` from `compose.ts`; constructors in `values.ts` accept unknown input and return the same result shape. Hex constructors require uppercase `#RRGGBBAA`; transparent colors normalize to `#00000000`.

For byte alpha values `a` (overlay) and `b` (base), the unrounded alpha numerator is `A = 255a + b(255-a)`. Each output color is `(255a × overlayColor + b(255-a) × baseColor) / A`, and output alpha is `A / 255`. Each rational is rounded once to nearest integer with exact ties upward. All intermediate integers are exactly representable; a zero `A` produces transparent black.

The browser path requires `createImageBitmap`, `DecompressionStream`, and an OffscreenCanvas with verified float16 backing. A regular 8-bit premultiplied canvas can destroy low-alpha RGB, so unsupported precision returns `decode-failed`. The native decoder copies the whole skin once at its original size; the pure functions perform all head extraction and composition. PNG container checks and bounded decompression reject malformed/truncated data before decoding. The validated IHDR layout determines the exact decompressed byte count: each nonempty scanline/pass has one filter byte plus byte-ceiled packed sample bytes. Surplus output cancels the stream immediately, and short output is rejected at completion. Real Chromium coverage lives in `e2e/skin-conversion.spec.ts` and generates PNG inputs entirely in memory.
