# Project Handoff

Compact, current-state handoff notes. Each entry records only confirmed state changes, decisions, evidence, pending items, and the next step.

Update rule: this snapshot must be updated in the same change when project state, durable decisions, active work, or the next step changes. It must not be updated for routine per-Issue progress, transient branch or working-tree details, or every completed Issue; completed work stays condensed to durable outcomes, and superseded details are removed. It is a project snapshot, not a per-Issue work log or conversation archive. The history up to v1.0.0 is kept unchanged in [handoff history](docs/releases/handoff-history-through-v1.0.0.md).

## Current state (2026-11-28)

- **Product.** Samska Store, a single-owner store: the administrator is the only user, there is no sign-up, orders are approved at checkout and the administrator sets their status, and the catalog is a fixed set of 18 example Products with Bench illustrations. Data is synthetic and there is no payment.
- **v1.0.0** is published ([release notes](docs/releases/v1.0.0.md)). Production, <https://store.samska.dev>, deploys from `main` on Railway, so every merge into `main` goes live.
- **v1.1 "Solid Ground"** is in progress on `release/1.1`. Work lands there through pull requests with green CI; the release merges into `main` once, only with the owner's explicit authorization. Staging, <https://staging.samska.dev>, follows the release branch. The plan and the status of each item are in the [roadmap](docs/ROADMAP.md).
- **Delivered on `release/1.1`:** Dependabot, ESLint, Prettier and Spotless checks in CI, axe accessibility checks on every screen in light and dark, sessions stored in PostgreSQL (the cookie is now `SESSION`, so everyone signs in once after the deploy), the automatic removal of tool attribution lines from pull request bodies, optional two-step sign-in (TOTP) for the administrator ([ADR 0023](docs/adr/0023-adopt-optional-totp-for-the-administrator.md)), a growing wait after repeated failed sign-ins, a post-deploy smoke test with a scheduled uptime check, and the [operations runbook](docs/OPERATIONS.md).

## Decisions that still apply

- Repository documentation outranks conversation and session memory ([AGENTS.md](AGENTS.md)). Build and pull request creation need no separate approval; merging into `main` needs the owner's explicit authorization; a user-facing feature needs an owner-approved prototype under [docs/design/](docs/design/samska-store/README.md) first.
- Commits and pull requests carry no tool attribution; the cleanup workflow removes it from pull request bodies ([GitHub](docs/GITHUB.md)).
- The `CUSTOMER` role remains as the non-administrator role that authorization tests rely on; no code path creates one in production.
- Two-step sign-in is optional and needs the deployment secret `SAMSKA_SECURITY_TWO_STEP_KEY` (see [Deployment](docs/DEPLOYMENT.md)); without it the Security screen says it is not configured.

## Pending

- Owner actions: run `scripts/setup-database-backup.ps1` once (secret and variable for the daily backup, SS-121) and practise a restore; Railway alerts and the two-step key variable.
- Owner decisions: keep or retire the VPS and Caddy path; the P2 items of v1.1.
- The release `release/1.1` into `main`, with the owner's authorization, then the post-deploy smoke test and the reconciliation of the documents.

## Next step

Finish the open v1.1 items, then ask the owner to authorize the release merge.
