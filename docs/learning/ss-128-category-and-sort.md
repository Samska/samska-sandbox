# SS-128: Category, Sort And A Shareable Market View

- Status: Active
- Work date: 2026-11-28
- Last reviewed: 2026-11-28
- Work item: SS-128
- Pull request: See the Issue
- ADRs: None
- Canonical documentation: [Architecture](../ARCHITECTURE.md#paged-lists-ss-129), [Product](../PRODUCT.md)

`Last reviewed` records document maintenance or revalidation, not personal study activity.

## What you should learn

- How to add a column to a live table and fill it for existing rows.
- Why a sort order is chosen from a fixed list instead of being pasted into SQL.
- Why view state that a person may want to share belongs in the URL.

### Core — Know this for interviews

A query parameter that selects a column or direction must never be concatenated into SQL. The code maps each allowed value to a fixed fragment and rejects anything else, so injection is impossible by construction and a typo is a visible `400`. The same fixed set is also enforced in the database with a `CHECK` constraint, so a bad value cannot get in by another route.

## Concepts explained

### A migration that fills the old rows

`V15` adds a nullable `category`, constrains it to the four known names and back-fills the 18 example Products by name. Products the administrator created keep no category until one is chosen, and they still appear when no category filter is active.

### Stable paging needs a tie-breaker

Sorting by price puts equal prices in any order, so a Product could appear on two pages or none. Every sort ends with the catalog position, which is unique.

### State in the URL

Search, category, sort and page are read from the URL on load and written back with `replaceState`. Unknown values fall back to the defaults, so a hand-edited link never breaks the page.

## Repository evidence

`V15__add_product_category.sql`, `ProductSort`, `JdbcProductStore.orderBy`, `ProductFilterApiTest`, `web/src/catalog/Catalog.tsx`, `web/e2e/market-filters.spec.ts`.
