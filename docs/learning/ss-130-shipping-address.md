# SS-130: Delivery Address And Order Note

- Status: Active
- Work date: 2026-11-28
- Last reviewed: 2026-11-28
- Work item: SS-130
- Pull request: See the Issue
- ADRs: None
- Canonical documentation: [Architecture](../ARCHITECTURE.md#paged-lists-ss-129), [Security](../SECURITY.md)

`Last reviewed` records document maintenance or revalidation, not personal study activity.

## What you should learn

- Why an Order copies the address instead of pointing at one.
- Why the server validates what the form already validated.
- How a "remember the last value" feature can stay a read-only query.

### Core — Know this for interviews

Client validation is a convenience, server validation is the rule. The browser form explains each mistake and moves focus to the first one, but the API repeats the same checks, because any client can call it directly.

## Concepts explained

### A snapshot, not a reference

The address lives in columns on `orders`, like the item names and prices. A later change of address cannot rewrite history. A `CHECK` makes the columns all-or-nothing, and old Orders keep them empty.

### Remembering the last address

`GET /api/orders/last-address` reads the newest Order's snapshot and answers `204` when there is none. There is no separate address table to keep in sync; the form prefills it only if the buyer has not started typing.

### Accessible errors

Each field has a visible message tied to it with `aria-describedby` and `aria-invalid`, and a failed submit focuses the first invalid field. Playwright runs axe on the empty and the error state.

## Repository evidence

`ShippingAddress`, `V16__add_order_shipping_address.sql`, `JdbcOrderStore`, `OrderTrackingApiTest`, `web/src/order/address.ts`, `web/src/checkout/ShippingForm.tsx`, `web/e2e/first-order.spec.ts`.
