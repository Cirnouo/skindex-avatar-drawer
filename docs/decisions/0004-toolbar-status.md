# ADR 0004 · Toolbar page indicator

Accepted on 2026-12-28. This updates the background and host permission limits in [ADR 0002](0002-minimal-permissions.md).

Users need a hint before they open the popup. The original orange fox marks an Avatar Maker URL. Other pages use the same fox in grayscale. Both open the same popup. Only the explicit Draw action may inspect and change editor pixels.

The original gray icon included a red and white minus sign. Version 0.1.6 removes that badge to keep the fox visible at small sizes and make clear that the [popup remains available](../user-guide/README.md#load-the-extension).

Chrome and Edge use a service worker to register one `declarativeContent` icon rule at installation or update. The browser evaluates the URL with no host grant. Firefox lacks this API. Its event page uses the exact HTTPS host grant for `www.minecraftskins.com` to select the icon and reacts to permission changes. Revocation restores the original fox everywhere without prompting. Neither implementation needs the `tabs` permission, a content script or URL storage.

The indicator does not establish that the editor is ready. The popup checks the current URL independently and Draw verifies the editor contract. Production manifests, background entries and assets are checked by the [build audit](../specs/build-and-release.md).
