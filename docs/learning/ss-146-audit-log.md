# SS-146: A Log You Can Trust Is Written With The Change

- Status: Active
- Work date: 2026-11-29
- Last reviewed: 2026-11-29
- Work item: SS-146
- Pull request: See the Issue
- ADRs: [ADR 0026](../adr/0026-audit-log-is-written-by-the-stores-in-the-change-transaction.md)
- Canonical documentation: [Architecture](../ARCHITECTURE.md)

`Last reviewed` records document maintenance or revalidation, not personal study activity.

## What you should learn

- Why an audit entry belongs in the same transaction as the change it describes.
- How a database trigger makes a table append-only regardless of application code.
- How to keep personal data out of a record that can never be corrected.

### Core — Know this for interviews

If the change and its record are two transactions, a crash between them leaves a change nobody can see, or a record of a change that never happened. Writing both in one transaction makes them succeed or fail together. `Propagation.MANDATORY` turns a forgotten transaction into an immediate error instead of a silent gap.

## Concepts explained

### Atomic with the change

The store updates the Order status and inserts the entry in one transaction. A refused change (the Order already has that status) throws before the entry is written, so nothing is recorded.

### Append-only by the database

Application code can be wrong, so the table itself refuses `UPDATE` and `DELETE` with a trigger. The test tries both directly and expects the error.

### Data minimisation

The entry stores the account's ID and shows its display name through a join, and summaries use names and amounts. Because entries cannot be corrected, anything personal put in them would stay forever, so it is never put in.

### Know the limits

Creating a Product with variants is two store operations and so two entries. Writing that down is better than pretending the rule is "one per request".

## Repository evidence

`V21__create_audit_log.sql`, `AuditLog`, `JdbcAuditLog`, `JdbcShipmentStore`, `JdbcProductStore`, `JdbcInventory`, `JdbcDiscountStore`, `AuditLogApiTest`, `web/src/admin/AdminAuditLog.tsx`, `web/e2e/audit-log.spec.ts`.
