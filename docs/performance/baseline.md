# Performance Baseline (SS-160)

The first recorded numbers of how fast the store answers, so later changes (indexes in SS-161, ETag in SS-162) can be compared with something. Synthetic data only.

## How To Repeat

1. Run the `Load test` workflow (Actions, Load test, Run workflow) against `https://staging.samska.dev` with 10 virtual users once the workflow is on `main`. Tick "checkout" to include the checkout journey (it creates Orders on staging). To repeat the local numbers instead, start PostgreSQL and the backend with `SAMSKA_DEMO_SEED_PRODUCTS=true` and `SAMSKA_RATELIMIT_ENABLED=false`, then `k6 run -e BASE_URL=http://127.0.0.1:8080 perf/browse.js`.
2. Read the table in the run summary, or download `k6-results`.
3. Record the date, address, user count and the p50, p95 and p99 of each request name below.

Journeys: `browse` (list with search and sort, then product detail) and `checkout` (sign in, add to cart, place an Order). Think time is one second per iteration, so the user count approximates concurrent shoppers.

## Recorded Runs

Measured on 2026-12-05 on a GitHub-hosted runner (4 vCPU, 16 GB) with the backend, PostgreSQL 18 and k6 on the same machine, so there is no network latency: these are the cost of the application itself. The catalog was the 18 sample Products (`SAMSKA_DEMO_SEED_PRODUCTS=true`); the runner is shared, so expect noise of a few milliseconds.

| Journey | Users | Requests | p50 ms | p90 ms | p95 ms | Max ms | Failed |
| --- | --- | --- | --- | --- | --- | --- | --- |
| browse (list, then detail) | 10 | 975 in 70 s | 3.3 | 5.2 | 6.2 | 29.8 | 0 % |
| browse: list only | 10 | 556 | | | 7.2 | | 0 % |
| browse: detail only | 10 | 419 | | | 4.5 | | 0 % |
| checkout (all requests) | 3 | 810 in 60 s | 5.2 | 99.9 | 104.1 | 130.0 | 1.9 % |
| checkout: place Order only | 3 | 147 | | | 12.3 | | |

Reading the checkout row: the high p90 comes from sign-in, which hashes the password on purpose (about 100 ms), not from the shop. Placing an Order takes about 12 ms at the 95th percentile. The 1.9 % failures are Cart revision conflicts: the store has one account, so three virtual users shared one Cart. That is correct behavior for a single-user store, so the checkout script now defaults to one user.

Takeaways for the next steps: with 18 Products every read is a few milliseconds, so there is no pressure to cache more or add Redis, and the interesting load comes only with a larger catalog (SS-161 repeats the browse run with a generated catalog and reads query plans). Production numbers over the network will be higher by the round-trip time and TLS.

## Reading The Numbers

Staging and production run on a small shared Railway plan and the catalog has 18 Products, so these figures describe the current size only. SS-161 repeats the run with a larger generated catalog to expose query cost.
