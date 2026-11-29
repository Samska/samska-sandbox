# ADR 0025: Discount Codes Are Priced And Redeemed On The Server

- Status: Accepted
- Date: 2026-11-29
- Decision makers: Owner (scope in SS-134), implemented by the agent
- Related: SS-134, SS-135 (variants), [Architecture](../ARCHITECTURE.md), [learning record](../learning/ss-134-discount-codes.md)
- Learning notes: [SS-134](../learning/ss-134-discount-codes.md)

## Context

A buyer may enter one optional code at the Cart or Checkout. The discount changes the amount an Order charges, so the number the screen shows must never be the number the server trusts. A code may have a usage limit, and two Orders can compete for the last use.

## Decision

- Codes live in `discount_codes` (`V20`): upper-case code as the key, `PERCENT` or `FIXED`, a value, an optional last day and an optional usage limit, a used count and an active flag. Admin endpoints (`/api/admin/discount-codes`) create, list and edit them; a code is deactivated, never deleted, so Orders keep a valid reference.
- The Cart holds at most one code (`cart.discount_code`). Applying or removing one changes the Cart revision. Every Cart response carries the subtotal, the code, the discount, why the code stopped working (if it did) and the total, all computed by the server. The request to place an Order carries no amount; any amount in it is ignored.
- Rounding: a percentage discount is rounded half up to two decimals, and a discount never exceeds the subtotal, so a total is never negative.
- The Order redeems the code in its own transaction with one conditional `UPDATE ... SET used_count = used_count + 1 WHERE active AND not expired AND (usage_limit IS NULL OR used_count < usage_limit)`. If no row changes the Order is rejected with `409 discount-*` and nothing is stored. Two Orders competing for the last use therefore cannot both succeed, without an application lock.
- The Order stores the code, the discount amount and the discounted total, so a receipt stays correct if the code is later edited. A cancelled Order does **not** return the use: the code was honoured at the time, and returning it would let a code be reused by cancelling and reordering.

## Alternatives Considered

- **Compute the total in the browser and send it.** Simple, but the buyer could send any amount.
- **Count uses by reading Orders.** It needs a lock or a retry loop to stay correct under concurrency; the conditional update is atomic by itself.
- **Return the use on cancellation.** Fairer for a genuine cancel, but it makes a limited code unlimited for anyone willing to cancel; with one buyer the benefit is small.
- **Stacking several codes.** Out of scope; one code keeps the rules and the receipt simple.

## Consequences

- The Cart can show a code that has since expired or run out: the response carries `discountProblem` and a zero discount, and placing the Order is refused until the code is removed or fixed.
- Existing Orders and clients are unaffected: `discount_amount` defaults to 0 and the new response fields are additive.
- The in-memory profile has no Orders, so redemption is tested only against PostgreSQL.

## Validation

`DiscountCodeTest` (rounding and rules), `DiscountCodesApiTest` (admin and Cart, in-memory), `DiscountOrderTest` (Order, concurrency of the last use, cancellation, tampered total, PostgreSQL), component and API tests for the field, totals and Admin page, and `web/e2e/discount.spec.ts`. Revisit if stacking, per-product codes or returning uses on cancellation are requested.
