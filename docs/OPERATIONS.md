# Operations Runbook

How to run, check, change and recover the hosted store. It is written for the owner and for whoever helps the owner, and it assumes the [Railway](DEPLOYMENT.md#railway) setup. Nothing here is automatic: each procedure names who needs which access. Commands that change Railway run in the owner's own signed-in Railway CLI or dashboard.

## Where Things Run

| Environment | Address | Deploys from | When it changes |
| --- | --- | --- | --- |
| Production | <https://store.samska.dev> | branch `main` | Every merge into `main` goes live. |
| Staging | <https://staging.samska.dev> | branch `staging` | Every push or merge into `staging`. |

Each environment has `web` (nginx and the application), `backend` (Spring Boot) and `Postgres`. The database holds everything: Products, Carts, Orders, accounts, sessions and Order status history. The backend applies database migrations (Flyway) when it starts.

## Deploy

1. Work lands in the permanent `staging` branch through pull requests with green CI; staging redeploys from it.
2. Check staging: run the [smoke test](DEPLOYMENT.md#smoke-test-and-uptime-check-ss-117) against it, then use the changed screens by hand.
3. A release is one pull request from `staging` into `main`, merged only with the owner's explicit authorization. The merge deploys production. Afterwards open a pull request from `main` into `staging` so the branch carries the squash commit and the next release merges cleanly; `staging` is never deleted.
4. Check production the same way, and read the backend logs for start-up errors.

A deploy that fails its health check (`/actuator/health` on `backend`, `/healthz` on `web`) is not switched in: Railway keeps the previous deployment serving.

## Check A Deploy

```bash
scripts/smoke-test.sh https://store.samska.dev
```

It passes or lists what failed. A scheduled run of the same script checks production and staging every two hours once it is on `main`, and a failed run emails the repository owner.

## Roll Back

1. **Code only.** In Railway open the service, Deployments, and redeploy the previous successful deployment of `web` and `backend`. Then open a pull request that reverts the change, so `main` matches what runs.
2. **A release with migrations.** Migrations only move forward: a redeployed old version meets a newer schema. It is safe only when the new migrations were additive (new tables or nullable columns) and the old code ignores them, which is the rule for this repository. If a migration changed or removed something the old code needs, restore the database from the dump taken before the deploy ([below](#back-up-and-restore-the-database)) and redeploy the old version together.
3. Run the smoke test after either path.

## Back Up And Restore The Database

Take a dump before every release and before any manual change to the database. Railway's own backups policy is separate and not a substitute.

```bash
# Production or staging: copy the public connection string from Railway, Postgres, Variables.
pg_dump "$DATABASE_URL" --format=custom --file "samska-$(date +%Y%m%d-%H%M).dump"
```

Restore into the same database (this replaces its content) or, better, first into an empty one to prove the dump is good:

```bash
pg_restore --clean --if-exists --no-owner --dbname "$DATABASE_URL" samska-20261128-1200.dump
```

Keep dumps off the repository and out of chat: they hold hashed passwords and encrypted secrets. Practise a restore into a throwaway database before you need one.

### Automatic Daily Backup

The workflow `.github/workflows/database-backup.yml` backs up production every day at 05:23 UTC and on demand (Actions, Database backup, Run workflow). It costs nothing: it runs on GitHub Actions and keeps the result as a workflow artifact for 90 days, which is outside Railway. Each run does four things with [`scripts/backup-database.sh`](../scripts/backup-database.sh):

1. `pg_dump` of the production database (custom format, no owners).
2. A restore of that dump into an empty throwaway PostgreSQL 18 that exists only inside the run. The run fails if the restore errors, if the migration history is empty or has failed entries, or if there are no tables.
3. Encryption with the owner's age public key. The plaintext dump never leaves the run's temporary directory and is deleted when the script ends.
4. Upload of `samska-<time>.dump.age` as the artifact `samska-database-backup-<run id>`; the run's summary lists the row count of every table.

A failed run is the alarm: GitHub emails the repository owner. Scheduled workflows run only from `main`, so the schedule starts once this is merged.

**Why encrypted.** This repository is public, and anyone signed in to GitHub can download the artifacts of a public repository. The dump holds password hashes and encrypted secrets, so only the age private key can open it. The public key is not secret.

**One-time setup, by the owner.** The workflow needs the repository secret `BACKUP_DATABASE_URL` (the public address of the production database; this needs the TCP Proxy of the Postgres service turned on in Railway, Settings, Networking, port 5432, which exposes the database to the internet protected only by its password) and the repository variable `BACKUP_AGE_PUBLIC_KEY`. [`scripts/setup-database-backup.ps1`](../scripts/setup-database-backup.ps1) does both in PowerShell with the signed-in `gh` and `railway`: it makes the key pair in `Documents\samska-backup-key.txt`, stores the public key as the variable, and builds the address from the Railway variables (`DATABASE_PUBLIC_URL`, or the TCP Proxy host and port plus the database user, password and name) and passes it straight into the secret without printing it. If the database password or the proxy changes, run it again to refresh the secret. Copy the private key file into a password manager afterwards. Running it again is safe: it keeps an existing key file and only repeats the other steps. If the private key is lost, existing backups cannot be opened; make a new pair, replace the variable, and the next run uses it.

**Restore drill (do it once, then after any change to the setup).**

```bash
# 1. Download the newest artifact from Actions, Database backup, and unzip it.
# 2. Decrypt with the private key.
age --decrypt --identity samska-backup-key.txt --output samska.dump samska-20261128-052300.dump.age
# 3. Restore into an EMPTY database first (a local one, for example), never straight into production.
pg_restore --exit-on-error --no-owner --no-acl --dbname "$EMPTY_DATABASE_URL" samska.dump
```

To restore production itself, follow [Roll Back](#roll-back) and the `pg_restore --clean` command above with the decrypted file.

**Limits.** The newest backup is at most a day old, so up to a day of Orders can be lost. A run may start late (GitHub does not guarantee the minute) and is skipped if the repository has no activity for 60 days, because GitHub disables scheduled workflows in an inactive public repository; the failure email and a manual run bring it back. The database address secret grants write access to production: keep it in GitHub secrets only and rotate it with the database password ([Rotate Secrets](#rotate-secrets)).

## Rotate Secrets

There is no change-password screen. The administrator password and the other secrets change as follows.

**Administrator password.**

1. Make a BCrypt hash: `docker run --rm caddy:2-alpine caddy hash-password --plaintext '<new password>'` (keep the password in single quotes; use at least 12 characters).
2. In the database, replace the hash for the administrator, then end every session so the old password stops working everywhere:

   ```sql
   UPDATE accounts SET password_hash = '<hash>' WHERE role = 'ADMIN';
   DELETE FROM spring_session;
   ```

3. Set `SAMSKA_ADMIN_PASSWORD` to the new value on `backend` for consistency. It is only read when the account does not exist yet, so changing the variable alone changes nothing.

**Database password.** Rotate it in Railway on the `Postgres` service; the `backend` variables refer to it, so redeploy `backend` and run the smoke test.

**Two-step key (`SAMSKA_SECURITY_TWO_STEP_KEY`).** The key encrypts the stored authenticator secret, so it cannot change while two-step is on. Turn two-step off in Admin, Security, change the key, redeploy `backend`, and turn two-step on again with new recovery codes.

**Sign everyone out.** `DELETE FROM spring_session;`

## Locked Out Of The Administrator Account

- **Lost authenticator and all recovery codes.** Turn two-step off in the database, then sign in with the password and set it up again:

  ```sql
  DELETE FROM account_recovery_codes WHERE account_id = (SELECT account_id FROM accounts WHERE role = 'ADMIN');
  DELETE FROM account_two_step WHERE account_id = (SELECT account_id FROM accounts WHERE role = 'ADMIN');
  ```

- **"Too many attempts. Wait ..."** After repeated failed sign-ins the wait grows up to 15 minutes per client address, and five wrong two-step codes stop all codes for five minutes. Both are kept in memory: waiting works, and restarting `backend` clears them at once.
- **Forgotten password.** Use the password rotation above.

## Logs And Health

- Each request logs method, path, status, duration and a request id; every response carries the same id in its `X-Request-Id` header, so a reported problem can be found in the logs. Read logs in Railway, service, Logs. They never contain passwords, codes or secrets.
- Since SS-157 the backend writes each log entry as one JSON object per line when the `prod` profile is active (Railway), in the Logstash layout: `@timestamp`, `level`, `logger_name`, `message`, `requestId` and, for an error, `stack_trace`. The same fields are what a hosted viewer indexes (SS-159). Local runs keep the readable text format. Find one request with `requestId`, for example by filtering for `"requestId":"<id>"` in the Railway log search.
- The Operations screen in Admin shows request counts, status classes and latency since the last start.
- `GET /actuator/health` (backend) and `GET /healthz` (web) are public and show only up or down.

## Traces And Metrics (SS-158)

The backend can send traces, metrics and logs to any OpenTelemetry receiver ([ADR 0030](adr/0030-trace-and-measure-with-opentelemetry-over-otlp.md)). It is off by default. To turn it on for an environment set these variables on the Railway `backend` service (staging first):

| Variable | Value |
| --- | --- |
| `SAMSKA_OTLP_ENABLED` | `true` |
| `OTEL_EXPORTER_OTLP_ENDPOINT` | the OTLP address of the receiver |
| `OTEL_EXPORTER_OTLP_HEADERS` | `Authorization=Basic <token>` (the receiver's credential; never commit it) |
| `SAMSKA_TRACING_SAMPLE_RATE` | optional, default `0.1` (10 percent of requests) |

Every `/api/` request becomes a trace with one span for the HTTP request and one for each SQL statement. A request that arrives with a `traceparent` header continues that trace; nginx forwards the header. The request log line carries `traceId` and `spanId`, so a slow trace and its log lines are found from one another. Spans never contain query strings, cookies, authorization headers or SQL parameter values. With `SAMSKA_OTLP_ENABLED` unset nothing is sent. The hosted viewer is Grafana Cloud (SS-159, next section).

## Health Dashboard In Grafana (SS-159)

The owner's viewer is Grafana Cloud (the `samska` stack, region `prod-sa-east-1`). The backend sends metrics and traces over OTLP; the dashboard lives in this repository as [observability/health-dashboard.json](observability/health-dashboard.json) so it can be rebuilt.

- **Import:** Grafana, Dashboards, New, Import, upload the JSON file, pick the Prometheus data source (`grafanacloud-samska-prom`). The metric and label names are the ones Grafana Cloud stores (`status`, `uri`, `area`, `process_uptime_milliseconds`, `jdbc_query_milliseconds`; times are in milliseconds). The `Environment` selector filters `staging` and `production`.
- **Panels:** requests per second, 5xx rate, p95 latency, uptime, requests by status, p50/p95/p99, slowest routes, database query time, Hikari pool, JVM heap, CPU and GC pause.
- **Explore, metrics:** data source `grafanacloud-samska-prom`, query `{job="samska-store-backend"}`.
- **Explore, traces:** data source `grafanacloud-samska-traces`, query `{resource.service.name="samska-store-backend"}`. Only SQL statement spans are kept (`jdbc.includes=query`), not connection spans.
- **Export rate:** metrics go out every 30 seconds by default. If Grafana answers `429` (`err-mimir-tenant-max-request-rate`) on the Free plan, set `SAMSKA_OTLP_METRICS_STEP=60s` on the `backend` service; a 429 only drops a sample and never affects requests.
- **Known gap:** logs are not sent to Grafana (no OTLP log appender yet). Logs stay in Railway as JSON lines and carry `traceId`; shipping them is on the [roadmap](ROADMAP.md).
- **Secrets:** the Grafana token lives only in Railway variables.

## Alerts And What To Do (SS-164)

Three Grafana alert rules are kept as code in [observability/alert-rules.yaml](observability/alert-rules.yaml). The Grafana import screen does not accept this provisioning format, so create the three rules by hand in Alerting, Alert rules, New alert rule, copying the query, threshold and pending period from the file (it also loads through Grafana's provisioning API with the data source uid filled in). Create a contact point of type Email for the owner's address (the address is entered in Grafana only, never committed), then route the `Samska` folder to it. No paging or paid on-call tool is used.

| Alert | Fires when | Meaning | What to do |
| --- | --- | --- | --- |
| Backend 5xx error rate above 5% | 5xx share is over 5 percent for 5 minutes | The backend answers with errors | Open the dashboard, find the route in "Requests by status", then the failing trace in Explore (traces); read the Railway log for its `traceId`. If a deploy just finished, roll back in Railway. |
| Backend p95 latency above 500 ms | p95 is over 500 ms for 10 minutes | Slow requests; normal browse p95 is about 6 ms and login about 100 ms ([baseline](performance/baseline.md)) | Check "Database query time" and the Hikari pool panel; a slow trace shows which SQL statement or step is slow. |
| Backend sends no metrics | No metrics for 5 minutes | Backend down, restarting, or the export is blocked | Check `/actuator/health` and the Railway deployment; if the app is healthy, check the OTLP variables and Grafana `429` limits. |

The limits are far above the baseline to avoid noise on a single-user store; tighten them from dashboard history. Firing test, 2026-12-06: the three rules were created in Grafana (folder `Samska`, group `samska-backend`, evaluated every minute, contact point `grafana-default-email`). With the thresholds lowered for the test (p95 above 1 ms, the 5xx rule counting 2xx responses, the no-metrics limit raised to 100) and about 240 reads sent to staging, all three reached Firing within a few evaluations; the original thresholds and pending periods were restored and the three returned to Normal. The test did not stop the backend or produce real 5xx responses, and the delivery of the e-mail to the owner's inbox was not confirmed by the tester.

## HTTP Caching Of Product Reads (SS-162)

`GET /api/products` and `GET /api/products/{id}` carry a weak `ETag` and `Cache-Control: no-cache`: the browser asks every time and the backend answers `304 Not Modified` with no body when nothing changed, so a price, stock or edit change shows at once. Nothing is cached by time, and carts, Orders, accounts and Admin endpoints stay `no-store`. The tag is computed from the response body (`ProductEtagFilter`), so the saving is transfer, not backend work; whether more is needed is decided from the load test (SS-161) before any Redis.

## Who Can Do What

Pull requests, CI and the staging branch are normal repository work. Anything in Railway (variables, backups, alerts, branch switches) and any merge into `main` needs the owner's own action or explicit written approval naming it.
