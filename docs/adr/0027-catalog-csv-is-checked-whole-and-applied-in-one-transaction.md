# ADR 0027: The Catalog CSV Is Checked As A Whole And Applied In One Transaction

- Status: Accepted
- Date: 2026-11-29
- Decision makers: Owner (scope in SS-136), implemented by the agent
- Related: SS-136, SS-146 (audit log), [Architecture](../ARCHITECTURE.md), [Security](../SECURITY.md), [learning record](../learning/ss-136-catalog-csv.md)
- Learning notes: [SS-136](../learning/ss-136-catalog-csv.md)

## Context

The Admin wants to change many Products at once. A spreadsheet file is untrusted input, and a half-applied import would leave a catalog nobody chose. A file that is opened in a spreadsheet later must not run a formula planted in a product name. There was no stable "catalog number" to match rows to Products.

## Decision

- Plain RFC 4180 CSV, UTF-8, columns `number,name,category,price,stock,description`. No new dependency: the reader and writer are about 120 lines and are covered by tests with hostile input. Limits: 1 MB and 500 rows, checked before parsing rows.
- The catalog number is the Product's `position` (`products.position`, an identity assigned once and never reused), exported as four digits. A row with a number updates that Product, a row without one creates a Product, an unknown or repeated number is an error. No schema change and no API field was needed.
- Import is two calls with no server-side state: **preview** reads the file and returns a result per line (new, update, no change, or error with a reason and the line number); **import** reads the same file again, runs the same checks, and applies it. Any error in either call means nothing is applied. The browser keeps the file between the two calls.
- Applying runs in one transaction through a small `Atomically` port (a `TransactionTemplate` on PostgreSQL, a plain call in the in-memory profile). Product changes go through the existing application service and stock changes through the Inventory (`SET`, reason "Catalog CSV import"), so validation, the stock history and the audit log (SS-146) behave exactly as for a manual edit. One extra `CATALOG` audit entry summarises the import.
- CSV injection: a written cell whose first character (after any apostrophes) is `=`, `+`, `-`, `@`, a tab or a carriage return gets one leading apostrophe; reading removes one apostrophe from such a cell. Therefore an export imports back unchanged, and a hostile name stays plain text. Cells are never evaluated.
- A Product with variants exports the sum of its variants as stock; the import accepts that number unchanged but refuses a different one ("Stock is set per variant"). Images, variants and gallery columns are out of scope.
- CSV limits are stricter than the model (name 120, description 2000, price with at most two decimals up to 9,999,999.99), so a file cannot create a value the screens cannot show.

## Alternatives Considered

- **A CSV library.** Handles more dialects, but the format here is fixed and a dependency has to be justified; the hand-written reader is small and tested.
- **Server-side import sessions (upload, then confirm by ID).** Avoids sending the file twice, but needs expiry and cleanup of stored files; re-sending 1 MB at most is simpler and keeps the server stateless.
- **Match by name or by Product ID.** Names are not unique; UUIDs are unreadable in a spreadsheet.
- **Skip bad rows and apply the rest.** Faster for the Admin, but the result would differ from the preview the Admin approved.

## Consequences

- The file is validated twice; a catalog change between preview and confirm is caught by the second check, not by a stored token.
- Deleting Products is not possible through CSV.
- The import writes one audit entry per changed Product plus the summary entry.

## Validation

`CsvFormatTest` (quoting, neutralising, round trip), `CatalogCsvApiTest` (PostgreSQL: round trip changes nothing, update and create, errors with line numbers apply nothing, hostile cells, unreadable files, Admin only), component tests for the screen and `web/e2e/catalog-csv.spec.ts`. Revisit for deletes, variant or image columns, or files above 500 rows.
