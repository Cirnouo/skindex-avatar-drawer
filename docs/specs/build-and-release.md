# Build and release contract

The baseline is the current [mise tasks](../../mise.toml), [package pins](../../package.json), [production configuration](../../wxt.config.ts) and [test configuration](../../wxt.e2e.config.ts). [ADR 0001](../decisions/0001-wxt-mv3.md) records the WXT choice. [ADR 0002](../decisions/0002-minimal-permissions.md) sets the production boundary.

## Outputs by purpose

Production targets are desktop Chrome 148+, Edge 148+ and Firefox 140+. Each target has an unpacked directory under `.output/<browser>-mv3/` and a matching ZIP. Every build checks the manifest, directory and archive. The Firefox build supplies the stable Gecko identity required by sync storage and declares no data collection. All targets set MV3 explicitly and disable automatic source archives.

| Command                                     | Result and limits                                                                                                                                          |
| ------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `mise run build`                            | Creates a fresh directory and ZIP for every target. Use `build:chrome`, `build:edge` or `build:firefox` for one browser.                                   |
| `mise run build:e2e`                        | Builds `.output/e2e/chrome-mv3/` with the test key and host permission. Use only with [local browser fixtures](../../e2e/README.md).                       |
| `mise run check:manifest`                   | Audits the production manifests in all three directories.                                                                                                  |
| `mise run verify:package`                   | Checks the three existing directory and ZIP pairs without rebuilding.                                                                                      |
| `mise run release:preview VERSION BASELINE` | Verifies three local ZIPs and previews two release ZIPs and their checksums under `.reports/`.                                                             |
| `mise run release:check`                    | Checks a supplied revision, digest and version baseline offline. [Release preparation](../policies/releases.md) owns provenance and permission to publish. |

## What makes a valid pair

Append `:chrome`, `:edge` or `:firefox` to `build`, `check:manifest` or `verify:package` to select one target. The aggregate tasks run each browser once and stop on failure. The commands report each inventory and inner ZIP digest. For a public release, Chrome and Edge must have identical ZIP bytes. The [release process](../policies/releases.md) checks this before publishing a shared Chromium ZIP.

[The packaging adapter](../../tooling/package-cli.ts) runs WXT in a new directory inside this worktree per target. [The verifier](../../tooling/package.ts) requires exactly `<browser>-mv3/` and `skindex-avatar-drawer-v<version>-<browser>.zip` in that staging directory. It verifies them before moving the pair into place. On promotion failure it attempts to restore that target's previous pair. Preserve staging data for recovery if that restoration fails. Other targets remain independent. An interrupted batch can contain pairs from different revisions.

- The [manifest audit](../../tooling/audit.ts) checks MV3, the target’s minimum version and identity, product version, popup, icon paths, localized metadata and [capability limits](../policies/security-and-privacy.md).
- The root license, original SVG, four original PNG icons, two inactive toolbar PNGs and six Chrome locale catalogs must match their sources byte for byte. The popup HTML must reference one matching script and stylesheet. Those files, `background.js`, HTML and the manifest complete the inventory. Keep documentation outside `public/` because WXT copies its contents into the extension.
- The verifier rejects linked output, empty files and extra files. It sorts the inventory and uses the locked WXT encoder at level 9 to reconstruct the ZIP in memory. Exact byte comparison checks names, multiplicity and data without extracting any archive path. Even an equivalent repack can fail.

A matching pair alone cannot establish the origin of arbitrary script bytes. Bind the digest to the tested revision, run and attempt as described in [repository governance](../policies/repository-governance.md#ci). Review [package cases](../../tooling/package.test.ts), [configuration tests](../../tooling/configuration.test.ts) and [manifest cases](../../tooling/audit.test.ts) on layout or encoder changes.
