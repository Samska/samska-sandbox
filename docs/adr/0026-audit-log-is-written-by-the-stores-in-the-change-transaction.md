# ADR 0026: The Audit Log Is Written By The Stores, In The Change's Transaction

- Status: Accepted
- Date: 2026-11-29
- Decision makers: Owner (scope in SS-146), implemented by the agent
- Related: SS-146, SS-132, SS-134, SS-135, [Architecture](../ARCHITECTURE.md), [Security](../SECURITY.md), [learning record](../learning/ss-146-audit-log.md)
- Learning notes: [SS-146](../learning/ss-146-audit-log.md)

## Context

The owner wants to see what changed, when and by whom: Order status changes, Product and catalog edits, stock adjustments and discount code changes. A log that can miss a change, record a change that failed, or be edited afterwards would not be trusted.

## Decision

- `audit_log` (`V21`) holds an ID, the time, the account, a kind (`ORDER`, `PRODUCT`, `STOCK`, `CODE`, `CATALOG`), a target and a one-line before/after summary. A database trigger rejects every `UPDATE` and `DELETE`, and the application has no write endpoint, so entries cannot be changed through the application or by a mistake in it.
- The stores that perform a change write its entry through `AuditLog.record`, inside the same `@Transactional` method (`JdbcAuditLog.record` uses `Propagation.MANDATORY`, so calling it outside a transaction fails loudly). A change that fails or is refused leaves no entry; a change that commits has exactly one. Covered: Order status change, Product create, edit and delete, image and variant changes, stock adjustment and threshold, discount code create and change.
- Summaries carry names, amounts and statuses only. A description edit says "description changed" without the text; no email, address or secret is recorded. The actor is shown by display name, read from the account at query time.
- `GET /api/admin/audit-log?kind=&page=&size=` (Admin only) returns newest first and is the only endpoint.
- Changes not made through a request, such as the sample catalog seed, are not administrator actions and write nothing.

## Alternatives Considered

- **Log from the controllers or services.** The transaction would not span the change and the entry, so a crash between them could lose or invent a record; and the services also run for the in-memory profile, which has no transactions.
- **Database triggers on every table.** Atomic and impossible to forget, but the summary would be raw column diffs without the actor, and each table needs its own trigger to maintain.
- **Event publication after commit.** Entries could be lost when the process stops between commit and handler.
- **Store the actor's e-mail.** Personal data in an append-only table cannot be corrected later; the account ID plus a join keeps the log free of it.

## Consequences

- Each store takes an `AuditLog`, so a new covered change must add its own `record` call; a test per covered change guards this.
- Creating a Product with variants writes a "Created" entry and a "Variants" entry, because the two are separate store operations.
- The in-memory profile keeps an empty log that no store writes to; the covered paths are tested against PostgreSQL.
- The table grows without bound; retention is out of scope (SS-146).

## Validation

`AuditLogApiTest` (PostgreSQL: one entry per change, none for a refused change, filter and paging, Admin only, trigger rejects update and delete), component tests for the screen and `web/e2e/audit-log.spec.ts`. Revisit if export, retention or alerts are requested.
