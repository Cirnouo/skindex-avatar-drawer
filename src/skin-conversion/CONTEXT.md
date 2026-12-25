# skin-conversion glossary

- Skin: a 64×64 PNG input.
- Base head: pixels x=8..15, y=8..15.
- Overlay head: pixels x=40..47, y=8..15.
- Avatar matrix: eight row-major rows of eight uppercase hex RGBA pixels.
- Decoded skin: width, height, and a row-major RGBA byte buffer.
- Source-over: alpha composition with the overlay above the base head.
- Conversion result: a validated value or a stable app error code.
