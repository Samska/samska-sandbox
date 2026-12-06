# Roadmap

## How To Read This Roadmap

This document describes durable product and engineering direction. Execution
tracking belongs in GitHub Issues and the [Samska Sandbox Project](https://github.com/users/Samska/projects/1).
Roadmap scope does not authorize unrequested work or guarantee a technology
choice before evidence supports it.

## Work-Item Identifiers

SS identifiers are immutable historical work-item identities. An identifier is
allocated only when the corresponding GitHub Issue is created. Roadmap
capabilities do not reserve future SS identifiers, and existing Issues are
never renumbered.

## Versioning And Releases

Samska Sandbox uses Semantic Versioning at the product level. There is one
Samska Sandbox product release version; work-item identifiers and product
versions are independent. Releases are milestone-based rather than
Issue-based, and Git tags use `vMAJOR.MINOR.PATCH`.

Versions below `1.0.0` represent evolving, pre-stable product milestones. The
first release, `v0.1.0 — First Order`, was published on 2026-10-15 from commit
`23cebe2e08912d22f7364ad9f20198f9c92d2241` as a source-only release with
GitHub-generated archives and no additional assets; the annotated `v0.1.0` tag
is immutable. Its preparation (SS-040) and dependency remediation (SS-041) are
complete, and the [release notes](releases/v0.1.0.md) are reconciled to the
published state. `v1.0.0 — Secured Public Demo`, the first stable version, was
published on 2026-11-28 from commit `22ee15fb4d7474dabaafe678d0cbc6cc62e38963`
([release notes](releases/v1.0.0.md)). See [Releasing](RELEASING.md) for the
publication sequence and the post-publication reconciliation.

## History

The work from v0.1.0 to v1.0.0 (the first-order journey, the future product sequence, the MVP boundaries and the release plan to v1.0.0) is kept unchanged in the [roadmap history](releases/roadmap-history-through-v1.0.0.md). Each release's own notes are in [releases](releases/).

## Beyond v1.0.0

Decided on 2026-11-28 at the owner's request: after 1.0 the roadmap covers the whole project, not only features. This section replaces the earlier directional table, whose themes (Redis, RabbitMQ, React Native, microservices and others) are kept as the "Candidate pool" below and stay unscheduled until measured evidence exists.

Starting point (v1.0.0): a single-owner store on Railway at `store.samska.dev`; orders are approved at checkout and the administrator sets their status; a fixed catalog of 18 example Products with Bench illustrations; PostgreSQL holds all state; sessions, rate limits and request metrics live in one process; there is no Dependabot, code scanning, linter, accessibility automation, pagination, backup schedule or uptime monitor yet. Those gaps drive the order below.

Rules for every release: each release is a milestone with a theme, scope and exit criteria; a user-facing item needs an owner-approved HTML prototype before Build; work lands on the permanent `staging` branch and the release merges into `main` once, then is tagged; priorities are P1 (do first), P2 (do if the theme has room), P3 (candidate). Items are one line with the reason; Issues receive their SS identifier only when created.

### v1.1 — Solid Ground (trust what is already live)

Exit criteria: the live store can be restored from a backup, is watched, and every pull request is scanned and checked for accessibility.

| Area | Pri | Item | Why | Status |
| --- | --- | --- | --- | --- |
| Infra and ops | P1 | Scheduled PostgreSQL backups stored outside Railway, plus a documented restore drill | The only copy of Orders and accounts is one database; `backup.sh` was never exercised on the hosted setup | Done (SS-121): daily encrypted dump on GitHub Actions with a restore check; the owner runs the one-time setup and a restore drill |
| Infra and ops | P1 | External uptime and health monitor with a notification for `store.samska.dev` | Today an outage is noticed only by visiting | Done (SS-117): scheduled smoke test from GitHub Actions, active once on `main` |
| Infra and ops | P1 | Deploy from `main` with a post-deploy smoke test (sign in, list Products, place and cancel an Order) | Deploys currently trust CI only; a smoke test catches configuration mistakes such as the resolver 502 | Done (SS-117): read-only checks; signing in and placing an Order are not part of it |
| Infra and ops | P2 | Decide whether to keep or retire the VPS/Caddy path | It is documented but unexercised; carrying it has a cost | Moved to v1.2: SS-141 |
| Security | P1 | Dependabot for Maven, npm, Docker and Actions; CodeQL; secret scanning; pin Actions by SHA | No automated dependency or code scanning exists | Partly: Dependabot (SS-106) and Actions pinned by SHA; secret scanning by GitGuardian; CodeQL not added (moved to v1.2: SS-147) |
| Security | P1 | Sessions stored in PostgreSQL | Every restart or deploy signs the owner out and drops rate-limit state | Done (SS-111) |
| Security | P1 | Optional TOTP second factor for the administrator | The owner's account controls Orders and the catalog and has only a password | Done (SS-113 design, SS-115) |
| Security | P1 | Progressive sign-in lockout per client address | Deferred from the pre-1.0 review; the limiter is per process today | Done (SS-116) |
| Security | P2 | `security.txt`, CSP violation reporting, Admin audit log of status and catalog changes | Visibility into who changed what | Moved to v1.2: SS-141 (`security.txt`, CSP reporting) and SS-146 (audit log) |
| Quality | P1 | Automated accessibility checks (axe) in Playwright for every screen, light and dark | Accessibility is a stated principle and today it is manual | Done (SS-108) |
| Quality | P1 | ESLint, Prettier and a backend formatter wired into CI | There is no linter or formatter, so style drifts and mistakes reach review | Done (SS-107) |
| Quality | P2 | Coverage reporting (JaCoCo, Vitest) as information without a threshold | Shows where tests are thin; no threshold until the numbers are understood | Moved to v1.2: SS-143 |
| Quality | P2 | E2E on Firefox and WebKit for the main journey | Chromium only today | Moved to v1.2: SS-144 |
| CI/CD | P2 | Faster CI: Maven and npm caches, parallel jobs, Testcontainers reuse | Feedback time shapes how often the owner can merge | Moved to v1.2: SS-145 |
| CI/CD | P2 | Release workflow that builds notes and a GitHub Release from a tag | Publication is manual under RELEASING.md | Moved to v1.2: SS-142 |
| Docs | P1 | Cut `docs/ROADMAP.md` and `PROJECT_HANDOFF.md` down to current state; move history to release notes | `ROADMAP.md` carries paragraphs of SS-0xx history that bury the plan | Done (SS-119) |
| Docs | P1 | Operations runbook: deploy, roll back, rotate secrets, restore, rotate the administrator password | Knowledge now lives in chat and memory | Done (SS-118) |
| Docs | P2 | ADR index review: mark superseded ADRs and add the missing payment-removal and single-user decisions | Several ADRs describe removed behavior | Moved to v1.2: SS-141 |
| Cleanup | P1 | Remove code left by the single-user decision (customer role paths, reservation leftovers, simulated-courier copy) | Dead paths mislead readers and widen the attack surface | Done (SS-119): checked, no code to remove; the `CUSTOMER` role stays for authorization tests |

### v1.2 — A Better Store (product and design)

Status: published 2026-11-29 as v1.2.0; every item below is delivered.

Exit criteria: browsing, buying and administering feel like a complete small store, on phone and desktop.

Scope decided on 2026-11-28 by the owner: every candidate item is in, including the P3 items and the items first suggested for deferral (gallery, discount codes, variants, CSV, PWA), plus the P2 items left from v1.1. Because there is a single buyer, the commerce-rule items (discount codes, variants, CSV) are chosen for practice, not for need.

Gate: every item marked "Prototype" waits for owner approval of the v1.2 prototypes (SS-127: `design-system.html`, `v1-2-store.html`, `v1-2-admin.html` under [prototypes](design/samska-store/prototypes/)) before Build. Work lands on `staging`.

| Order | Issue | Item | Prototype | Notes |
| --- | --- | --- | --- | --- |
| 0 | SS-126 | Record this scope | No | This change |
| 1 | SS-127 | Design system page and prototypes for every v1.2 screen | Is the prototype | One round for the owner to approve |
| 2 | SS-129 | Server-side pagination and search for Products and Orders | Yes | Merged into `staging` (PR #294) |
| 3 | SS-128 | Market categories, search, sort and filters | Yes | Builds on SS-129; in review |
| 4 | SS-130 | Shipping address and order notes at checkout | Yes | Address remembered for the single buyer; merged |
| 5 | SS-131 | Printable order receipt | Yes | Print stylesheet only; merged |
| 6 | SS-132 | Low-stock indicator and Admin stock adjustments with history | Yes | History reused by variants; merged |
| 7 | SS-133 | Multiple images and gallery per Product | Yes | merged into `staging` |
| 8 | SS-135 | Product variants (size, colour) | Yes | in review; ADR 0024 |
| 9 | SS-134 | Discount codes | Yes | in review; ADR 0025 |
| 10 | SS-146 | Admin audit log | Yes | merged into `staging`; ADR 0026 |
| 11 | SS-136 | Catalog import and export (CSV) | Yes | merged into `staging`; ADR 0027 |
| 12 | SS-140 | Route-level code splitting and image optimization | No | merged into `staging`; first JavaScript 434.40 kB to 294.51 kB |
| 13 | SS-139 | Installable PWA | Yes | merged into `staging` |
| 14 | SS-137 | Full accessibility pass | No | merged into staging; checklist in docs/ACCESSIBILITY.md |
| 15 | SS-138 | Portuguese (pt-BR) interface | Yes (switch) | merged into `staging`; ADR 0028 |
| Any | SS-141 | Retire the VPS/Caddy path, ADR index review, `security.txt` and CSP reporting | No | merged into `staging` |
| Any | SS-142 | Release workflow from a tag | No | merged into `staging` |
| Any | SS-147 | CodeQL results and how to run it | No | merged into `staging`; alert count owner-verified |
| Any | SS-143 | Coverage reporting, information only | No | merged into staging |
| Any | SS-144 | E2E main journey on Firefox and WebKit | No | merged into `staging` |
| Any | SS-145 | Faster CI | No | merged into `staging` |

The design system page (originally a P1 Design item) is delivered inside SS-127 and kept beside the prototypes. The order is a proposal; the owner can reorder it.

### v1.3 — Performance and Visibility

Status: prepared as v1.3.0 (SS-157 to SS-165), awaiting publication; the log-shipping item below is deferred.

Exit criteria: the owner can answer "is it healthy and is it fast?" from data, and performance has budgets.

| Area | Pri | Item | Why |
| --- | --- | --- | --- |
| Observability | P1 | Structured logs and metrics shipped to a hosted viewer (Grafana Cloud or similar) | Metrics today reset on restart and live in one screen |
| Observability | P1 | OpenTelemetry tracing across web, backend and database | Request correlation IDs exist; traces show where time goes |
| Observability | P3 | Ship application logs to the hosted viewer through an OTLP log appender (deferred from v1.3; metrics and traces are live, logs stay in Railway) | Lets a trace open its log lines inside Grafana |
| Observability | P2 | Alerts on error rate, latency and failed health checks | Turns dashboards into action |
| Performance | P1 | Baseline load test (k6) of browse and checkout with recorded results | No performance number exists to improve against |
| Performance | P1 | Database indexes and query review driven by the load test | Pagination and filters add query patterns |
| Performance | P2 | Lighthouse CI with budgets for the web app | Prevents silent frontend regressions |
| Performance | P2 | HTTP caching with ETag for Product reads | Cheapest cache; do this before any Redis |
| Performance | P3 | Redis only if the baseline shows catalog read pressure | The old v0.3 theme, kept evidence-gated |

### v1.4 — Architecture and Data

Exit criteria: module boundaries are enforced by tests and the API is a documented contract.

| Area | Pri | Item | Why |
| --- | --- | --- | --- |
| Architecture | P1 | Enforce module boundaries with ArchUnit or Spring Modulith | ADR 0001 relies on convention only |
| Architecture | P1 | OpenAPI description generated from the backend; the web client typed from it | The contract is implicit in code and mocks |
| Architecture | P2 | In-process domain events and a transactional outbox | Decouples Order, Inventory and notifications without a broker |
| Architecture | P2 | Per-module package review for the modules that grew (Order, Operations) | Keeps the monolith modular |
| Data | P1 | Migration policy: expand-contract changes and a restore-then-migrate test | Flyway runs forward only |
| Data | P2 | Point-in-time recovery and retention rules | Beyond daily dumps |
| Data | P2 | Account data export and erasure for the owner | Practices data-governance habits on synthetic data |
| Data | P3 | Analytics views over Orders (daily sales, top Products) in Admin | First use of the data for decisions |

### v1.5 — Resilience and Reliability

Exit criteria: failure behavior is designed, measured and rehearsed.

| Area | Pri | Item | Why |
| --- | --- | --- | --- |
| Reliability | P1 | Service objectives (availability, checkout latency) and an error budget on the monitor | Defines "reliable" before improving it |
| Reliability | P1 | Failure-mode review and tests: database down, slow queries, deploy during checkout | Resilience needs known failure modes |
| Reliability | P2 | Graceful degradation: read-only Market when writes fail; clear UI errors | Turns outages into understandable states |
| Reliability | P2 | Rate limiting that survives restart and instance count (PostgreSQL or Redis) | Limits are per process today |
| Reliability | P3 | Small, safe chaos experiments in a staging copy | Only once monitoring and runbooks are trustworthy |
| Infra and ops | P2 | Staging environment from a branch deploy, with infrastructure as code for Railway | Repeatable environments; makes failure tests safe |

### Cross-cutting tracks (any release)

| Area | Item | Why |
| --- | --- | --- |
| Portfolio | Case-study page on the site: goals, architecture diagram, key ADRs, screenshots, what was learned | The project doubles as a portfolio piece. Done (SS-148): `/case-study` |
| Portfolio | README and repository social preview kept current with each release | First impression for readers. Done (SS-149); a step in the release checklist, the owner uploads the image |
| Governance | Labels and GitHub milestones per release; Project board fields aligned with the release plan | Makes this roadmap visible in tracking. Milestones done (SS-150); Project board fields are the owner's |
| Governance | Review `AI-GOVERNANCE.md` yearly and after each release; trim rules that no longer pay for themselves | Process should shrink as trust grows. First review done (SS-151); repeat yearly |
| Learning | Keep `docs/learning/` notes only for decisions worth teaching; link them from ADRs | Prevents note sprawl. Done (SS-151) |
| DX | Dev container and one-command local setup; script to reset local data | New machine, new session or new agent starts fast. Done (SS-152) |
| DX | Pre-commit checks for formatting and secrets | Catch problems before CI. Done (SS-153) |
| Security | Yearly threat-model refresh and dependency-risk review | Keeps the threat model true. First refresh done (SS-154); repeat yearly |

### Candidate pool (unscheduled, evidence-gated)

RabbitMQ or another broker (when synchronous workflows become slow or fragile), React Native (a justified mobile need), simulation engine, data engineering pipelines, chaos engineering at scale, evaluation of service extraction (v2.0, only with independently evolving boundaries and operational evidence). Real payments, real couriers and email are not planned; the store stays synthetic.

Any significant change to this direction requires the relevant documentation
and, when architectural, an ADR update. See [ARCHITECTURE.md](ARCHITECTURE.md)
and [the ADR guide](adr/README.md).
