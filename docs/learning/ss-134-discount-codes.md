# SS-134: Never Trust The Total The Screen Shows

- Status: Active
- Work date: 2026-11-29
- Last reviewed: 2026-11-29
- Work item: SS-134
- Pull request: See the Issue
- ADRs: [ADR 0025](../adr/0025-discount-codes-are-priced-and-redeemed-on-the-server.md)
- Canonical documentation: [Architecture](../ARCHITECTURE.md)

`Last reviewed` records document maintenance or revalidation, not personal study activity.

## What you should learn

- Why money is computed once, on the server, and the client only displays it.
- How one conditional `UPDATE` makes "use a limited resource" safe under concurrency.
- Why an Order copies the amounts it was charged.

### Core — Know this for interviews

Anything the browser sends can be forged, so the request to place an Order carries no price. The server recomputes the subtotal, the discount and the total from the Cart and the code, and the redemption is a single `UPDATE ... WHERE used_count < usage_limit` whose affected-row count says whether the use was granted.

## Concepts explained

### Atomic check and change

"Read the count, compare, then write" lets two buyers both see one use left. Folding the check into the `UPDATE`'s `WHERE` makes the database decide, row by row, so exactly one succeeds. The loser gets `409 discount-used-up` and the Order transaction rolls back, so stock and the Cart are untouched.

### Rounding is a rule, not an accident

A percentage of a price has fractions of a cent. The rule here is half up to two decimals, and the discount is capped at the subtotal. Writing the rule down (and testing the edges) is what stops a one-cent difference between screens.

### A code that stops working

The Cart is stored, so a code can expire after it was applied. The response says so (`discountProblem`) and the screen shows it, while Order placement refuses. The visitor is told why, and nothing is charged wrongly.

### Snapshot what was charged

The Order stores the code, the discount and the total. Editing or deactivating the code later does not change a receipt.

## Repository evidence

`V20__create_discount_codes.sql`, `DiscountCode`, `JdbcDiscountStore`, `CartApplicationService`, `JdbcOrderStore`, `DiscountCodeTest`, `DiscountCodesApiTest`, `DiscountOrderTest`, `web/src/cart/DiscountCodeField.tsx`, `web/src/admin/AdminDiscountCodes.tsx`, `web/e2e/discount.spec.ts`.
