# Product

## Purpose

Samska Sandbox is a public, non-commercial educational engineering platform. It uses a fictional commerce and logistics domain to progressively practice real-world engineering disciplines, including software, backend, frontend, mobile, quality, security, DevOps, platform, SRE, observability, performance, data, architecture, and AI-assisted software engineering.

The project's non-commercial purpose does not restrict downstream use of the Apache-2.0 licensed source code.

## Brand And Design Direction

Samska Store is the confirmed commercial storefront name for the redesign work. Samska Sandbox remains the engineering project name. The production application has **not** been rebranded.

The approved Candidate 03 visual direction is a warm bone canvas, graphite text, a signal-blue primary action, an editorial serif for display, a neutral sans for UI, and prominent product photography. Candidate 03 applies that direction to the reviewed storefront catalog at 1440 and 390, foundations, and components, with native Penpot components, design tokens, and documented 768/320 reflow rules. SS-053 Batch 1 extends that direction to the current-interface shell and functional Market and is owner-approved. SS-054 Batch 2 adds the Product detail and Cart drawer designs, received qualified first-version visual acceptance, and was completed through Issue #104 and merged PR #105. SS-055 Batch 3 adds the Checkout and simulated Payment designs, including the approved minimal payment-attempt recovery surface, at `revn 96`; it received owner-reported visual acceptance “Parece ok” and is completed through Issue #106 and merged PR #107. SS-056 Batch 4 adds Order/recovery, Admin list/create/edit, and not-found/fallback designs and is owner-reported visually approved at its named version with the exact answer “Eu aprovo” (2026-10-29); the seven-file documentation is approved and commit/push is authorized. After successful push, the separate PR creation decision is the next gate. The reviewed screens remain subject to review for future photographic assets, later screens, and production implementation.

Design work uses Penpot Cloud Professional ($0) and the hosted remote MCP server. Git versions the [design record](design/samska-store/README.md) and [token JSON](design/samska-store/tokens.json); the native `.penpot` file and PNG exports remain outside the repository and are referenced by path and hash. Candidate 03 is owner-approved in Penpot for design, and SS-053 Batch 1 is owner-approved for the current-interface shell and Market, as recorded in [the design record](design/samska-store/README.md); the accepted candidates contain provisional illustrations. SS-054 Batch 2 has qualified first-version visual acceptance and is completed through Issue #104 and merged PR #105. SS-055 Batch 3 is completed through Issue #106 and merged PR #107; the owner reported visual acceptance “Parece ok” for the named version, and that acceptance remains visual only. SS-056 Batch 4 is owner-reported visually approved at its named version with the exact answer “Eu aprovo” (2026-10-29); the seven-file documentation is approved and commit/push is authorized. After successful push, the separate PR creation decision is the next gate. These approvals do not cover future photographic assets, later screens, application/browser Human Verification, application implementation, or production adoption. Previous reference images and visual directions are discussion material, not an approved baseline. No production UI adoption is authorized. The design-review and implementation boundary follows [Frontend Design Review](AI-GOVERNANCE.md#frontend-design-review).

## Current Scope

The repository currently contains Java and React applications, a local PostgreSQL runtime, a Catalog boundary with a framework-independent Product domain model, and a Cart boundary whose single current Cart survives a backend restart; Checkout is an editable frontend view of the current Cart. Each Product has a validated name, description, price, and optional media key, and the Catalog HTTP API supports Product creation, collection browsing, identity retrieval, full update, and deletion with that data. The React UI provides a refined commerce storefront: responsive Product browsing with consistent product cards, a selectable Product detail view with curated local media or an intentional monogram fallback and focus return to browsing, unified loading, pending, success, and error feedback, an accessible Cart drawer, quantity updates, item removal, and server-calculated totals. A non-empty Cart exposes a Checkout view that presents the current Cart's Product identities, names, unit prices, quantities, line subtotals, and total, and lets the user edit quantities and remove items directly using the existing Cart operations; every change is reflected immediately from the server response. The immutable transactional snapshot is now provided by Payment Simulator: the Checkout surface offers an explicit local-demo outcome (Approve, Decline, or Temporary failure) and a Simulate payment action, the backend captures a revision-checked immutable snapshot of the current Cart, and the simulated decision is owned by a bounded process-local Payment store with same-ID replay, one approval per unchanged Cart revision, and GET reconciliation. No real payment, credentials, or Order is created, and attempts are lost on backend restart. The application also provides a distinct Admin Product-management surface: `/admin/products` is a compact management list with local case-insensitive name search, thumbnails, price, and Edit/Delete actions; `/admin/products/new` hosts a dedicated creation form and `/admin/products/{id}/edit` a matching edit form, each with Name, Description, Price, and a staged Product image section. Deletion requires explicit confirmation and is refused with `409 Conflict` while the Product is in the current Cart; absent IDs return `404`. Creating or saving Product details and uploading or removing an image are separate requests: the forms report partial success accurately, never claim an unconfirmed result, and offer image retry without repeating the field operation. The Admin surface lets an administrator upload, replace, and remove one JPEG image per Product; uploads are validated and re-encoded server-side against fixed limits (3 MiB multipart request, 2 MiB input file, 2048 pixels per side, 4 million pixels, 2 MiB normalized output, 32 MiB aggregate stored bytes), stored only in bounded backend process memory, and lost with the Product on restart. Uploaded media takes display precedence in Market cards and Product detail, invalid uploads leave the current image unchanged, and removing an upload reveals the retained curated media or the monogram fallback. Re-encoding strips EXIF orientation, so some phone photos can appear sideways. The Market at `/` contains no Product setup or identity-lookup controls. `/admin/products` is a navigation path, not an access-control boundary, and provides no security before authentication and authorization exist. Catalog, Cart, and simulated payment attempts (including their captured snapshots and duplicate protection) are persisted in PostgreSQL; Checkout holds no server-side state. Orders and their items are persisted in PostgreSQL and survive a backend restart; Products, uploaded media, the Cart, and payment-attempt data are persisted too and survive a restart (SS-065 to SS-067). There is no authentication, real payment processing, or deployment environment.

