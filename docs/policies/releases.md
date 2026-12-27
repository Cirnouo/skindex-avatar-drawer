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

1. Obtain permission to configure the upstream repository. Restrict both GitHub environments to the `main` branch, exclude tags and disable administrator bypass. Keep `edge-upload` free of deployment reviews. For `edge-submit`, name the required reviewers as individual users. Enable prevention of self-review when another reviewer is available. With a single maintainer, allow self-review so the person who starts the workflow can also review it.
2. With separate authorization, enable Partner Center API v1.1 for the existing publisher. Verify the [fixed product GUID](../../tooling/edge-update.ts) in Partner Center. The public extension ID serves a different purpose. Set `EDGE_CLIENT_ID` and `EDGE_API_KEY` as environment secrets in each environment. Rotate the key before expiry. Never put credentials in repository files, workflow inputs or logs. A shared key may permit both operations at Microsoft, so protect the workflow and both environments.

### Each update

1. Before publishing, resolve pending edits and outstanding reviews in Partner Center and obtain approval for this version's Edge upload. Follow the [automatic dispatch and off-switch procedure](repository-governance.md#starting-an-edge-upload-after-publication). Inspect the latest immutable stable release and its checksums. For authorized manual recovery only, run **Edge store update** on `main` with the exact tag and the Chromium ZIP's 64-digit lowercase SHA-256.
2. Check the upload job and its `edge-receipt-<run ID>-<attempt>` artifact. The [receipt](../../tooling/edge-receipt.ts) in `receipt.json` records the product GUID, release ID, tag and commit, Chromium asset ID and digest, Edge run ID, attempt, workflow commit and successful Microsoft operation ID. The workflow requests 30 days of retention.
3. While `edge-submit` awaits review, confirm the publisher, product, version, permissions, screenshots in all five languages and every other pending change in [Partner Center](https://partner.microsoft.com/dashboard/microsoftedge/public/login). Obtain permission for any draft changes. Keep other editors out until submission finishes. GitHub approval allows the job to run. Microsoft [submits the current saved draft](https://learn.microsoft.com/en-us/microsoft-edge/extensions/update/api/addons-api-reference#publish-the-product-draft-submission), which can change even after the last check.

Both jobs check the latest stable release and resolve its tag independently of the `main` commit used to dispatch the workflow. Later documentation changes can advance `main`. The tag commit must have complete successful CI and CodeQL main pushes and unexpired build evidence for all three browsers. Both original Chrome and Edge ZIP digests must match Chromium. The Firefox digest must match its own release asset. The jobs verify the downloaded Chromium bytes and checksum file without rebuilding.

The [local gallery tool](../../tooling/edge-screenshots.md) can update the five screenshot sets while deployment is pending. A missing or expired session leaves the task paused. Review the shared tile and any other outstanding changes separately.

### Authorize one Edge submission

1. In Codex, present the repository, version, Edge run ID and link, attempt, `edge-submit` environment ID, package SHA-256, draft details, five-language screenshot checks and other changes. Wait for explicit owner approval for this submission. Approval of development, publication on GitHub or package upload gives no permission to submit.
2. Immediately before acting, recheck the draft read-only and confirm the same latest release, run, attempt, receipt and [pending deployment](https://docs.github.com/en/rest/actions/workflow-runs#get-pending-deployments-for-a-workflow-run). Using the maintainer's existing local GitHub CLI identity, verify that the user is a designated reviewer and `current_user_can_approve` is true. Stop if anything changed, evidence is incomplete, authentication needs interaction or another reviewer is required. Report the reason and obtain fresh confirmation if the reviewed state changes.
3. Only then may the agent use local `gh api` to [approve the deployment](https://docs.github.com/en/rest/actions/workflow-runs#review-pending-deployments-for-a-workflow-run) for that run with `state` set to `approved` and only that environment ID in `environment_ids`. GitHub records the authenticated user and cannot verify chat authorization. Keep the conversation private. Fine-grained tokens need Actions read access for inspection and Deployments write access for review. Never give a personal approval token to CI or the screenshot tool. Alternatively, the eligible reviewer can approve that one deployment in GitHub Actions after the same checks and authorization.

The submission job checks the receipt digest against the upload job output, rechecks the upload operation and requires [one eligible approval](../../tooling/edge-approval.ts) for this first attempt and environment. The [Edge tests](../../tooling/edge-update.test.ts) exercise the workflow file with simulated services. A successful submission still requires Microsoft certification. Confirm the live version separately.

### Recover an uncertain Edge request

- Stop after a timeout, lost response or conflicting evidence. Do not repeat the write. For an uncertain GitHub approval, inspect the [review history](https://docs.github.com/en/rest/actions/workflow-runs#get-the-review-history-for-a-workflow-run), pending deployment and job state before taking any action.
- For a Microsoft request, use the operation ID in the job summary when available to read the [upload status](https://learn.microsoft.com/en-us/microsoft-edge/extensions/update/api/addons-api-reference#check-the-status-of-a-package-upload) or [submission status](https://learn.microsoft.com/en-us/microsoft-edge/extensions/update/api/addons-api-reference#check-the-publishing-status). Reconcile the result with the actual draft and certification state. An upload may have succeeded even when the receipt is missing. If the outcome remains uncertain, leave the draft untouched.
- Reruns are blocked. Never reuse another run's approval or receipt. For expired evidence, a superseding release or a confirmed failure, resolve the cause, review the applicable release and draft again and obtain separate permission before any fresh dispatch.
