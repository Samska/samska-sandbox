# Project Handoff

Compact, current-state handoff notes. Each entry records only confirmed state changes, decisions, evidence, pending items, and the next step.

Update rule: this snapshot must be updated in the same change when project state, durable decisions, active work, or the next step changes. It must not be updated for routine per-Issue progress, transient branch or working-tree details, or every completed Issue; completed work stays condensed to durable outcomes, and superseded details are removed. It is a project snapshot, not a per-Issue work log or conversation archive.

## SS-104 — v1.0.0 published

- Published 2026-11-28: [v1.0.0](https://github.com/Samska/samska-sandbox/releases/tag/v1.0.0) from commit `22ee15fb4d7474dabaafe678d0cbc6cc62e38963`. The final candidate verification of [Releasing](docs/RELEASING.md) was not run on that commit.
- State: Railway `web` and `backend` deploy from `main` at <https://store.samska.dev>. Older notes below that mention `release/1.0` are historical.

## SS-103 — Post-1.0 roadmap (#208)

- Owner approved (2026-11-28) a roadmap for v1.1 to v1.5 covering product, design, quality, security, operations, observability, CI/CD, architecture, data, documentation, DX, governance and portfolio, in [ROADMAP.md](docs/ROADMAP.md). Items are directional; an Issue and SS identifier are created per item when it is scheduled.
- Next step: owner picks the first v1.1 items.

## SS-099 — Remove the simulated payment (#189, v1.0.0)

- Build: Checkout has one "Place order" step and every Order is approved directly ([ADR 0021](docs/adr/0021-remove-the-simulated-payment.md)); `POST /api/orders` takes a `requestId` and the reviewed `cartRevision`; the Payment module, its tables, stock reservations, the "Payment not finished / Resume payment" notice and the attempt URLs are removed (migration `V11`); the Operations screen drops the approval rate; the footer no longer says data resets on restart.
- State: takes effect when `backend` and `web` redeploy from `release/1.0`; the migration drops the Payment data.

## SS-094 — Remove the demo reset (#191, v1.0.0)

- Build: the reset endpoint, scheduled reset, session registry and the Operations control are gone (the application can no longer erase Orders, accounts or stock); footer text corrected; every web response carries HSTS. Found in the second pre-1.0 review.
- State: remove `SAMSKA_DEMO_RESET_CRON` from Railway; the variable is no longer read, but until this ships the old service would still reset.

## SS-098 — Fixed example catalog (#197, v1.0.0)

- Build: 18 sample Products with owner-approved Bench illustrations (`art-*` keys, inline SVG); with `SAMSKA_DEMO_SEED_PRODUCTS=true` the backend adds the missing samples by name at start-up and never changes existing Products. The README no longer says the demo data resets daily.

## SS-097 — Administrator sets Order status (#196, v1.0.0)

- Build: the administrator sets each Order's status (Placed, Packed, Shipped, Delivered, Cancelled) from a new Admin Orders screen; each change is a row in `order_status_events` (`V12`), customers see the real timeline, and cancelling returns the stock. The simulated courier and `samska.shipping.*` are removed ([ADR 0022](docs/adr/0022-administrator-sets-order-status.md), supersedes ADR 0014). Design approved by the owner on 2026-11-28 (`docs/design/samska-store/prototypes/admin-orders.html`).
- Next step: merge into `release/1.0` when CI is green.

## SS-088 — Self-hosted fonts, favicon and metadata (#174, v1.0.0)

- Build: Archivo and IBM Plex Mono are served from `/fonts/` (the production CSP blocked the Google Fonts stylesheet, so the hosted site used fallback fonts); favicon, description and Open Graph text added; `deploy/verify-web-config.sh` checks font serving. Found in the pre-1.0 review.
- State: takes effect when `web` redeploys from `release/1.0`.

## SS-087 — Currency symbol (#172, v1.0.0)

- Build: every price shows `$` through the shared `formatAmount`; the design README records that this supersedes the "no currency symbol" assumption. Found in the pre-1.0 review.

## SS-086 — Empty the Cart on Order (#170, v1.0.0)

- Build: a newly created Order empties the account's Cart (replays do not); the web refreshes the Cart after creation; ADR 0007's "never clears the Cart" is superseded. Found in the pre-1.0 review.

## SS-084 — Illustrations for the sample Products (#165, v1.0.0)

- Build: six owner-approved Bench illustrations ([prototype](docs/design/samska-store/prototypes/product-art.html)) rendered inline from `art-*` media keys; the sample seed uses them and moves earlier, unedited samples to them at start-up. The three old photos stay available as media keys.

## SS-081 — Sample Products for the hosted demo (#158, v1.0.0)

- Build: `SAMSKA_DEMO_SEED_PRODUCTS=true` creates six synthetic Products when the catalog is empty; the demo reset keeps Products, so they survive the daily reset (test included).
- State: set the variable (and `SAMSKA_DEMO_RESET_CRON`) on the Railway `backend` after merge.

## SS-080 — Web resolver fix for Railway (#156, v1.0.0)

- Build: the first Railway deployment answered `502` on `/api` because nginx used Docker's `127.0.0.11` resolver; the web image now sets `NGINX_ENTRYPOINT_LOCAL_RESOLVERS=1` so it uses the container's DNS server; `deploy/verify-web-config.sh` checks it.
- State: takes effect when `web` redeploys from `release/1.0`.

## SS-079 — Backend image fix and image builds in CI (#154, v1.0.0)

- Build: the backend image installs `unzip` (the Maven wrapper failed its checksum without it) and sets `mvnw` executable; CI builds both images; first-deployment notes added to [Deployment](docs/DEPLOYMENT.md).
- State: the Railway `web` service is up in private mode; the backend deploys once this is merged on `release/1.0`.

## SS-078 — Theme switch (#151, v1.0.0)

- Build: Auto, Light and Dark control in both headers; the choice pins `data-theme`, is remembered in the browser and applied before first paint by `web/public/theme-init.js`. The Bench prototype header carries the same control. Requested by the owner while validating `release/1.0`.

## SS-077 — Empty-state design fix (#149, v1.0.0)

- Build: shared `EmptyState` (Bench dashed outline, centred, icon, action) used by the Admin list, Cart and Checkout; the outdated "no access control" sentence is gone from the Admin header and README. Found by the owner while validating `release/1.0`.
- Gap: Market and orders empty states stay left-aligned; recorded in the learning note.

## SS-076 — Railway deployment (#148, v1.0.0)

- Build: the web image renders nginx at start-up from `PORT`, `API_UPSTREAM` and the container's DNS server, applies private mode itself (`WEB_ACCESS`, fails closed) and exposes `/healthz`; the backend honours `PORT`; `railway.json` per service; Railway guide in [Deployment](docs/DEPLOYMENT.md) ([ADR 0020](docs/adr/0020-run-on-railway-with-environment-driven-web-image.md)). The VPS guide stays as an alternative.
- Not verified until the first deployment: the Railway builds, the private-network name and the client-address ranges.

## SS-075 — Admin area and VPS setup (#146, v1.0.0)

- Build: separate Admin shell for `/admin/*`, administrator sign-in lands in Admin, Caddy TLS service, trusted client-address chain, `deploy/` scripts (deploy, backup, restore), VPS guide ([ADR 0019](docs/adr/0019-separate-admin-area-and-terminate-tls-with-caddy.md)).
- Owner input needed to host: VPS (Ubuntu 24.04, 2 vCPU, 4 GB), domain with DNS access, SSH key access, `.env.demo` secrets; see [Deployment](docs/DEPLOYMENT.md).
- Design gap: no Admin shell screen in the Bench prototype; recorded in the ADR.

## SS-074 — Demo mode and containers (#144, v1.0.0 part 2)

- Build: `GET /api/config`, administrator-only demo reset (optional cron), demo banner, backend and web images, `compose.demo.yaml`, [Deployment](docs/DEPLOYMENT.md), [v1.0.0 release notes](docs/releases/v1.0.0.md) ([ADR 0018](docs/adr/0018-add-demo-mode-and-containers.md)).
- State: v1.0.0 is prepared on `release/1.0`; nothing is merged into `main` and no tag exists. Next step: the owner validates `release/1.0` locally and authorizes one merge into `main` plus the `v1.0.0` tag.

## SS-073 — Security hardening (#142, v1.0.0 part 1)

- Build: per-client rate limiting, API security headers, `prod` profile with secure cookies and a startup guard, [Threat Model](docs/THREAT-MODEL.md) ([ADR 0017](docs/adr/0017-harden-the-public-demo.md)).
- Agent Verification: `RateLimiterTest`, `HardeningApiTest`, `SecureCookieApiTest`, `ProductionGuardTest`, full suites.
- Next step: SS-074 demo banner, reset, container and release notes.

## SS-072 — Operations (#140, v0.6.0)

- Build: `GET /api/admin/operations` (administrators only), `X-Request-Id` correlation with one structured log line per API request, `payment_attempts.created_at` (`V9`), Operations screen at `/admin/operations` ([ADR 0016](docs/adr/0016-observe-requests-with-correlation-ids.md)).
- Design gap: the Bench "Store health" layout has loading, empty and error states added in the same language; recorded here.
- Agent Verification: `OperationsApiTest`, `RequestMetricsTest`, web tests, typecheck, Playwright.
- Next step: v1.0.0 Secured Public Demo.

## SS-071 — Inventory (#138, v0.5.0)

- Build: `inventory` module (`V8`), Product `stock`, Cart limit, reserve on approved Payment and consume on Order, `409 out-of-stock` ([ADR 0015](docs/adr/0015-add-inventory-with-reservations.md)); web stock badge, disabled Add, admin Stock field.
- Design gap: the Bench prototype has no stock field or sold-out state; the web follows the Bench tokens.
- Agent Verification: backend suites including `JdbcInventoryTest` and `InventoryApiTest`, web tests, typecheck, Playwright.
- Next step: v0.6.0 Operations.

## SS-070 — Order history and tracking (#135, v0.4.0)

- Build: `GET /api/orders` and `GET /api/orders/{id}/shipment`, `orders.created_at` (`V7`), `shipping` module with derived shipments ([ADR 0014](docs/adr/0014-derive-simulated-shipments.md)); web Orders and tracking screens from the Bench design, Track link on the Order result.
- Agent Verification: backend suites including `ShipmentTest` and `OrderTrackingApiTest`, 284 web tests, typecheck, 15 Playwright tests.
- Next step: v0.5.0 Inventory.

## SS-069 — Accounts and sessions (#133, v0.3.0)

- Build on `release/1.0`: `account` module, Spring Security sessions with cookie-to-header CSRF, per-account Cart, Payment attempts and Orders (`V5`, `V6`), `ADMIN` role for Product writes, administrator from `samska.admin.*`, web account screen and shell gating ([ADR 0013](docs/adr/0013-adopt-account-sessions-and-ownership.md)).
- Agent Verification: backend `verify` green including `AccountSecurityApiTest` (8 tests), 273 web tests, typecheck, 13 Playwright tests signed in and signed out.
- Next step: v0.4.0 Order History and Tracking.

## SS-068 — Release plan to v1.0.0 (#132)

- Owner request (2026-11-27): define releases in the Roadmap and deliver everything up to v1.0.0, contacting him only when 1.0 is ready. Plan in [Roadmap](docs/ROADMAP.md) and [ADR 0012](docs/adr/0012-adopt-release-plan-to-v1.md): v0.2.0 Durable Store, v0.3.0 Accounts, v0.4.0 Order History and Tracking, v0.5.0 Inventory, v0.6.0 Operations, v1.0.0 Secured Public Demo. Caching, messaging, React Native and IaC move beyond 1.0.
- Workflow decision (owner, 2026-11-27, "Ótimo"): integration branch `release/1.0`; each feature is a small pull request with tests and green CI merged into it by the agent; `main` changes only when the owner validates `release/1.0` locally and authorizes one merge and the `v1.0.0` tag. CI runs on pull requests targeting `release/1.0`.
- Next step: build v0.3.0 Accounts.

## SS-067 — Persist the Catalog in PostgreSQL (#130)

- Build: Products and uploaded media are stored in PostgreSQL (`V4__create_catalog.sql`, `JdbcProductStore`, [ADR 0011](docs/adr/0011-adopt-postgresql-catalog-persistence.md)), completing the persistence sequence of ADRs 0008 to 0010. Listings keep insertion order and carry media IDs without image bytes; the aggregate media budget is enforced transactionally. New `503 catalog-store-unavailable`. API shapes and `web/` are unchanged.
- Boundary change: no application state is process-local any more outside the `no-database` test profile; the earlier "Products and media are lost on restart" statements are superseded.
- Next step: owner review and merge authorization.

## SS-064 — Bench applied to the web application (#124)

- Owner approved the Bench identity and asked for implementation while away (2026-11-27). `web/` now uses the Bench tokens, fonts and components on every existing screen; "Next · design only" screens are not built. Backend and routes are unchanged. The branch is based on the SS-063 branch, so [PR #123](https://github.com/Samska/samska-sandbox/pull/123) merges first.
- Agent Verification: typecheck, 262 unit and component tests, production build, and 11 Playwright tests against the real backend (the 2 existing journey tests plus 9 new identity tests), all run locally. Human Verification is pending: the owner runs the app locally.
- Next step: owner local validation, then merge authorization for #123 and the SS-064 pull request in that order.

## SS-066 — Persist Payment attempts in PostgreSQL (#127)

- Build (stacked on SS-065, merge after it): simulated Payment attempts, their frozen Cart snapshots and the one-approval-per-Cart-revision rule are stored in PostgreSQL (`V3__create_payment_attempts.sql`, `JdbcPaymentStore`, [ADR 0010](docs/adr/0010-adopt-postgresql-payment-attempt-persistence.md)). The 32-attempt cap is removed for the database-backed store; the in-memory store keeps it for the `no-database` test profile. New `503 payment-store-unavailable`. API shapes and `web/` are unchanged.
- Boundary change: Orders, the Cart and Payment attempts survive a restart; only Products and media remain process-local. An approved attempt can now still be ordered after a restart.
- Next step: owner review and merge authorization after #126; Catalog and media persistence is the remaining in-memory slice.

## SS-065 — Persist the Cart in PostgreSQL (#125)

- Build (no separate approval needed): the single current Cart and its revision are stored in PostgreSQL (`V2__create_cart.sql`, `JdbcCartStore`, [ADR 0009](docs/adr/0009-adopt-postgresql-cart-persistence.md)). `CartStore` now exposes `current()` and a transactional, row-locked `update(...)`; API shapes and the frontend are unchanged. New `503 cart-store-unavailable` for database outages on Cart, Payment initiation and Product deletion.
- Boundary change: Orders and the Cart survive a restart; Products, media and Payment attempts remain process-local. A Cart line may outlive a Product lost on restart (it keeps its own name and price). Payment attempt persistence is the next slice and depends on this one.
- Next step: owner review and merge authorization.

## SS-063 — Bench brand and all-screen design (#121)

- Owner request (2026-11-27): Vitrine felt generic, so redesign everything that exists and the upcoming features before building them. PR #118 (SS-060, Vitrine in `web/`) was closed by the owner; its branch is kept.
- Deliverable: [prototypes/bench.html](docs/design/samska-store/prototypes/bench.html) and its tokens, plus the SS-063 section of the [design record](docs/design/samska-store/README.md). An instrument-maker's catalog identity; every current screen and state, and design-only previews of upcoming features marked as not approved scope.
- Agent Verification: Chromium at 1280 and 390 px, light and dark, all routes, no console errors or overflow. Human Verification: the owner reviews the open pull request and the rendered file.
- Human Verification (owner-reported, 2026-11-27): "Gostei da identidade visual, podemos seguir por esse caminho." Applying it to `web/` is SS-064.

## SS-062 — Require an approved design before building a feature (#120)

- Owner decision (2026-11-27): before a feature is built, its design must be ready as an owner-approved HTML prototype under `docs/design/`. `docs/AI-GOVERNANCE.md` (Frontend Design Review), `AGENTS.md`, the Issue Form description, and the design record now say so; the prior wording is linked at commit `d70fddd`. A feature without user-facing change records `Design: Not applicable`.
- Unchanged: merge authorization, Human Verification, the stop conditions, and historical records. Producing prototypes for existing screens and upcoming features is separate design work.
- Next step: owner review and merge authorization.

## SS-061 — Build and pull request creation no longer need separate approval (#117)

- Owner decision (2026-11-27): the owner does not approve each Build or pull request creation; the owner reviews the open pull request and authorizes merge. `docs/AI-GOVERNANCE.md` and `AGENTS.md` now say so, with a dated supersession note linking the prior wording at commit `1425873`. `CLAUDE.md` follows.
- Unchanged: explicit merge authorization, Human Verification before the pull request where required, the stop conditions, and historical records of earlier gates.
- Next step: owner review and merge authorization.

## SS-058 — Adopt Claude as the agent harness (#111)

- The owner moved from ChatGPT and OpenCode to Claude (Claude Desktop and Claude Code). `AGENTS.md` remains the shared, tool-independent source; a thin root `CLAUDE.md` imports it so Claude Code loads the same rules. No rule, provider, model, permission, or tooling configuration was added.
- The "Agent Runtime" section below stays as history. Historical Learning Records and `docs/design/` are unchanged. Branch `chore/agent-tooling-official-restore` (SS-048, vendored OpenCode skills) is not to proceed and is deleted by owner authorization after merge; no `.claude/` configuration is part of this work.
- Next step: pull request creation and merge each need separate explicit owner authorization.

## SS-057 — HTML prototypes as the design source (#110)

- Owner decision (2026-11-27): replace Penpot with clickable HTML prototypes and tokens versioned in this repository, and approve the Vitrine direction, with the exact answer “Eu aprovo os dois pontos.” Build is authorized for the scope in [Issue #110](https://github.com/Samska/samska-sandbox/issues/110); PR creation and merge are not.
- Deliverable: [prototypes/vitrine.html](docs/design/samska-store/prototypes/vitrine.html) and its tokens under `docs/design/samska-store/prototypes/`, plus the SS-057 section of the [design record](docs/design/samska-store/README.md). The SS-052 to SS-056 Penpot records remain as history; Penpot is no longer the source of truth. No application or backend code changed.
- Agent Verification: opened in Chromium at 1280 and 390 px; add to cart, drawer, declined and approved payment, order, admin create with image upload, search, and dark theme all worked with no horizontal overflow or console errors. Human Verification is recorded below.
- Human Verification (owner-reported, 2026-11-27): after running the roteiro on the rendered file, the owner reported “A direção visual está ok, aprovo as suposições, não parece que nada quebrou ou ficou confuso.” This covers the Vitrine direction and the listed assumptions on this file; accessibility beyond keyboard focus and cross-browser behavior were not verified.
- Next: merge of PR #113 (owner authorized the merge on 2026-11-27, after CI passes). Applying the redesign to `web/` remains unauthorized. Branch naming from the next task on follows `feat/ss-NNN-slug`.

## SS-056 — Order, Admin, and fallback interfaces design (#108)

- Named version `SS-056 Batch 4 — Order, Admin, and fallbacks — review-ready` (`revn 151`, created 2026-10-29T13:45:01.312Z) is owner-reported visually approved: “Eu aprovo” (2026-10-29). This is visual approval of that named version only; it does not imply execution of every checklist item, application/browser Human Verification, documentation approval, or commit/push authorization.
- Delivered Order/recovery, Admin list/create/edit/media, and fallback designs on pages `28–32`: 30 boards, five additive masters, no new tokens. Valid unavailable references reuse SS-055 recovery; Market Product-not-found is Not applicable because no route exists.
- Current behavior versus future intent is recorded: “Creating Order...”, “Checking Order result...”, “Checking this attempt...”, stable pending/error/replacement focus, Admin Clear-search focus and one polite count, and route-aware NotFound copy are design intent; no application source changed.
- Verification: zero overlaps, containment violations, text-bound violations, and 320/390 narrow overflow; 12/12 selected protected hashes match; 30/30 current exports match the retained review exports; pages/boards/texts/instances and original component references match the revn-151 inventory. Full field-level named-version metadata equality was not established; preservation covers selected boards. Details are in [Issue #108](https://github.com/Samska/samska-sandbox/issues/108) and the [design record](docs/design/samska-store/README.md).
- Documentation approval and next gate: 2026-10-29, the owner answered “Sim” to the reviewed seven-file documentation and authorized commit/push on `feat/ss-056-order-admin-fallbacks-design`. After successful push, the next gate is the separate PR creation decision. PR creation, merge, Issue closure, Project-field changes, cleanup, and application implementation remain unauthorized.

## SS-055 — Checkout and simulated Payment design (#106)

- Design Batch 3 is completed through [Issue #106](https://github.com/Samska/samska-sandbox/issues/106) and [merged PR #107](https://github.com/Samska/samska-sandbox/pull/107) (squash `48e379e3e73ec159103d0872d7fa7a9638d883dc`) at `revn 96`. S1 is approved: the minimal payment-attempt recovery surface covers unconfirmed, checking, unavailable, lookup error, and reference-abandonment confirmation. The owner reported visual acceptance of the named version: “Parece ok” (2026-10-28). This remains qualified visual acceptance only; application/browser Human Verification was not performed, and no unconditional approval is claimed.
- Documentation approval and commit/push: 2026-10-28, the owner answered “Sim” to approving the reviewed documentation, including the historical-notice relocation, and authorizing commit/push of the seven scoped files. The squash merge completed on 2026-10-29; Issue #106 is closed as completed and the existing Project item is `Done`.
- Delivered pages `25 Checkout — Current Interface`, `26 Payment — Current Interface`, and `27 Review — Batch 3`, with 1440/390 populated boards, 16 Checkout state tiles at both desktop and mobile, 12 Payment state tiles at both widths, focused 320 specimens, two additive `Captured Item Row` masters, no new tokens, and review notes. OrderResult, order creation states, and full journey recovery remain deferred; approved results show only the idle Create Order handoff.
- Source mapping is recorded: `runRecovery` checks Order then Payment on Order 404; `handleCheckPaymentResult` queries Payment only and does not currently activate the same visible checking state. Manual checking feedback is approved future intent. A manual Payment 404 does not establish that Order was checked or absent.
- Checks report zero top-level overlaps, zero containment violations, zero text-bound violations, zero 320 overflow, and zero state-tile overflow. Contrast values were measured from the approved tokens. Candidate 03 `revn 32`, SS-053 `revn 52`, and SS-054 `revn 78` are preserved; selected re-exports match their approved hashes exactly.
- Named version: `SS-055 Batch 3 — Checkout and simulated Payment — review-ready` (2026-10-28T21:43:06.228Z). Evidence: `C:\Users\Samuel\AppData\Local\SamskaSandbox\penpot-mcp\evidence\ss-055-review-ready-20261028-184306`.
- Runtime: dedicated headless PID `16960` was verified at 2026-10-28T21:16:25Z and closed at 2026-10-28T21:48:34.650Z; the PID exited and port `9229` is free. The SS-053 631.3-second trial was not repeated.
- Completion (2026-10-29): SS-055 is completed through Issue #106 and merged PR #107 (squash `48e379e3e73ec159103d0872d7fa7a9638d883dc`). The earlier “Next: separate PR creation decision” wording is historical and does not describe current state. The “Parece ok” acceptance and all limitations remain exactly as recorded. Later design batches and application implementation remain separately authorized work; SS-056 is the next design delivery.

## SS-054 — Product detail and Cart drawer design (#104)

- Design Batch 2 is review-ready at `revn 78` under the design-only authorization recorded in [Issue #104](https://github.com/Samska/samska-sandbox/issues/104). The owner reported qualified first-version visual acceptance of the corrected final named version: “Parece ok para uma primeira versão”. This is not unconditional final approval, execution of every checklist item, browser verification, documentation approval, or commit/push authorization. Delivered pages `22 Product Detail — Current Interface`, `23 Cart Drawer — Current Interface`, and `24 Review — Batch 2`, with 1440/390 populated boards, desktop/mobile state boards, 320 specimens, seven additive masters, six additive tokens, and review notes.
- Documentation approval and commit/push: 2026-10-28, the owner answered “Sim” to the reviewed documentation and authorized commit/push of its eight files on `feat/ss-054-product-detail-cart-design`. This is separate from the qualified visual acceptance. PR creation, merge, Issue closure, Project-field changes, cleanup, later design batches, and application implementation remain unauthorized.
- The owner-approved decisions are recorded: quantity-input Escape cancels its draft without closing the drawer; Add pending reads “Adding…”, disabled; the 704px drawer breakpoint is preserved. These are design specifications where the current implementation differs; no application change was made.
- Candidate 03 `revn 32` and SS-053 `revn 52` are preserved. Candidate 03 and SS-053 desktop/mobile re-exports match their approved SHA-256 values exactly. Design checks report zero top-level overlaps, zero containment violations, and zero 320 horizontal overflow.
- Corrected final named version: `SS-054 Batch 2 — Product detail and Cart drawer — review-ready — corrected final` (2026-10-28T16:17:46.653Z). Earlier review-ready snapshots at `revn 76` and `revn 77` remain preserved. Evidence: `C:\Users\Samuel\AppData\Local\SamskaSandbox\penpot-mcp\evidence\ss-054-review-ready-20261028-131746-corrected-final`. Dedicated headless runtime sessions were used and closed gracefully; detailed runtime history is in Issue #104 and the design record. The historical SS-053 631.3-second trial was not repeated or claimed.
- Completion (2026-10-28): SS-054 is completed through [Issue #104](https://github.com/Samska/samska-sandbox/issues/104) and [merged PR #105](https://github.com/Samska/samska-sandbox/pull/105) (squash `798a7f5d735a00d94ac4633ef16ecb8bd7626eb1`). The earlier “Next: separate PR creation decision” wording is historical and does not describe current state. The qualified visual acceptance remains exactly as recorded; no separate reconciliation commit is needed.

## SS-051 — Portable agent-instruction base (#98)

- Completed and merged via PR #99 (squash `db9047b2bfa4fa210b289c72597c4ce79c647aa1`, merged 2026-10-27); Issue #98 is closed and Project status is Done. CI passed 11/11 on the reviewed head `dc442aa`, with no pending check at merge.
- Durable outcome: `AGENTS.md` is the common entry point; the mandatory Orchestrator, role hierarchy, specialist catalogue, and Maestri adapter are removed from the active tree; durable authorization, independent-review, Build-execution, evidence, and work-preservation rules live in `docs/AI-GOVERNANCE.md`; the tool-agnostic SS-047 authorization is preserved; the former role layer is historical at commit `4ec11f8`.
- Boundaries: documentation only; no application, dependency, CI, runtime, provider/model/effort, permission, or tooling change. Human Verification is Not applicable.

## SS-053 — Storefront shell and functional Market design (#102)

- Completed via [Issue #102](https://github.com/Samska/samska-sandbox/issues/102) and [merged PR #103](https://github.com/Samska/samska-sandbox/pull/103) (squash `b8b92d3cf24daa143941f84c7bbde10788b448e3`, merged 2026-10-28); Project status is Done. Design Batch 1 remains owner-approved at `revn 52` in the exact statement “Entendi, eu aprovo a revisão 52, qual os próximos passos?” That approval covers the named design version only, not browser accessibility verification or application implementation.
- Delivered: current-interface storefront shell and functional Market on pages `11 Current Components` and `21 Market — Current Interface`; additive masters and semantic tokens; 1440/390 populated boards, essential state examples, 320 specimen, and review notes. Product detail, Not found, Cart drawer, Checkout, Payment, Order, recovery, and Admin screens were out of scope for Batch 1.
- Candidate 03 `revn 32` and approved masters are preserved; desktop and mobile exports match approved hashes. Detailed design checks, runtime/session evidence, and limitations are in Issue #102 and the design record.
- Next: none. SS-054 is completed; SS-055 is completed through Issue #106 and merged PR #107; SS-056 is review-ready at its named version.

## SS-052 — First Samska Store design candidate (#100)

- Completed and merged via PR #101 (squash `2f0470517d455bd0f6040daaa974d68416dc8cac`, merged 2026-10-27); Issue #100 is closed and Project status is Done.
- Durable decisions: Penpot Cloud Professional ($0) with the hosted remote MCP; Samska Store is the confirmed commercial name; Candidate 03 (`revn 32`) is owner-approved for the reviewed catalog, foundations, components, and provisional illustrations; future photographic assets and other screens require separate review. The [design record](docs/design/samska-store/README.md) and token JSON are versioned; native `.penpot` and PNG evidence remain outside the repository.
- The native backup was not exported; this was optional and non-blocking for SS-052 only.
- Next: none. SS-053, SS-054, and SS-055 are completed; SS-056 is review-ready at its named version. SS-051 completion and SS-050 remain preserved.

## SS-050 — Abandoned design prototype (#97)

- Closed as not planned on 2026-10-27. The original Issue body is the abandoned proposal; the [cancellation record](https://github.com/Samska/samska-sandbox/issues/97#issuecomment-6431534509) is the decision. The prototype is not an approved baseline. Uncommitted work, evidence, and the local branch are preserved and are not part of SS-051. No cleanup was performed.

## SS-049 — PostgreSQL Order persistence (#95)

- Build authorized on 2026-10-26; completed and merged via PR #96 on 2026-10-26, and Issue #95 is closed. Scope: persist Orders and items through the existing OrderStore with JDBC and Flyway; remove the Order-specific 32-order guard and its API/frontend/test references; require PostgreSQL at startup; provision it for Browser E2E locally and in CI; verify restart persistence, duplicate prevention, atomic rollback, retry after an uncertain post-commit response, and real outage/recovery; return `503 order-store-unavailable`; preserve monetary and JSON-number behavior; keep Products, media, Cart, and Payment attempts in memory; update documentation, ADR 0008, the learning record, and the stale SS-038 snapshot.
- Implementation and Agent Verification are complete on committed and pushed branch `feat/ss-049-order-persistence`. The current `clean verify` at 2026-10-26 14:00:04 -03 passed **141 tests**; **11 use the production PostgreSQL wiring** and **1 no-database stub** covers the 503 mapping. Frontend typecheck, 196 Vitest tests, and build passed; both Browser E2E tests passed with PostgreSQL. The HTTP restart test creates a two-item Order with `201`, proves both GETs after restart, replay POST `200` with the same Order ID, exactly one Order and one two-item set after replay, and an unordered pre-restart attempt `404`. A controlled outage with identifiable attempts distinguished failed new creation from failed replay: both returned `503 order-store-unavailable`; the database stayed at 1 Order/2 items and the new attempt had no row. After PostgreSQL returned without backend restart, the new attempt created with `201` and the existing replay returned `200`, leaving 2 Orders/4 items. The roughly 5 s observation is the Hikari connection-acquisition bound, not a universal end-to-end bound. Evidence and limits are in [Issue #95 comment 6422580807](https://github.com/Samska/samska-sandbox/issues/95#issuecomment-6422580807). Revisão de Código found the stale evidence citation, requested this correction, and returned **APPROVE** on final re-check; the review record is [Issue #95 comment 6422628826](https://github.com/Samska/samska-sandbox/issues/95#issuecomment-6422628826).
- Owner-reported Human Verification is complete for the browser scenarios actually exercised: the same two-item Order with total 19.00 remained visible after the backend restart; the outage showed loading then “We couldn't check this reference. Try again.”; the revised helper was visible; **Try again** recovered the Order after PostgreSQL returned; backend PID `27852` stayed unchanged; Market and Checkout showed an empty Catalog and Cart; **Forget latest reference** then the saved URL recovered the Order. Source: owner reports and screenshots in the SS-049 Human Verification conversation; record: [Issue #95 comment 6425175568](https://github.com/Samska/samska-sandbox/issues/95#issuecomment-6425175568).
- The owner did not execute SQL row-count checks, concurrency tests, HTTP replay assertions, media checks, or other automated verification. Those remain Agent Verification only. CI Verification: eleven check runs completed successfully on head `333c546` (observed 2026-10-27); the pull request body’s pending-at-creation note is historical.
- The bounded UI-copy correction replaced the process-memory helper with “Orders persist across backend restarts. Simulated payment attempts may not. A failed lookup does not prove an Order was deleted or never created.” Only `web/src/journey/messages.ts` and two existing assertions changed. Frontend typecheck, 25 affected tests, and production build passed; Qualidade verified the copy and Revisão de Código returned APPROVE. Record: [Issue #95 comment 6424636418](https://github.com/Samska/samska-sandbox/issues/95#issuecomment-6424636418).
- Next step: none. The evidence and limitations above remain historical; no further work is pending for SS-049.

## SS-038 — BDD-style Human Verification pilot (#64)

- Completed and merged via [PR #94](https://github.com/Samska/samska-sandbox/pull/94) (squash `91f7f64377ad590a2256ec8803ccce4034ff1673`, merged 2026-10-23); Issue #64 is closed. The documentation-only pilot retained concise Given/When/Then scenarios as an optional practice for relevant flows, with no mandatory template, framework, automation, dependency, tooling, CI, launcher, or application change.
- Agent-executed S2 -> S1 -> S3 evidence and the owner's review are recorded on Issue #64; no Human Verification is claimed. The evidence package remains local, and the [Learning Record](docs/learning/ss-038-bdd-human-verification-pilot.md) is Active.
- Next step: none.

## SS-044 — Market Product-name search (#81)

- Completed and merged via [PR #82](https://github.com/Samska/samska-sandbox/pull/82) (squash `8b32000efee2b215f409fa92ca7b0cc5a181eb54`, merged 2026-10-15; reviewed head `05c52a4` with tree `27632daeedf623029631e11ecf591e23535af019` identical to the merge commit): the Market storefront filters loaded Products by name with case- and accent-insensitive substring matching (NFD plus combining-mark stripping applied to both sides, displayed names unchanged), a matched-of-total count badge as the single polite live region, a distinct zero-match state with `Clear search`, and a search field hidden while loading, on error, and on an empty Catalog. The term lives in `Catalog` state, survives Product details and Market → Checkout → Back to Market, resets on reload, and never reaches the URL, history, browser storage, logs, or the API; `GET /api/products` is unchanged. Focus return reuses the existing mechanism and falls back to the search input. `AdminProducts` keeps its accent-sensitive filter and the difference is documented in `docs/PRODUCT.md`. No backend, dependency, governance, Playwright, or ADR change.
- Agent Verification (2026-10-15, Windows): frontend typecheck clean; 197 Vitest tests across 21 files; production build; both existing Playwright Chromium regressions pass; markdownlint 0 issues over 58 Markdown files; offline relative-link check of 454 links and 18 fragments with 0 missing; Compose static check; `git diff --check` clean; missing final newlines were corrected in three files for EditorConfig. Independent review by Revisão de Código found no blocking issues plus one non-blocking test-precision finding, which was corrected and re-verified. All eleven checks passed on the exact head `05c52a4`, recorded on PR #82.
- Human Verification is owner-reported approved on 2026-10-15 against the validated candidate `fa7285e`, re-confirmed unchanged at approval time: `cafe` and `CAFÉ` return `Café` and `Cafe au Lait` with the original displayed names preserved; search and originating-button focus survive Product details navigation; search survives Cart → Checkout → Market after adding a Product; no-results and `Clear search` restore all Products and input focus; keyboard navigation and narrow-screen layout work. No screenshots, browser version, or device details were supplied. The defensive focus fallback remains **unobserved** by the owner and by automated tests and is not claimed as verified.
- Decisions: the Issue was renumbered from SS-043 to SS-044 because SS-043 was already allocated to Issue #80 from the cancelled rebuild workstream, and existing identifiers are never renumbered. The owner authorized commits and pushes on the working branch before Human Verification for this task only, overriding the repository's usual ordering without changing any governance file; Human Verification was still completed before merge. The defensive focus fallback has no reachable user path and stays a documented coverage gap. Pull request creation and the squash merge were explicitly authorized; branch and worktree deletion were not.
- Next step: none pending for SS-044. The follow-on engineering task, SS-045 (#84) — tool-agnostic agent role instructions — is complete and merged; see the SS-045 block below. The next **product** capability remains unselected, and SS-038 is in Build separately.

## SS-045 — Versioned, tool-agnostic agent role instructions (#84)

- Historical: these mandatory role requirements were superseded on 2026-10-27. The links below point to the preserved revision at `4ec11f8`; current rules are in [AGENTS.md](AGENTS.md) and AI Engineering Governance.
- Completed and merged via [PR #85](https://github.com/Samska/samska-sandbox/pull/85) (squash `54b9afc93826e328e17dada761cc155b5e741f82`, merged 2026-10-16; reviewed head `368cec9` with tree `0902ab0232d4fedb846e75f1137a03258d9a3c79` identical to the merge commit, which has a single parent on the previous `main`): [docs/agents/](https://github.com/Samska/samska-sandbox/tree/4ec11f8f7397806b7920e99f707693babb989467/docs/agents) adds a tool-agnostic instruction base ([shared-instructions.md](https://github.com/Samska/samska-sandbox/blob/4ec11f8f7397806b7920e99f707693babb989467/docs/agents/shared-instructions.md)), an [Orchestrator role](https://github.com/Samska/samska-sandbox/blob/4ec11f8f7397806b7920e99f707693babb989467/docs/agents/orchestrator.md), role files for Architecture, Backend, Frontend, Quality and Verification, Code Review, CI/Build/Release, and UX/Accessibility, and a separate [Maestri adapter](https://github.com/Samska/samska-sandbox/blob/4ec11f8f7397806b7920e99f707693babb989467/docs/agents/tool-integration/maestri.md) carrying the pointer contract, role-file path mappings, install layout, freshness and drift procedure, observed evidence, and unverified items. Root `AGENTS.md` gained a minimal discovery pointer, `.gitignore` a narrow `.maestri/` entry for local agent-tool state, and `README.md`, `docs/ROADMAP.md`, and the `docs/learning/README.md` index were updated. Roles add obligations and boundaries only: no model, provider, effort, or tool settings appear in role content, role instructions never grant authorization, and genuine instruction conflicts escalate.
- Verification: Agent Verification re-run after the review corrections — markdownlint 0 issues over the 70-file tracked Markdown set; the offline relative-link and fragment check reported 174 unique links with none missing; EditorConfig verified against the committed content (LF, UTF-8, final newline, no trailing whitespace); `git diff --check` clean. CI Verification: every check run completed successfully on each pull request head — the `synchronize` run and two metadata-triggered `edited` reruns on `368cec9`, plus the managed CodeQL run — with eleven checks each (Repository validation, Backend and its results, Frontend and its results, Browser E2E, CodeQL and the three Analyze jobs, GitGuardian). Content hashes of the canonical instruction paths are recorded on the pull request. Independent review by a session that did not author the change found one blocking documentation-consistency issue, corrected, and non-blocking findings that were addressed; two later focused reviews classified the relay-boundary clarification and the review corrections as clarification only. These are Agent Verification, not Human Verification.
- Human Verification is owner-reported approved on 2026-10-16 for the observed exercise: reading the shared and Code Review instructions, identifying role boundaries, handling untraceable versus traceable owner authorization, and relaying a recorded owner-reported Human Verification approval without inventing it. The approval does **not** extend to automatic instruction injection, to adoption of the roles by existing teammates, to unobserved behavior, or to the root-discovery shell check.
- Limitations that remain: instruction-delivery findings are *consistent with* automatic injection rather than proof, because the session export exposes model and provider but not instruction sources; adoption by the existing teammates, and the behavior of a role file that changes while a session runs, are unverified; repository-root discovery from the role working directory is evidenced by a direct read-only shell check run by the orchestrator rather than by an agent session, whose `git rev-parse --show-toplevel` ran with the working directory set to the repository root; and the shell tool's effective working directory can differ from the session directory for an individual command.
- Decisions: canonical role content lives in `docs/agents/` and the Maestri prompt is a thin pointer, with generated `.maestri/` local and ignored; the authority model replaced a blanket non-overridable rule with scoped authority, recorded exceptions, and escalation; a relayed authorization or Human Verification approval requires a traceable source, action scope, and stated conditions, and is never invented or inferred; instruction freshness uses recorded content hashes and re-reading rather than self-declared revisions in every file; probe markers never enter committed instruction content. No ADR, following the [SS-030](docs/learning/ss-030-issue-project-handoff.md) precedent, and one [learning record](docs/learning/ss-045-agent-role-instructions.md) because the change affects engineering governance. Two separate statements, not an equivalence: the historical Agent Runtime record below documents an unbenchmarked operating choice that mentioned the `high` variant for the orchestrator and quality specialist, while the observed session exports recorded the runtime variant `default` for the disposable sessions; that observation neither confirms nor refutes the note, and no configuration was changed.
- Owner decisions recorded during the task: probe-dependent documentation was withheld until Human Verification was reported; the automatic deletion of the remote head branch applied by the repository's merged-branch cleanup was explicitly accepted immediately before merge; and pull request creation and the squash merge were each explicitly authorized.
- Next step: none pending for SS-045. Optional housekeeping that is not required: the two empty locked directories — `<repo>/.maestri/roles/09bc1273-fb10-4aa4-9e0c-1a99d7c6a85e` (gitignored) and `ss-045-level1-relay` under the approved temporary working directory — can be removed by the owner when the running service releases them; the service was not stopped. The next **product** capability remains unselected, and SS-038 is in Build separately.

## SS-046 — Adopt versioned agent role instructions and validate delivery (#87)

- Completed and merged via [PR #88](https://github.com/Samska/samska-sandbox/pull/88) (squash `099ed1c77c56920cbd363ce85e19616ab029357b`, merged 2026-10-19; approved head `0a3f0615627fb9d194c626af6fac830760dc1025` with tree `3ef720485646aceafc4271be34e4c60e3bcedb23` identical to the merge commit): the change documented and validated bounded adoption of the existing versioned role instructions for the current functional agents, added the [SS-046 Learning Record](docs/learning/ss-046-agent-instruction-adoption.md), corrected the Agent Runtime and Maestri instruction-source records, and created nine local role presets without reassigning functional agents. The first pointer probe failed because a pre-created repository-root session bypassed the generated role-directory prompt; the corrected role-enabled launch delivered the Code Review pointer and passed the bounded check, and the failed probe remains preserved.
- Verification: [Issue #87](https://github.com/Samska/samska-sandbox/issues/87) records the bounded adoption checks, failed/corrected pointer evidence, independent review, owner-reported Human Verification scope, and exact-head CI; [PR #88](https://github.com/Samska/samska-sandbox/pull/88) records the final merge and 11/11 checks on the approved head. The approvals remain bounded and do not claim full compliance or universal automatic delivery.
- Limitations and next step: one probe per agent and one corrected pointer case do not establish full compliance or universal delivery; the failed first probe remains; local role presets are unversioned; the remote head branch was auto-deleted by repository policy and the local branch was retained. No required SS-046 implementation work remains; optional review follow-ups are recorded on [PR #88](https://github.com/Samska/samska-sandbox/pull/88). A bounded completion-documentation clarification is prepared under Issue #87; merge is pending. The next product capability is unselected and SS-038 is in Build separately.

## Agent Runtime (historical record, superseded 2026-10-27)

This section records the provider and model selection that was in use before the portable instruction base. It is historical documentation, not an active requirement, and it does not constrain the owner's tool, provider, model, effort, permission, or local configuration choices. No installed provider, model, effort, permission, or tooling setting was changed by this documentation update.

- Before the supersession, the recorded operating choice was `opencode-go/deepseek-v4.1-flash` with variant `max`; OpenCode Go was the provider recorded for project agent sessions, with ChatGPT/OpenAI subscription-backed models excluded from those sessions.
- The documented Maestri specialist-launch procedure required setting that model and variant before the first turn and verifying session metadata; the root default did not retain a variant on its own. This is a recorded operating choice and launch requirement, not evidence that every session applied it.
- Earlier SS-045 observations recorded the runtime variant `default` for the disposable sessions and neither confirmed nor refuted the operating choice. Automatic enforcement remained a future evaluation, not an approved implementation requirement.
- The superseded Maestri-specific operating requirements remain at [the historical adapter](https://github.com/Samska/samska-sandbox/blob/4ec11f8f7397806b7920e99f707693babb989467/docs/agents/tool-integration/maestri.md).

## SS-042 — Minimal real-browser First Order regression suite (#77)

- Completed and merged via PR #78 (squash `eb829cc4e9e1aeba5e1400c1174bf267da4be94e`, merged 2026-10-15; tree `c532516485f57f6f7667062e217627fb1599b929` identical to the reviewed head `cffb421`): two Chromium Playwright/TypeScript tests against the real frontend, Vite proxy, and a fresh exclusively owned Spring Boot backend. The First Order test covers browse → Cart → Checkout → explicit simulated approval, reload and empty-storage direct-entry recovery of the same attempt, frozen data after live Cart changes, explicit keyboard-activated Order creation, a real Back/Forward traversal, and focused keyboard/focus checks; the declined test proves the same recovery surfaces expose no Order path. Serialized one-worker execution, synthetic fixtures and Cart cleanup through existing APIs (no reset endpoints), `@playwright/test` pinned exactly to 1.64.1, Windows 11 Pro/Git Bash locally and a new Ubuntu Browser E2E CI job, failure diagnostics (trace, screenshot, HTML report) with seven-day CI retention, and owned-server output in the CI job log.
- Agent Verification executed on Windows 2026-10-15: typecheck (including E2E projects), 173 Vitest tests, and production build pass; both browser tests pass against the real stack; occupied-port refusal leaves the existing owner and an unrelated sentinel process untouched with no leftovers; assertion failure, readiness-timeout expiration, and early-exit paths preserve nonzero exit with usable artifacts; ports were released 122 ms after normal exit with no surviving descendants; hard-killing only the supervisor leaves descendants running (documented limitation), and identity-checked manual recovery restored a clean state. Human Verification is owner-reported on 2026-10-15: all checks in the latest local guide passed (representative journey and recovery behavior, keyboard/focus checks, occupied-port handling, Ctrl+C cleanup, terminal-close recovery, and inspection of local failure diagnostics). No screenshots, browser versions, timings, or process details were supplied by the owner, and none are recorded. Remote failure-artifact publication and download usability remain unobserved. Exact-head CI passed on the initial head `f947168`, the handoff-snapshot head `650ec2a`, and the merged review-correction head `cffb421` — all eleven checks on each, including the Browser E2E job on Ubuntu 24.04 — with results recorded on [PR #78](https://github.com/Samska/samska-sandbox/pull/78).
- Decisions: standard Playwright `webServer` lifecycle satisfied the 10-second teardown target on Windows, so no fallback tooling was needed; terminal-close/forced-termination limits are documented in [Local Development](docs/LOCAL-DEVELOPMENT.md) with safe identity-checked manual recovery; [ADR 0007](docs/adr/0007-adopt-attempt-addressed-browser-recovery.md) carries a dated browser-automation follow-up without changing its accepted recovery model; SS-038 was excluded from that task and is tracked separately.
- Next step: none pending for SS-042; SS-038 is in Build separately.

## v0.1.0 — First Order — released (#72, #74)

- Published 2026-10-15: [v0.1.0 — First Order](https://github.com/Samska/samska-sandbox/releases/tag/v0.1.0) from the approved commit `23cebe2e08912d22f7364ad9f20198f9c92d2241` (tree identical to the reviewed head `55bf09e`), annotated tag `v0.1.0` peeling to that commit, source-only with GitHub-generated archives and no additional assets. Final candidate verification on the exact SHA: backend 136 tests, lockfile install and resolved versions (`undici` 8.10.2, `source-map-js` 1.2.2), both audits 0, frontend typecheck/173 tests/build, and repository documentation, Compose-static, and diff checks; PR-head CI remained separate. GitHub shows 0 open Dependabot alerts (the recorded `undici` alerts are `fixed`; the `source-map-js` advisory was never listed). Process-local, no-auth, no-hosting/persistence, and no-browser-E2E limits remain as documented.
- Next step: SS-042 is complete and merged via PR #78; SS-038 is in Build separately.

## SS-041 — Remediate undici and source-map-js dev-dependency findings before v0.1.0 (#74)

- Completed and merged via PR #75 (squash `23cebe2e08912d22f7364ad9f20198f9c92d2241`, merged 2026-10-15): lockfile-only updates of the resolved `undici` to 8.10.2 and `source-map-js` to 1.2.2 within existing ranges, with no parent-package upgrade, override, or application change; both audits report 0 vulnerabilities. The merge commit is the published release candidate. [SS-041 learning record](docs/learning/ss-041-dependency-remediation.md).

## SS-040 — Prepare v0.1.0 — First Order release (#72)

- Completed and merged via PR #73 (squash `e779ddf40c9d1a55296edca5a52e02f71f9dd394`, merged 2026-10-15), tree-verified against the reviewed head `753a298a67d94d30db3844c44f7d772905b8ce76`. Preparation added [release guidance](docs/RELEASING.md), [release notes](docs/releases/v0.1.0.md), and material documentation updates, and recorded the approved release decisions: one product version `v0.1.0` titled `v0.1.0 — First Order`; a normal milestone release, not prerelease; an annotated, immutable tag targeting an explicitly approved full commit SHA; a source-only release with automatically generated archives and no binary, package, or container assets; backend `0.1.0-SNAPSHOT` and private frontend `0.1.0` as build metadata; and no new release workflow, dependency, infrastructure, SBOM, or attestations. The release was published from the post-remediation commit `23cebe2` after the SS-041 correction; the preparation-only squash SHA was not used as the release target.

## SS-039 — First Order end-to-end journey (#69)

- Completed and merged via PR #70 (squash commit `a851609`, merged 2026-10-06). The journey is attempt-addressed: `/checkout` hosts the editable live Cart and `/checkout/attempts/{attemptId}` recovers the simulated Payment result or frozen Order through the existing lookup APIs after full-page reload, direct entry, and history navigation, with synchronous pending-operation guards, GET-only reconciliation, identity and generation stale-response protection, `409 already-approved` URL/reference alignment, explicit abandonment, and per-attempt operation, outcome, and pending scoping. A recovered result does not depend on live Cart/Catalog loading, Order creation never clears the live Cart, and one `sessionStorage` UUID remains only a discovery hint. [ADR 0007](docs/adr/0007-adopt-attempt-addressed-browser-recovery.md) records the decision, and [the SS-039 learning record](docs/learning/ss-039-first-order-journey.md) covers the model.
- Verification: Agent Verification passed (backend 136 tests including the cross-module journey API test; frontend typecheck, 173 tests across 20 files, and production build; focused live API and direct-route checks; Markdown, link, diff, and Compose checks). Human Verification is owner-reported on 2026-10-06: all scenarios in the browser verification guide were executed and validated, with no browser version, screenshots, or request identifiers supplied. CI passed on the exact PR #70 head `74ea449fc2ed7489801444f90dfccfa68926bc7e`, including the body-edit rerun. See PR #70 for the full evidence.
- Next step: the `v0.1.0` release is the next planned work; SS-038 is in Build separately.

## SS-037 — Order creation from approved simulated payment (#63)

- Completed and merged via PR #67 (squash commit `1347297`, merged 2026-09-29). Order owns immutable records copied from approved Payment attempts, with one Order per attempt, replay and two-lookup reconciliation, and an explicit UI action. The original process-local cap and restart-loss consequences are superseded by SS-049 and [ADR 0008](docs/adr/0008-adopt-postgresql-order-persistence.md); [ADR 0006](docs/adr/0006-adopt-order-owned-in-memory-store.md) remains the historical ownership record. The complete First Order journey was subsequently delivered by SS-039 via PR #70.
- Verification: Agent Verification passed (backend 135 tests; frontend typecheck, 143 tests across 17 files, and production build; local HTTP checks; documentation checks). Human Verification is owner-reported for the main browser flow only — Order creation, in-app navigation, and the frozen Order after a Cart change. API replay, uncertain-response recovery, and accessibility were not observed by the owner in a real browser; mocked tests do not establish real-browser behavior. CI passed on the exact PR head `67e4917c62328b59af5214d7f38ef52051a833b2` before merge. See PR #67 for the full evidence.
- Next step: SS-037's unobserved real-browser checks remain recorded as unverified, not passed; the First Order end-to-end journey (SS-039) is complete and merged via PR #70.

## SS-036 — Implement Payment Simulator (#61)

- Completed and merged via PR #62 (squash commit `9e70955`, merged 2026-09-28). Payment owns identified, immutable simulated-payment attempts in a bounded 32-attempt process-local store. Cart revisions support atomic, revision-checked capture of the server-calculated snapshot under the Payment → Cart lock order. Same-ID requests replay, GET reconciles uncertain responses, and at most one attempt approves an unchanged Cart revision. Checkout offers three explicit demo outcomes and displays the frozen result. Approval makes no real payment and creates no Order; restart loses Cart, attempts, and duplicate protection. See [ADR 0005](docs/adr/0005-adopt-payment-attempt-store-with-cart-revision.md).
- Verification: Agent Verification passed (backend 129 tests; frontend typecheck, 133 tests across 15 files, and production build; focused runtime and documentation checks). Human Verification was owner-declared done on 2026-09-28 for the two observations reported in PR #62; the other proposed browser checks were not individually reported as performed. CI passed on PR head `dab10e82f8db8dbd3a5f8a87d0edaed044974ab5` before merge. See PR #62 for the exact evidence.

## SS-035 — CI test result visibility (#59)

- Cancelled and closed as not planned on 2026-09-28, with PR #60 closed without merging and no part delivered. Both the static-guidance presentation (head `a45a4ce`) and the layer-bearing suite-name replacement (head `8a6b0d8`) failed Human Verification of the rendered GitHub Job Summaries despite passing CI, and the owner returned to the product roadmap. Nothing from PR #60 or branch `feat/ss-035-test-classification` reached `main`, and none of it may be reused. The closed local and remote branches require explicit cleanup per the contribution branch lifecycle.

## SS-034 — Product Media Upload (#57)

- Completed and merged via PR #58 (squash commit `31dcdef`, merged 2026-09-25): one validated, re-encoded JPEG per Product stored with the Product in bounded backend process memory under one Catalog store lock, with fixed limits (3 MiB multipart request, 2 MiB input file, 2048 pixels per side, 4 million pixels total, 2 MiB normalized JPEG output, 32 MiB aggregate stored bytes); exhausted capacity returns `413` with the distinct `storage-capacity-exceeded` code, and rejection changes nothing. Products carry a read-only nullable `uploadedMediaId`; uploaded media takes display precedence on Market cards and Product detail with the curated `mediaKey` asset and the monogram fallback retained; full `PUT` preserves uploaded media. The Admin surface is route-based: `/admin/products` is management-only, `/admin/products/new` creates first with `mediaKey: null` and then uploads with retry and no duplicate create, and `/admin/products/{id}/edit` stages replacement or confirmed removal, reports field/media partial success for the separate requests, and reconciles uncertain outcomes by reading the Product. [ADR 0004](docs/adr/0004-adopt-product-media-upload.md) supersedes the no-upload decision of [ADR 0003](docs/adr/0003-adopt-optional-product-media-reference.md); the accepted EXIF orientation limitation and local-only aggregate-cap risk remain.
- Verification: Agent Verification passed (backend 99 tests; frontend typecheck, 107 tests across 12 files, production build); Human Verification owner-reported approved 2026-09-25 including the targeted create/edit image recheck; CI passed on the exact final head `7c793c95452ade8cd57c1a50ffe05f06c40077c6` before the squash merge. See PR #58 for the full evidence.

## SS-033 — Admin Catalog Management (#55)

- Completed and merged via PR #56 (squash commit `5ac10a4`): a distinct `/admin/products` surface lists Products with ID, name, description, price, and media, filters locally by case-insensitive name, and creates, edits, and deletes Products through `POST`, full-replacement `PUT /api/products/{id}`, and `DELETE /api/products/{id}` after explicit inline confirmation; absent IDs return `404`, and deletion returns `409 Conflict` while the Product is in the current Cart. A successful mutation whose list refresh fails keeps its success message, reports that the change was saved but the list could not be refreshed, and offers a working retry. Frontend routing selects Market, Admin, or a not-found view from `window.location.pathname` with same-origin links and no router dependency; `/admin/products` is navigation only and provides no access control. Product update and deletion are atomic per identity, and the neutral `CatalogCartCoordinator` keeps Catalog unaware of Cart storage with the dependency one-way (Cart → Catalog); the guaranteed invariant is single-process API-path only.
- Verification: Agent Verification passed (backend 69 tests; frontend typecheck, 78 tests across 10 files, production build; documentation and diff checks; local Vite route and API checks); Human Verification passed 2026-09-23 based on the owner's reported browser checks; completed review and CI passed on the exact final head `2d176d43e3f1b03eedd49b7dd82b704b994e85d3` before the squash merge. See PR #56 for the full evidence and the final 78-test frontend record.

## SS-032 — Implement Checkout vertical slice (#53)

- Completed and merged via PR #54 (squash commit `20b7d537`): Checkout is an editable live view of the current authoritative Cart. Entering Checkout is a local view transition that creates no backend resource; the surface renders the shared editable Cart item row, and `Catalog` remains the single owner of Cart state, so every server response updates quantities, line subtotals, and total. The earlier immutable-snapshot and read-only-review designs were superseded by owner decision. No backend Checkout module, identity, storage, or API exists. `Cart.snapshot()` remains the atomic Cart read primitive; the immutable transactional snapshot is now provided by Payment Simulator (SS-036) at initiation, and Order will later derive from the payment result. No ADR; follows ADR 0001.
- Verification: Agent Verification passed (backend 47 tests; frontend typecheck, 54 tests, production build; documentation and diff checks); Human Verification passed 2026-09-23; CI passed on the exact final head `5405f419ce41be343a52c9b716c3882f339fc228` before the squash merge. See PR #54 for the full evidence.

## Next Capability Sequence (owner-approved 2026-09-23)

- Product Media Upload (SS-034) is complete and merged via PR #58. Payment Simulator (SS-036) is complete and merged via PR #62. Order creation (SS-037) is complete and merged via PR #67. The First Order end-to-end journey (SS-039) is complete and merged via PR #70. The `v0.1.0` release was published on 2026-10-15 from commit `23cebe2` (SS-040 preparation and SS-041 dependency remediation complete). SS-042 — Minimal real-browser First Order regression suite (#77) is complete and merged via PR #78 (squash `eb829cc`, merged 2026-10-15; two Chromium Playwright tests against the real stack; see the SS-042 block above). SS-044 (#81) — Market Product-name search is complete and merged via PR #82 (squash `8b32000`, merged 2026-10-15); it was renumbered from SS-043 because that identifier belongs to Issue #80 from the cancelled rebuild. The next engineering task, tool-agnostic, versioned agent role instructions for orchestrators and specialized agents, with tool-specific integration kept separate, is complete: SS-045 (#84) merged via PR #85 (squash `54b9afc`, merged 2026-10-16), so its identifier is allocated and the work is closed. SS-046 (#87) — versioned agent-instruction adoption and delivery validation — is complete and merged via PR #88 (squash `099ed1c`, merged 2026-10-19), so its identifier is allocated and the work is closed. The next product capability remains unselected. SS-049 (#95) is in Build for the first PostgreSQL persistence slice: Orders and items become durable, the Order capacity guard is removed, and PostgreSQL becomes required at startup; Products, media, Cart, and Payment attempts remain process-local. SS-038 is complete and closed. Product Media Upload superseded the curated-only media direction by owner decision, and its ADR 0004 supersedes the no-upload decision of ADR 0003 while preserving the curated mapping, nullable `mediaKey`, and fallback rules; ADR 0005 records the simulated-payment snapshot ownership and atomicity direction; ADR 0006 records the original Order ownership decision; ADR 0007 records the attempt-addressed browser recovery contract; ADR 0008 records PostgreSQL Order persistence and supersedes ADR 0006's persistence deferral and capacity/restart-loss consequences. Identifiers are allocated only when Issues are created; no future identifier is reserved.

## SS-031 — Elevate Product Storefront UX/UI (#49)

- Completed and merged via PR #52 (squash commit `20d9610`): the Catalog UI is split into `ProductBrowse`, `ProductDetail`, `ProductSetupTools`, and `ProductMedia` over a small shared `Button`, `FormField`, and `StatusMessage` primitive layer; browse and detail hierarchy, feedback tones, placeholder and empty states, and focus return to the originating View details control are refined; amounts are grouped without a currency symbol. Product carries an optional nullable `mediaKey` (lowercase slug, 40-character limit) through the domain, create request, and response; `web/src/catalog/mediaCatalog.ts` maps curated keys to rights-verified local assets in `web/public/media/` documented in `ATTRIBUTION.md`, with a monogram fallback for absent, unmapped, or failed media. The permanent Cart sidebar is replaced by an accessible drawer with dialog semantics, focus entry, Tab containment, Escape and close behavior, focus return, and internal scrolling; "items" means the sum of item quantities. The Cart API contract is unchanged, and [ADR 0003](docs/adr/0003-adopt-optional-product-media-reference.md) records the media decision.
- Verification: Human Verification passed 2026-09-22, including the focus-containment and mobile grid corrections; CI passed on the final head before the squash merge. See PR #52 for the full evidence.

## Local Development Launcher Maintenance (#50)

- Completed and merged via PR #51 (squash commit `729063e`): `scripts/dev.sh` verifies process-group ownership without `ps`, treats a valid `JAVA_HOME` as the authoritative Java selection and normalizes it before appending `/bin` exactly once to the `PATH` it prepends for child processes, refuses to start when the required backend (8080) or frontend (5173) port is already in use, and accepts backend health only while its own backend process group is running. This fixes the Windows Git Bash `Error: Unable to determine the Java version from PATH.` failure caused by a legacy Oracle `java8path` shim ahead of the JDK and prevents a second launcher instance from attaching to another instance's stack. `docs/LOCAL-DEVELOPMENT.md` and the `ss-023` learning note document the behavior.
- Verification: the failure was reproduced with exit 2; the launcher started and cleanly stopped from a fresh login shell with both child JVMs from the `JAVA_HOME` JDK; occupied backend and frontend ports were refused without disturbing the first instance; a focused harness verified both `java_home_bin_path` branches; the owner's manual validation recorded Human Verification as passed; Repository validation, Backend, Frontend, CodeQL, and GitGuardian passed on PR #51.

## SS-030 — Formalize Issue and Project Handoff Protocol (#47)

- Completed and merged via PR #48 (squash commit `ed13ab9`): the canonical Issue Handoff (11 ordered fields with the controlled `Planned`/`Awaiting approval`/`In Build`/`Blocked`/`Paused`/`Completed` status), Pull Request Handoff (12 fields), and `PROJECT_HANDOFF.md` snapshot rules in `docs/AI-GOVERNANCE.md`; the Issue Form with every canonical item required, `blank_issues_enabled: false`, the pull request template, and the handoff-heading step in the Repository validation job. No new workflow, action, permission, dependency, or ruleset.
- Decisions: one canonical protocol with pointers from AGENTS/CONTRIBUTING; the Issue Handoff applies to new Issues only, so existing and historical Issues are not retrofitted; the Issue Form is the enforced UI path while API- or agent-created Issues must reproduce the canonical items manually; the contract is the ordered item set, not a literal `## Issue Handoff` heading in form-created bodies; no automatic labels, assignees, or Project metadata; required status checks remain deferred; no ADR.
- Agent Verification and CI Verification passed for the final implementation state; exact evidence is recorded in PR #48.
- Human Verification: pending under the owner-approved default-branch-only exception — the Issue Form composer check remains pending because #49 was created through the API and editing an issue does not exercise the New issue form, and the pull request template composer check remains pending until a pull request is created through the web composer. Neither check has been performed or claimed as passed.
- Next step: run the Issue Form composer check when an Issue is next created through the web form and the pull request template composer check when a pull request is next created through the web composer; if either fails, open a corrective pull request or Issue immediately.

## SS-029 — Enrich Product discovery experience (#45)

- Completed and merged via PR #46 (squash commit `c61aa2b`): a validated non-blank `description` end-to-end through the Product API and frontend, card descriptions, a local `ProductDetail` view with focus-on-open, preserved direct card-level Add to Cart, and an unchanged Cart contract. No ADR.
- Verification: backend 37 tests, frontend 16 tests, and the frontend production build passed locally; Human Verification passed, including desktop and narrow layouts, keyboard and focus behavior, and Cart state.
- CI Verification: Repository validation, Backend, Frontend, CodeQL, and GitGuardian all passed on PR head `0fe50fd` (verified remotely) before the squash merge.
