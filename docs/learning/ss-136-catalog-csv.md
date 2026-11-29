# SS-136: Treat A Spreadsheet Upload As Hostile Until It Is Proven Otherwise

- Status: Active
- Work date: 2026-11-29
- Last reviewed: 2026-11-29
- Work item: SS-136
- Pull request: See the Issue
- ADRs: [ADR 0027](../adr/0027-catalog-csv-is-checked-whole-and-applied-in-one-transaction.md)
- Canonical documentation: [Architecture](../ARCHITECTURE.md)

`Last reviewed` records document maintenance or revalidation, not personal study activity.

## What you should learn

- What CSV injection is and how a reversible escape defeats it.
- Why "validate everything, then apply in one transaction" beats "apply what works".
- How a stateless preview and confirm avoids storing uploads.

### Core — Know this for interviews

A spreadsheet runs a cell that starts with `=`, `+`, `-` or `@` as a formula. The export therefore prefixes such cells with an apostrophe, and the import removes exactly one, so data survives a round trip while a formula never reaches a spreadsheet as one. The import validates the whole file before it writes anything and writes inside one transaction.

## Concepts explained

### Reversible escaping

Escaping must be undone exactly or a round trip corrupts data. A cell that already starts with an apostrophe before a formula character is escaped again on export, so the single removal on import restores it. A test writes and reads awkward cells and expects them back unchanged.

### Preview is the same code as import

The preview and the import both call the same analysis. What the Admin reviewed is what is applied, and a file that changed meaning in between is caught by the second check.

### Stateless confirmation

Instead of storing the upload and returning an ID, the browser re-sends the file on confirm. The server keeps nothing, so there is nothing to expire or clean up. The limit (1 MB) makes the repeat cheap.

### Identity of a row

Rows need a stable key. The catalog number is the database identity that is assigned once and never reused, so a number always means the same Product.

## Repository evidence

`CsvFormat`, `CatalogCsvService`, `CatalogCsvController`, `Atomically`, `CsvFormatTest`, `CatalogCsvApiTest`, `web/src/admin/AdminCatalogCsv.tsx`, `web/e2e/catalog-csv.spec.ts`.
