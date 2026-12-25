# skin-conversion implementation constraints

Keep extraction/composition pure. Browser decoding owns File/Blob and returns only validated values or structured errors. Test signature, dimensions, limits, coordinates, partial alpha, integer rounding, and transparency normalization before implementation. No persistence, page DOM, Python, scaling, cropping, networking, or export.

Validate complete PNG chunk bounds/CRC and reject animation before browser decoding. Bound native decompression and reject truncated streams even when the image decoder tolerates them. Preserve low-alpha RGB using a verified float16 canvas backing; missing browser support maps to `decode-failed`. Release every decoded bitmap on success and failure. Keep browser fixtures in memory and verify real decoding with the colocated domain tests plus `e2e/skin-conversion.spec.ts`.

Require decompressed output to equal the validated IHDR layout's exact filtered byte count. Include packed-sample byte rounding, one filter byte per nonempty scanline, and all nonempty Adam7 passes. Use the expected count as the hard streaming upper bound; reject both short and surplus data with `decode-failed`.

Follow root policies and read this domain's glossary before changing its public vocabulary. Update README ownership with new direct children.
