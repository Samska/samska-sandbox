# Query Review (SS-161)

Driven by the k6 baseline ([baseline](baseline.md)): with the 18 sample Products every read costs a few milliseconds, so the review generated 20,000 synthetic Products in a throwaway CI run (PostgreSQL 18, `EXPLAIN (ANALYZE)`, then the browse journey with 10 users) to see which queries would not scale. The catalog of this store is small and will stay small, so these numbers are insurance, not a current problem.

## What the plans showed (20,000 Products, GitHub runner)

| Query | Before | After the index |
| --- | --- | --- |
| Default Market page (order by name) | 10.1 ms: reads and sorts every row | **0.17 ms**: reads 8 rows from the index |
| Name search, page query | 28.4 ms: scans every row | **0.11 ms** (index order, stops after 8 matches) |
| Category filter, page query | 2.8 ms | **0.12 ms** |
| Deep page (offset 10,000) | 44.4 ms | **5.3 ms** |
| Sort by price, either direction | 5.8 ms | 5.8 ms (unchanged, not indexed) |
| Name search, total count | 28 ms | 28 ms (unchanged) |

## Decision

- **Added** `products_name_sort` on `(lower(name), position)` (migration `V22`): one additive index that serves the default order every Market page, search and category page uses. A test (`ProductNameIndexTest`) checks that the planner uses it.
- **Not added, with the evidence:** the name search count (`translate(lower(name)) LIKE '%word%'`) still scans every row, 28 ms at 20,000 Products. Fixing it needs the `pg_trgm` extension and an index on the exact expression; that is an extension plus a migration for a cost the real catalog (18 Products) never reaches, so it is deferred until a catalog of thousands exists. Price sorts were not indexed either (5.8 ms at 20,000).
- **Browse journey with 20,000 Products:** list p95 77 ms with the index versus 73 ms without. The page query is no longer the cost; the search count is, and the journey mixes searches in on purpose. So the API-level effect is small and the honest summary is that the database is not the bottleneck at this size.
- **Redis stays out.** No read costs enough to cache: the whole catalog read is a few milliseconds at the real size and tens of milliseconds at 20,000 Products, and ETag revalidation (SS-162) already saves the transfer.

## Repeating it

Generate Products with `INSERT ... SELECT ... FROM generate_series(1, 20000)` into `products` (and `stock_levels`), run `ANALYZE`, then `EXPLAIN (ANALYZE, BUFFERS)` on the queries in `JdbcProductStore.findPage`.
