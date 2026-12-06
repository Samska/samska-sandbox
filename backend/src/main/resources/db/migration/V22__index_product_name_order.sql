-- SS-161: the Market lists Products by name by default (ORDER BY lower(name), position) and every search and
-- category filter uses the same order. Without this index PostgreSQL reads and sorts every Product for each page;
-- with 20,000 Products the page query took about 10 ms and a deep page about 44 ms, with it 0.2 ms and 5 ms
-- (docs/performance/query-review.md). Additive only: dropping the index is safe for any older version.
CREATE INDEX products_name_sort ON products (lower(name), position);
