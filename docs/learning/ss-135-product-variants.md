# SS-135: Variants Without A New Kind Of Sellable Thing

- Status: Active
- Work date: 2026-11-29
- Last reviewed: 2026-11-29
- Work item: SS-135
- Pull request: See the Issue
- ADRs: [ADR 0024](../adr/0024-product-variants-keep-stock-under-the-variant-id.md)
- Canonical documentation: [Architecture](../ARCHITECTURE.md)

`Last reviewed` records document maintenance or revalidation, not personal study activity.

## What you should learn

- How to add a dimension to an existing model by reusing what is keyed by ID.
- Why a nullable column keeps old rows and old clients valid.
- Why an Order keeps a text label, not only a reference.

### Core — Know this for interviews

Stock, history and cancellation were already keyed by an ID. A variant simply gets its own ID and its own stock record, so none of that code changed. The new work is the variant table, the Cart and Order line identity, and the screens.

## Concepts explained

### Identity of a line

A Cart line used to be "the Product". It is now "the Product and, if it has variants, the variant". Two sizes of one Product are two lines with their own quantity and stock limit. A unique index on `COALESCE(variant_id, zero UUID)` keeps one line per pair while old rows (no variant) stay valid.

### Keep the words on the Order

The Order stores the variant's label as text. If the variant is renamed or deleted later, the receipt still says what was bought.

### Updating a list by ID

The form sends the whole variant list. Rows with an ID are kept (so their stock and history survive), rows without one are new, and rows left out are deleted. Validating the whole list before saving anything means a bad row changes nothing.

### Compatible growth

`variants` is empty for a Product without any, and the Cart and Order calls are unchanged for it. The server refuses what cannot be decided for the buyer (a missing variant) instead of guessing.

## Repository evidence

`V19__create_product_variants.sql`, `Variant`, `ProductApplicationService`, `CartApplicationService`, `JdbcCartStore`, `JdbcOrderStore`, `ProductVariantsApiTest`, `ProductVariantsOrderTest`, `web/src/catalog/ProductDetail.tsx`, `web/src/admin/ProductVariantsSection.tsx`, `web/e2e/variants.spec.ts`.