Order creation is one explicit action, Place order, in Checkout. The server reads the Cart at the revision the customer reviewed, copies its items and total into an immutable Order persisted in PostgreSQL, takes the stock and empties the Cart, all in one transaction; repeating the same request ID returns the same Order, including after a backend restart, so an unconfirmed response can be retried without a duplicate. There is no payment step: the simulated payment of SS-036 was removed in SS-099 ([ADR 0021](adr/0021-remove-the-simulated-payment.md)) and every Order is approved directly. No real money moves.

The First Order journey (SS-039, simplified by SS-099): browse, add to the Cart, review it in Checkout, place the order and see its confirmation with the Order number. The Order then appears in the history and opens its simulated tracking. The attempt-addressed URLs, the "Payment not finished / Resume payment" notice and the recovery flows were removed together with the Payment attempt. Cart, Catalog, and Orders are durable.

Superseded by SS-129 and SS-128: Market search now runs on the server (paged, case-insensitive, accent-sensitive), the term is sent to the API as `q`, and search, category, sort and page are kept in the URL query so a view can be reloaded or shared; the SS-044 description below is kept as history. Market Product-name search (SS-044, #81) is complete and merged via PR #82 (squash `8b32000`, merged 2026-10-15): a local, case- and accent-insensitive substring filter on `Product.name` in the Market, held in `Catalog` state while `Catalog` is mounted so the term survives Product details and Market → Checkout → Back to Market, and reset only on full-page reload. The term is never written to the URL, history, sessionStorage, localStorage, or logs, and never sent to the API — `GET /api/products` is unchanged and the filter runs entirely in the browser over the already-loaded list. The displayed Product name is never re-formatted. By decision, Admin keeps its accent-sensitive filter (`String.prototype.toLowerCase` only); the documented difference is that Market is accent-insensitive and Admin is accent-sensitive. The Market search field is hidden while Products are loading, on load error, and when the Catalog is empty, and remains visible on a zero-match result; the count badge becomes the single polite live region, the zero-match block is plain text, and "Clear search" restores the full list without a new API request and returns focus to the search input. The existing focus-return mechanism for the originating View details control is reused; if that control is no longer in the map on return, focus falls back to the search input.

## Initial Product Milestone

v0.1.0, "First Order", will eventually enable a user to:

1. Open the web application.
2. Browse products.
3. Add a product to a cart.
4. Check out and place the order.
5. View an order confirmation.

Steps 1 through 5 are implemented. The journey was merged through PR #70 and simplified by SS-099. Agent Verification and the owner-reported browser verification remain distinct records. SS-037's original limited Human Verification record is unchanged, and its unobserved API replay, uncertain-response recovery, and accessibility checks are not retroactively marked as passed for SS-037.

Docker Compose provides local PostgreSQL, which the backend requires for Order persistence. The backend and frontend are not containerized. A future full-application workflow should remain simple when its behavior is justified.

## Future Domain Scope

The platform may evolve to cover customers, catalog, cart, checkout, orders, inventory, delivery, couriers, notifications, fraud/risk simulation, analytics, and a simulation engine. These are opportunities for progressive learning, not commitments to implement every domain.

## Product Constraints

- All data must be synthetic. No real customer data is permitted.
- There is no payment: orders are approved directly and nothing is charged. No real financial transactions are permitted.
- A future public demo must be constrained and disposable.
- AI agents may produce or modify code, but human accountability for decisions, review, validation, risk assessment, and understanding remains mandatory.

## Explicit Non-Goals

- Operating a real commerce business.
- Processing real payments.
- Storing or exposing real customer data.
- Building microservices before engineering evidence justifies extraction.
- Treating the roadmap as a mandatory technology adoption checklist.

See [the roadmap](ROADMAP.md) for planned work and [AI governance](AI-GOVERNANCE.md) for delivery responsibilities.

## Case-Study Page (SS-148)

A public page at `/case-study`, linked from the footer, tells the story of the project for readers such as recruiters: goals, an architecture diagram, six key ADRs with links, four screenshots and what was learned. It is static, available in English and Portuguese, follows the theme and needs no sign-in. The text lives in the message catalogs under `caseStudy.*`; screenshots are in `web/public/case-study/`. When a release changes the numbers or the architecture, update the page with the release (see [Releasing](RELEASING.md)).

