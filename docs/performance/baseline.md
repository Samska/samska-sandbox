# Performance Baseline (SS-160)

The first recorded numbers of how fast the store answers, so later changes (indexes in SS-161, ETag in SS-162) can be compared with something. Synthetic data only.

## How To Repeat

1. Run the `Load test` workflow (Actions, Load test, Run workflow) against `https://staging.samska.dev` with 10 virtual users. Tick "checkout" to include the checkout journey (it creates Orders on staging).
2. Read the table in the run summary, or download `k6-results`.
3. Record the date, address, user count and the p50, p95 and p99 of each request name below.

Journeys: `browse` (list with search and sort, then product detail) and `checkout` (sign in, add to cart, place an Order). Think time is one second per iteration, so the user count approximates concurrent shoppers.

## Recorded Runs

| Date | Address | Journey | Users | p50 ms | p95 ms | p99 ms | Failed |
| --- | --- | --- | --- | --- | --- | --- | --- |
| pending | staging | browse | 10 | | | | |
| pending | staging | checkout | 3 | | | | |

The first run is pending: this environment could not start a local stack. The numbers go in this table from the first manual workflow run, in the pull request that records it.

## Reading The Numbers

Staging and production run on a small shared Railway plan and the catalog has 18 Products, so these figures describe the current size only. SS-161 repeats the run with a larger generated catalog to expose query cost.
