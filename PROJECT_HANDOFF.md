# Project Handoff

Compact, current-state handoff notes. Each entry records only confirmed state changes, decisions, evidence, pending items, and the next step.

Update rule: this snapshot must be updated in the same change when project state, durable decisions, active work, or the next step changes. It must not be updated for routine per-Issue progress, transient branch or working-tree details, or every completed Issue; completed work stays condensed to durable outcomes, and superseded details are removed. It is a project snapshot, not a per-Issue work log or conversation archive. The history up to v1.0.0 is kept unchanged in [handoff history](docs/releases/handoff-history-through-v1.0.0.md).

## Current state (2026-11-28)

- **Product.** Samska Store, a single-owner store: the administrator is the only user, there is no sign-up, orders are approved at checkout and the administrator sets their status, and the catalog is a fixed set of 18 example Products with Bench illustrations. Data is synthetic and there is no payment.
- **v1.1.0 "Solid Ground"** is published ([release notes](docs/releases/v1.1.0.md)). Production, <https://store.samska.dev>, deploys from `main` on Railway, so every merge into `main` goes live. Staging, <https://staging.samska.dev>, follows the permanent `staging` branch (no `release/x.y` branches any more).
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
- SS-141 (in review) retires the VPS and Caddy path, which the Issue recommended; the owner confirms or reverses it in the pull request. The other P2 items left from v1.1 are v1.2 Issues.

## v1.2 "A Better Store"

The owner chose the full scope on 2026-11-28: all v1.2 candidate items plus the P2 items left from v1.1 (Issues SS-126 to SS-147, listed with the build order in the [roadmap](docs/ROADMAP.md)). Work lands on `staging`.

## Next step

Prototypes (SS-127) are merged. Pagination (SS-129) and the Market filters (SS-128) are merged into `staging`; the shipping address (SS-130) and the printable receipt (SS-131) are merged; the stock history and adjustments (SS-132) are merged; the Product gallery (SS-133) is merged; the Product variants (SS-135) are merged; the discount codes (SS-134) are merged; the audit log (SS-146), the catalog CSV (SS-136) and the web performance work (SS-140) are merged; the installable PWA (SS-139) is merged; the accessibility pass (SS-137) is merged; the Portuguese interface (SS-138, ADR 0028) is merged; the release workflow (SS-142), coverage reports (SS-143), the Firefox and WebKit journey (SS-144), the sharded CI (SS-145), the VPS retirement with `security.txt` and CSP reports (SS-141, pending owner confirmation) and the CodeQL notes (SS-147, alert count to confirm) are merged. Next: the `staging` to `main` promotion pull request for v1.2.0.
