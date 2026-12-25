# Workflows

CI maintainers own the following workflows.

- `ci.yml` validates commit policy, quality, the browser fixture and production artifacts.
- `codeql.yml` scans JavaScript/TypeScript and Actions on main, pull requests to main and a weekly schedule.
- `dependencies.yml` audits all locked dependencies weekly and on request.

See [quality and hooks](../../docs/policies/quality-and-hooks.md) for evidence and enforcement, and [release preparation](../../docs/policies/releases.md) for the limits of a verified build.
