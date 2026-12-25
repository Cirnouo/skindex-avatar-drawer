# Security and privacy

Production uses Manifest V3 and exactly `activeTab`, `scripting`, `storage`. No host or optional host permissions, content scripts, background/service worker, web-accessible resources, analytics, telemetry, external fonts, remote fetches, uploaded logs, or stored image data. Draw rechecks the exact HTTPS `www.minecraftskins.com/avatar-maker` page after removing trailing slashes; query/hash do not affect eligibility.

Accept a decodable PNG with its eight-byte signature, at most 5 MiB, exactly 64×64 pixels. Process locally; no Python/Pillow, scaling, cropping, legacy 64×32 format, remote URL import, avatar export, or matrix export. Never show raw internal exceptions; map structured errors to localized catalog entries.

Only explicit user Draw may invoke one MAIN-world transaction. Preflight the private editor contract, snapshot pixels/history/steps, commit and verify, then roll back and verify on failure. Pass serializable JSON data and explicit constants. Never query/click Save, invoke `saveAvatar()`, send fetch/XHR/POST, submit forms, or navigate. The only popup navigation allowed is a user activating the editor link on the unavailable screen. Open exactly `TARGET_URL` in a new active tab without changing the original tab, sending data, or transferring its access. Reopening the popup checks the active tab. The user alone invokes native Save. Test fixtures may simulate Save and capture a local POST; never use real account data. Test-only host grants or extension identity must not appear in production artifacts.

Review dependency and permission changes explicitly. Report vulnerabilities privately to the repository owner without account data, skins, or secrets; do not add secrets to issues, logs, fixtures, or commits.
