# Versions, changelog, and releases

Use Semantic Versioning 2.0.0 with canonical `MAJOR.MINOR.PATCH` and no leading zeros. After 1.0, incompatible public changes increment major, compatible features increment minor, and compatible fixes increment patch. During 0.x, minor releases may change the evolving public contract. Document breaking changes explicitly. Prerelease and build metadata are allowed in release branch names. Use a supported numeric version in Chrome and keep `APP_VERSION`, package, WXT manifest and changelog in agreement. Reserve the `release` scope for indivisible version aggregation.

## Establish the comparison

Check authoritative published [GitHub Releases](https://github.com/Cirnouo/skindex-avatar-drawer/releases) and the actual distribution channel. Exclude drafts and prereleases. Confirm the latest stable version and its source revision before editing notes. Resolve ambiguous or unavailable evidence first. Dated entries, local tags and build artifacts alone do not prove publication. The historical `[0.1.0] - 2026-09-15` entry records the original packaged implementation.

Compare the final user-visible behavior with that stable revision. For a confirmed first release, describe the initial shipped behavior. Consolidate experiments, omit reverted changes and keep published sections intact. Record the source of the comparison in the PR. Keep `## [Unreleased]` first, followed by unique `## [VERSION] - YYYY-MM-DD` headings, newest first. Use meaningful bullet entries under the applicable Keep a Changelog categories Added, Changed, Deprecated, Removed, Fixed and Security. Review this judgment manually.

## Inspect an existing candidate offline

1. Require successful complete validation for the exact main commit and review the security checks. Pause publication on high or critical audit findings or an unavailable audit service. Identify the successful Browser E2E job, its run ID and attempt. Take both the commit and digest from that same artifact name. Retrieve that attempt’s production artifact and record the **inner WXT ZIP** SHA-256 from the job output. The artifact container has a different digest. Never substitute an earlier attempt or rebuild a candidate after approval.
2. In a clean checkout of the same full commit, install frozen dependencies. Put the verified `<browser>-mv3/` folder and its matching versioned ZIP directly under `.output/`. Keep the ZIP unchanged. Run `mise run release:check COMMIT ZIP_SHA256 PREVIOUS_VERSION BROWSER` with the full lowercase identifiers. Use `chrome` (default), `edge` or `firefox` and the digest of that target's archive. Supply `first` in place of the previous version only after confirming no stable publication exists. Repeat for each intended target.
3. The command checks repository policy, version progression, clean HEAD, inventory and digest locally. It trusts the supplied evidence for publication history and provenance. It cannot establish CI success or authorize a release. Preserve the MIT license and copyright. Deliver only the approved production pair.

A push, PR, merge, settings change, tag, GitHub Release, store submission or publication each requires appropriate explicit authorization. There is no automatic publication workflow. Do not replace published assets or rewrite their history.
