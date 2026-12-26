# Skin conversion

A single static 64×64 PNG of up to 5 MiB produces a local 8×8 avatar matrix. The [glossary](../glossary.md#skin-and-color) gives the two head coordinates.

The current implementation is in [`decode.ts`](../../src/skin-conversion/decode.ts), [`png.ts`](../../src/skin-conversion/png.ts), [`compose.ts`](../../src/skin-conversion/compose.ts), [`values.ts`](../../src/skin-conversion/values.ts), [`result.ts`](../../src/skin-conversion/result.ts). The unit cases are in [`decode.test.ts`](../../src/skin-conversion/decode.test.ts), [`png.test.ts`](../../src/skin-conversion/png.test.ts), [`compose.test.ts`](../../src/skin-conversion/compose.test.ts), [`values.test.ts`](../../src/skin-conversion/values.test.ts).

## Values and composition

Public consumers call `convertSkinFile(file)` from `decode.ts`. It resolves to `{ ok: true, value: AvatarMatrix }` or `{ ok: false, error: AppErrorCode }`. Dimension mismatches include numeric `dimensions` from a validated PNG header or decoded bitmap so the popup can explain the mismatch without reading the file again. Pure consumers/tests use `convertDecodedSkin({ width, height, data })` and `composePixel(base, overlay)` from `compose.ts`. Constructors in `values.ts` accept unknown input and return the same result shape. Hex constructors require uppercase `#RRGGBBAA`. Transparent colors normalize to `#00000000`.

For byte alpha values `a` (overlay) and `b` (base), the unrounded alpha numerator is `A = 255a + b(255-a)`. Each output color is `(255a × overlayColor + b(255-a) × baseColor) / A`, and output alpha is `A / 255`. Each rational is rounded once to nearest integer with exact ties upward. All intermediate integers are exactly representable. A zero `A` produces transparent black.

## Browser boundary

All browsers use `createImageBitmap` without premultiplication, resizing or color conversion. Chrome and Edge require an OffscreenCanvas with verified float16 backing. Firefox copies the native bitmap's packed color plane through [VideoFrame](../../src/skin-conversion/straight-pixels.ts) in a secure context. It verifies dimensions, format and stride, restores RGBA channel order and closes each frame. Unexpected formats or unavailable precision return `decode-failed`. A premultiplied 8-bit canvas would destroy low-alpha RGB.

The pure functions perform all head extraction and composition. PNG container checks and bounded `DecompressionStream` processing reject malformed or truncated data before decoding. The validated IHDR layout determines the exact decompressed byte count. Each scanline has one filter byte plus the packed samples rounded up to a whole byte. For Adam7, apply that calculation separately to every row of each nonempty pass. Surplus output cancels the stream immediately, and short output is rejected at completion. [Browser cases](../../e2e/skin-conversion.spec.ts) use a local document and in-memory fixtures. [Plane tests](../../src/skin-conversion/straight-pixels.test.ts) cover supported formats and failure cleanup.

## When changing this domain

Keep extraction and composition pure. Validate signature, type, size, dimensions, chunk bounds, CRC, IDAT order and animation before decoding. Cover coordinate edges, partial alpha and exact rounding. Release every decoded bitmap even on failure. Use [in-memory Chromium fixtures](../../e2e/skin-conversion.spec.ts) for the real File and canvas boundary. Keep scaling, cropping, persistence, export and page access outside this path.
