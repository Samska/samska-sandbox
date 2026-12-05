# Project Handoff

Compact, current-state handoff notes. Each entry records only confirmed state changes, decisions, evidence, pending items, and the next step.

Update rule: this snapshot must be updated in the same change when project state, durable decisions, active work, or the next step changes. It must not be updated for routine per-Issue progress, transient branch or working-tree details, or every completed Issue; completed work stays condensed to durable outcomes, and superseded details are removed. It is a project snapshot, not a per-Issue work log or conversation archive. The history up to v1.0.0 is kept unchanged in [handoff history](docs/releases/handoff-history-through-v1.0.0.md).

## Current state (2026-11-28)

- **Product.** Samska Store, a single-owner store: the administrator is the only user, there is no sign-up, orders are approved at checkout and the administrator sets their status, and the catalog is a fixed set of 18 example Products with Bench illustrations. Data is synthetic and there is no payment.
- **v1.3.0 "Performance and Visibility"** is prepared and awaiting publication ([release notes](docs/releases/v1.3.0.md)): JSON logs, OpenTelemetry traces and metrics to Grafana Cloud, a dashboard and alert rules as code, a k6 baseline, a Product name index, ETag caching and Lighthouse budgets. Owner actions: import the dashboard and alerts in Grafana and fire them on staging, run the `Load test` workflow on staging.
- **v1.2.1 "Case Study and Foundations"** is published ([release notes](docs/releases/v1.2.1.md)): the `/case-study` page and the cross-cutting tracks (setup script and dev container, pre-commit checks, governance and threat-model reviews, milestones), shipped alongside the planned v1.3 scope. **v1.2.0 "A Better Store"** before it is published ([release notes](docs/releases/v1.2.0.md)); v1.1.0 "Solid Ground" before it ([release notes](docs/releases/v1.1.0.md)). Production, <https://store.samska.dev>, deploys from `main` on Railway, so every merge into `main` goes live. Staging, <https://staging.samska.dev>, follows the permanent `staging` branch (no `release/x.y` branches any more).
- **Delivered in v1.1:** Dependabot, ESLint, Prettier and Spotless checks in CI, axe accessibility checks, sessions stored in PostgreSQL (cookie `SESSION`), automatic removal of tool attribution lines from pull request bodies, optional two-step sign-in (TOTP) for the administrator ([ADR 0023](docs/adr/0023-adopt-optional-totp-for-the-administrator.md)), a growing wait after repeated failed sign-ins, a post-deploy smoke test with a scheduled uptime check, and the [operations runbook](docs/OPERATIONS.md). After the release, SS-121 added a daily encrypted production database backup with a restore check.
- The plan and the status of each item are in the [roadmap](docs/ROADMAP.md).

## Decisions that still apply

- Repository documentation outranks conversation and session memory ([AGENTS.md](AGENTS.md)). Build and pull request creation need no separate approval; merging into `main` needs the owner's explicit authorization; a user-facing feature needs an owner-approved prototype under [docs/design/](docs/design/samska-store/README.md) first.
- Work for the next release lands on the permanent `staging` branch, which staging follows and which is never deleted; the release is one pull request from `staging` into `main` with the owner's authorization, then tagged, then `main` is merged back into `staging`.
- Commits and pull requests carry no tool attribution; the cleanup workflow removes it from pull request bodies ([GitHub](docs/GITHUB.md)).
- The `CUSTOMER` role remains as the non-administrator role that authorization tests rely on; no code path creates one in production.
- Two-step sign-in is optional and needs the deployment secret `SAMSKA_SECURITY_TWO_STEP_KEY` (see [Deployment](docs/DEPLOYMENT.md)); without it the Security screen says it is not configured.

## Pending

- Owner actions: run `scripts/setup-database-backup.ps1` once (secret and variable for the daily backup, SS-121) and practise a restore; Railway alerts and the two-step key variable in production and staging.
- SS-141 retired the VPS and Caddy path (ADR 0029 records the single-user decision); deployment is Railway only.

## v1.2 "A Better Store"

Published 2026-11-29 (all of Issues SS-126 to SS-147; the full list is in the [release notes](docs/releases/v1.2.0.md) and the [roadmap](docs/ROADMAP.md)). The 1.2.0 tag was created by the owner from the PC because cloud sessions cannot create tags, and the Release workflow created the GitHub Release. `staging` is brought level with `main` after each release by a pull request that merges `main` into it.

## Next step

The owner authorizes the release pull request (merge commit) and the `v1.3.0` tag; then v1.4 is chosen from the roadmap. Also pending: re-upload `docs/images/social-preview.png` in repository settings. Pending owner actions: the daily backup setup and a restore practice (SS-121), Railway alerts, the two-step key in production and staging, and reading the Portuguese wording in `web/src/i18n/messages.pt-BR.ts` on a phone.
