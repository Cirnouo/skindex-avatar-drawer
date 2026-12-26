# Versions, changelog, and releases

Use Semantic Versioning 2.0.0 with canonical `MAJOR.MINOR.PATCH` and no leading zeros. After 1.0, incompatible public changes increment major, compatible features increment minor, and compatible fixes increment patch. During 0.x, minor releases may change the evolving public contract. Document breaking changes explicitly. Prerelease and build metadata are allowed in release branch names. Use a supported numeric version in Chrome and keep `APP_VERSION`, package, WXT manifest and changelog in agreement. Reserve the `release` scope for indivisible version aggregation.

## Establish the comparison

Check authoritative published [GitHub Releases](https://github.com/Cirnouo/skindex-avatar-drawer/releases) and the actual distribution channel. Exclude drafts and prereleases. Confirm the latest stable version and its source revision before editing notes. Resolve ambiguous or unavailable evidence first. Dated entries, local tags and build artifacts alone do not prove publication. The original 2026-09-15 packaging entry in Git history predated public distribution. The maintainer confirmed 0.1.0 as the first public release. Its notes describe the complete candidate.

Compare the final user-visible behavior with that stable revision. For a confirmed first release, describe the initial shipped behavior. Consolidate experiments, omit reverted changes and keep published sections intact. Record the source of the comparison in the PR. Keep `## [Unreleased]` first, followed by unique `## [VERSION] - YYYY-MM-DD` headings, newest first. Use meaningful bullet entries under the applicable Keep a Changelog categories Added, Changed, Deprecated, Removed, Fixed and Security. Review this judgment manually.

## Inspect an existing candidate offline

1. Require successful complete validation for the exact main commit and review the security checks. Pause publication on high or critical audit findings or an unavailable audit service. Identify the successful Browser E2E job, its run ID and attempt. Take both the commit and digest from that same artifact name. Retrieve that attempt’s production artifact and record the **inner WXT ZIP** SHA-256 from the job output. The artifact container has a different digest. Never substitute an earlier attempt or rebuild a candidate after approval.
2. In a clean checkout of the same full commit, install frozen dependencies. Put the verified `<browser>-mv3/` folder and its matching versioned ZIP directly under `.output/`. Keep the ZIP unchanged. Run `mise run release:check COMMIT ZIP_SHA256 PREVIOUS_VERSION BROWSER` with the full lowercase identifiers. Use `chrome`, `edge` or `firefox` and the digest of that target's archive. Supply `first` in place of the previous version only after confirming no stable publication exists. Repeat for each intended target.
3. The command checks repository policy, version progression, clean HEAD, inventory and digest locally. It trusts the supplied evidence for publication history and provenance. It cannot establish CI success or authorize a release. Preserve the MIT license and copyright. Deliver only the approved production pair.

A push, PR, merge, settings change, tag, GitHub Release, store submission or publication each requires appropriate explicit authorization. The workflow automates draft preparation only. Do not replace published assets or rewrite their history.

## Rehearse without publishing

From a clean checkout, run `mise run build`, `mise run verify:package`, then `mise run release:preview 0.1.0 first` for the initial release. The preview compares the independently verified Chrome and Edge ZIPs byte for byte. A difference stops the release. It writes one unchanged `-chromium.zip` for both browsers, the original `-firefox.zip`, `SHA256SUMS.txt`, a Markdown preview and draft JSON to a new folder under `.reports/`. It never contacts GitHub. Its local commit and digests are for review only.

Use three numeric version components in the range 0 to 65535, excluding 0.0.0. The latest dated changelog section must use unique category headings and one nonempty bullet per line. Put older versions in descending order. The draft uses only that section. Keep the numeric version in the product and add one lowercase `v` to the tag and the version in every ZIP name.

## Release notes

Use the exact tag as the title. Under `## What's Changed`, keep the English categories and bullets from the reviewed version. When crediting first-time contributors, add a final `### New Contributors` category with reviewed `- @username …` entries. The renderer promotes it to a separate section. Omit it when empty. End with **Full Changelog** linking to the first tag's commit history or the comparison with the previous stable tag.

Keep build details in the Actions summary. The online draft embeds a hidden digest of the verified source evidence before the history link. A changed CI or CodeQL attempt, artifact ID or digest invalidates a previous draft even if the ZIP bytes match. The offline preview shows the public text without inventing that evidence.

## Prepare a GitHub draft

1. Confirm the distribution baseline and read the current [changelog](../../CHANGELOG.md). For the initial 0.1.0 candidate, the maintainer confirmed no public stable distribution and the repository had no published release. Recheck both before dispatch. For upgrades, supply the last stable numeric version. Review the exact main commit, all checks, CodeQL results and any outstanding alerts.
2. With explicit owner authorization, an administrator enables [immutable releases](https://docs.github.com/en/code-security/how-tos/secure-your-supply-chain/establish-provenance-and-integrity/prevent-release-changes) in the upstream repository before the first draft. On the maintainer's machine run `mise run release:admin` using the authenticated GitHub CLI. This read-only command checks the repository setting and open main scanning alerts. It must succeed. Compare its full SHA with the reviewed main commit. Stop on any mismatch, blocked service or missing permission.
3. Open **Actions → Release draft → Run workflow** on `main`. Enter the numeric version, `first` or the previous stable version, and the complete SHA from the preceding check. Supplying that SHA confirms the maintainer performed the check. The Actions token lacks the [administration permission](https://docs.github.com/en/rest/repos/repos#check-if-immutable-releases-are-enabled-for-a-repository) to verify this setting independently. Never give the workflow an administrator token.
4. The read job checks the frozen environment, audits all dependencies at high severity or above and selects the latest main push runs for CI and CodeQL at that SHA. It requires all five jobs in their respective attempts. The three artifact IDs are bound to the CI attempt by name, repository, commit and both digest levels. Each downloaded directory and ZIP is inspected with `release:check`. The write job downloads those same IDs again, rechecks provenance and ZIPs, and creates a draft with the proposed tag and full target SHA. It never builds, publishes or manages Git references.
5. Open the summary and confirm the draft ID, target, notes and exactly three uploaded assets. Compare names, sizes and SHA-256 digests against the verified inner ZIPs and the LF-terminated checksum file. The Chromium ZIP must match both the Chrome and Edge digests. The checksum list contains Chromium and Firefox in that order. Confirm there is no existing tag. Keep the draft private for final review.

## Recover without replacing files

- After GitHub confirms a draft creation or an upload, the workflow checks the draft by ID and reads the lists immediately. If only the new draft or the last confirmed file is missing from its list, it repeats the reads after 1, 2, 4, 8 and 16 seconds at most. It rechecks the source and draft after a delay before continuing. Conflicts, API errors and timeouts stop the run. The workflow never repeats a write.
- A complete matching draft is reused. A partial draft, changed baseline, unexpected tag, altered notes, wrong digest or ambiguous result stops the workflow. Inspect the release, tags and attachments using a maintainer account. A timeout can leave an incomplete upload. Do not blindly retry, overwrite or delete anything. Any cleanup needs separate owner approval.
- If a run was partial, rerun all jobs in the affected workflow. If its artifacts expired, obtain a fresh complete CI run on the same reviewed main SHA. Review the new evidence before dispatch. A different main SHA requires a new review.
- If the audit, scanning, repository setting or artifact service cannot be checked, resolve that failure and repeat the affected checks. Do not substitute a previous successful run.

## Publish only after approval

Immediately before publication repeat `mise run release:admin`, reconcile the full SHA and rerun the same draft request to verify the original evidence and assets. Inspect the draft contents and confirm the proposed tag is still absent. Publish that exact draft only with authorization. Confirm the public release reports `immutable: true`, the tag resolves to the reviewed commit and the three asset digests match. [GitHub locks the tag and assets after publication](https://docs.github.com/en/code-security/concepts/supply-chain-security/immutable-releases). The title and notes can still be edited. Ship any binary correction as a new version.

After the first stable public release, update the [five overview badges](../../tooling/readme/README.md#readme-badges) and their assertions together. Store submissions and Mozilla signing are separate from the draft workflow.

## Microsoft Edge updates

Use [Edge store update](../../.github/workflows/edge-update.yml) only after the owner has approved the specific release for Edge. It handles an existing listing through the [Microsoft Edge Add-ons API](https://learn.microsoft.com/en-us/microsoft-edge/extensions/update/api/using-addons-api). The first release with a shared Chromium ZIP is the earliest supported input. Earlier releases keep their original asset names.

### One-time setup

1. Obtain permission to configure the upstream repository. Create two GitHub environments named `edge-upload` and `edge-submit`. Restrict deployments to the `main` branch only, with no tags. Disable administrator bypass. Require a designated reviewer for `edge-submit`. Prevent self-review if another reviewer is available.
2. Enable Partner Center API v1.1 for the existing publisher with separate authorization. Keep `EDGE_CLIENT_ID` and `EDGE_API_KEY` as environment secrets in both environments. Never put them in repository files, workflow inputs or logs. Rotate the key before expiry. Verify the fixed Partner Center product ID against the listing before first use.

### Each update

1. Inspect the latest immutable stable release, its two checksums and the current Partner Center draft. Resolve any pending or in-review submission first. Run **Edge store update** on `main` with the exact tag and the Chromium ZIP's 64-digit lowercase SHA-256. The workflow verifies the immutable release, archive and checksum list without rebuilding the extension. It uploads the verified ZIP to the existing draft.
2. Pause at `edge-submit`. Check the release evidence in the upload summary. Open [Partner Center](https://partner.microsoft.com/dashboard/microsoftedge/public/login), confirm the version, permissions, languages and all pending changes. Update the promotional screenshots there as needed. The REST API submits the current draft and cannot pin it to the earlier upload. Keep other editors out of the draft until submission finishes.
3. Approve the pending deployment only after the owner approves submission. The job checks this run's approval history, verifies the release again and sends the current draft for certification. A successful submission still requires Microsoft's review. Confirm the live version separately.

On a failure, inspect the run and Partner Center before starting another request. The workflow polls operations for a bounded period, never retries a write and rejects reruns. If an upload succeeded but its response was lost, verify the draft manually before deciding how to proceed.
