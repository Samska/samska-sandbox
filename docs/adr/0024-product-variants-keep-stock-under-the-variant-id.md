# ADR 0024: Product Variants Keep Their Stock Under The Variant ID

- Status: Accepted
- Date: 2026-11-29
- Decision makers: Owner (scope in SS-135), implemented by the agent
- Related: SS-135, SS-132 (stock history), SS-133 (gallery), [Architecture](../ARCHITECTURE.md), [learning record](../learning/ss-135-product-variants.md)
- Learning notes: [SS-135](../learning/ss-135-product-variants.md)

## Context

A Product can be offered in sizes and colours. Each combination needs its own stock, may cost a little more or less, and must be recorded on the Cart line and the Order. The Inventory (SS-132) already keeps units, a reason-bearing history and cancellation restocks per ID, and the Cart, Order and shipping code all work with Product IDs. Existing Orders and the 18 seeded Products must not change.

## Decision

- A variant is a row in `product_variants` (`V19`): its own ID, size, colour, a price difference and a position, unique by Product, size and colour whatever the letter case. There are at most 20 per Product and exactly two options (size and colour), as the issue's scope says.
- The variant's stock is kept by the existing Inventory under the **variant's ID**, exactly as a Product without variants keeps it under the Product ID. Adjustments, history, low-stock marking, consumption by an Order and the restock on cancellation therefore work unchanged. A Product with variants has no stock of its own: the number shown for it is the sum of its variants.
- A Cart line is identified by Product and variant (`ProductReference` gains a nullable `variantId`; `cart_items` and `order_items` gain `variant_id` and `variant_label`, null for existing rows). The unit price is the Product price plus the difference, fixed when the line is added, as before. The server refuses a Product with variants added without one (`400 variant-required`) and a variant the Product does not have (`400 unknown-variant`).
- Order lines keep the Product ID and add the variant ID and a text label ("L / Navy"), so an Order still reads correctly after the variant is edited or deleted. Consuming and restocking use the variant ID when there is one.
- The Admin form submits the variant list with the Product. A variant that carries its ID keeps it (and so its stock and history); one without an ID is new; one left out is removed together with its stock record. Omitting the list leaves the variants as they are.

## Alternatives Considered

- **A SKU table that replaces the Product as the sellable unit.** Cleaner in theory, but every Cart, Order, stock and shipping path would change at once and the existing data would need rewriting. Reusing the ID-keyed Inventory gave the same behaviour with additive columns.
- **A stock column on the variant row.** It would duplicate the Inventory's history, reasons, threshold and restock logic.
- **Free option dimensions (a key-value list).** The issue limits scope to size and colour; a general model is more than the practice goal needs.
- **Treating a variant as a separate Product.** It would split price, description, images and Market listing across entries.

## Consequences

- Existing clients keep working: a Product without variants has `variants: []` and the same Cart and Order calls. The Cart item and Order item responses gain a nullable variant label.
- Deleting a variant (or the Product) forgets its stock record; an unplaced Cart line for it then fails at the Cart or Order as out of stock, and a placed Order keeps its label.
- The stock key is a plain ID with no foreign key, so a mistake would not be caught by the database; tests cover the Cart, Order, cancellation and history paths against PostgreSQL.
- Colours are free text, so the interface shows named buttons, not colour swatches.

## Validation

`ProductVariantsApiTest` (in-memory), `JdbcProductStoreTest`, `ProductVariantsOrderTest` (PostgreSQL), component tests for the detail, Cart and Admin screens, and `web/e2e/variants.spec.ts`. Revisit when a third option dimension or variant images are requested.
