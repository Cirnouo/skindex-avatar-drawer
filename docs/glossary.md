# Glossary

## Skin and color

- **Skin** — A 64×64 PNG input.
- **Decoded skin** — Width, height and a row-major RGBA byte buffer.
- **Base head** — The face at inclusive coordinates x=8…15, y=8…15.
- **Overlay head** — The face overlay at x=40…47, y=8…15.
- **Source-over** — Alpha composition with the overlay above the base head.
- **RGBA pixel** — Red, green, blue and alpha channels, each an integer from 0 to 255.
- **Hex RGBA** — A validated uppercase `#RRGGBBAA` value.
- **Avatar matrix** — Eight rows of eight hex RGBA pixels in display order.
- **App error code** — A stable failure identifier with a localized message.
- **Conversion result** — A validated value or an app error code.

## Editor

- **Target page** — The HTTPS Skindex Avatar Maker page.
- **Page contract** — Serializable target, selector, dimension, module and history assumptions used for drawing.
- **Draw transaction** — One synchronous edit with verification and rollback on failure.
- **History step** — A position in the shared `cPushArray` represented by `cStep`.
- **Native Save** — The website’s user-operated save action.

## Preferences and language

- **Language preference** — `auto`, `en`, `zh-CN`, `zh-TW`, `ja`, `ko` or `ru`.
- **Theme preference** — `light` or `dark`.
- **Session choice** — A preference applied in memory for the current popup.
- **Sync warning** — A persistence problem that leaves the session choice active.
- **Runtime catalog** — The complete typed set of popup strings for one language.
- **Resolved locale** — The effective popup language, one of the six supported values in `LOCALES`.
- **Auto locale** — A locale resolved from the browser UI language.
- **Metadata locale** — Chrome’s extension name, description and toolbar title catalog.

## Popup states

- **checking-page** — Active tab eligibility is being resolved.
- **unavailable** — The popup has no eligible active page.
- **empty** — The page is eligible and no skin is loaded.
- **decoding** — Input validation and conversion are in progress.
- **ready** — A valid preview awaits explicit Draw.
- **drawing** — A draw request is in progress.
- **applied** — The edit succeeded and saving remains a separate website action.
- **error** — An operation failed with a localized explanation.
