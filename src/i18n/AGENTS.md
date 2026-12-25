# i18n implementation constraints

All visible runtime text belongs in typed catalogs with key parity. Map zh, zh-CN, zh-SG, zh-Hans to zh-CN; English, Traditional Chinese, and unsupported locales fall back to en. Test case/underscore normalization and fallbacks. Runtime language switching must not depend on browser.i18n.getMessage. Never interpolate raw internal errors.

Follow root policies and read this domain's glossary before changing its public vocabulary. Update README ownership with new direct children.
