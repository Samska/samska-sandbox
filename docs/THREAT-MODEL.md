# Threat Model

Status: refreshed 2026-11-29 for v1.2.0 (SS-154; first model SS-073 for v1.0.0). Review it yearly and after each release that changes who can do what or where data lives (see [Releasing](RELEASING.md)). This is a small, honest model of a synthetic-data store, not a certification.

## What is protected

- The administrator account, which is the only user (ADR 0029), and its session.
- The integrity of Products, stock, Orders, discount codes and the audit log, all synthetic.
- Availability of the store for a few visitors, and the deployment and backup secrets.

There is no real customer data, no card data and no real payment or courier integration. The assets worth defending are the administrator account, the deployment and backup secrets, and the store's availability.

## Boundaries and entry points

- The browser to Railway over TLS (terminated by the platform; the VPS and Caddy path was retired in SS-141), then the `web` service (nginx and the single-page application), which proxies `/api` to the `backend` service, then the backend to PostgreSQL. PostgreSQL is not published outside the Railway project.
- Public: Product reads, `GET /api/auth/me`, sign-in, health, the offline page and the web manifest. There is no sign-up (SS-095).
- Signed in: Cart, discount code, shipping address, Orders, tracking.
- Administrator: Product writes, media, variants, stock, discount codes, catalog CSV import and export, order status, audit log, Security (two-step sign-in), Operations.
- Outside the runtime: the GitHub repository and Actions (CI, the release workflow, the daily encrypted database backup), and the Railway account.

## Threats and controls

| Threat | Control | Residual risk |
| --- | --- | --- |
| Credential stuffing and password guessing | BCrypt hashes; identical sign-in failures; strict per-client limit on sign-in with `429` and `Retry-After`; repeated failed sign-ins from one client address earn a growing wait of 1, 2, 4 up to 15 minutes (SS-116) | A distributed attacker has many addresses; waits and limits are per process and in memory, and restart clears them |
| Stolen or guessed administrator password | Optional two-step sign-in (SS-115): a TOTP code is needed after the password, each code works once, five wrong codes stop all codes for five minutes, secrets are stored AES-256-GCM encrypted and recovery codes only as hashes | Optional, so it protects only if the administrator turns it on; losing the phone and all recovery codes needs a database edit; the encryption key is a deployment secret |
| Account lockout abuse | No per-account lockout, so nobody can lock a victim out; the growing wait is per client address and a successful sign-in clears it | Guessing against one account is bounded only by the per-client limit |
| Session theft | HttpOnly, SameSite Lax session cookie; `Secure` in production; sessions are stored in PostgreSQL, expire after 30 idle minutes and end on sign-out | A stolen cookie works until sign-out or the idle timeout, including across restarts |
| Cross-site request forgery | Cookie-to-header token on every state-changing request | None known |
| Cross-account access | The store has one user; Cart, Order and shipment reads are still scoped to the signed-in account and others answer 404, so a `CUSTOMER` role created by mistake could not read another account | Tests cover it; no code path creates a second account in production |
| Privilege escalation | Role checked on the server for Product writes, Operations; there is no default administrator and production refuses a weak configured password | The administrator password is a deployment secret |
| Cross-site scripting | The API sends JSON only with a `default-src 'none'` policy; the single-page application is served with a restrictive policy by nginx (scripts from the same origin only, which is also why the service worker is a plain file); React escapes output; CSP violations are reported (SS-141) | Third-party script supply chain, mitigated by lockfile, `npm audit` and Dependabot |
| Clickjacking, sniffing, referrer leaks | `frame-ancestors 'none'`, `X-Frame-Options`, `nosniff`, `Referrer-Policy: no-referrer`, `Permissions-Policy`, HSTS over HTTPS | None known |
| Request flooding | Generous per-client limit on the rest of the API; bounded upload sizes | A volumetric attack needs an upstream defence the demo does not have |
| Stock or Order races | Row locks in the Order transaction; unique constraints | None known |
| Accidental real data | Synthetic data only, no payment | Visitors may type real data; nothing is erased automatically, so real data would stay |
| Hostile catalog CSV (SS-136) | Administrator only; at most 1 MB and 500 rows; the whole file is checked and applied in one transaction or not at all; written cells that a spreadsheet would run as a formula are prefixed so they stay text (ADR 0027) | An administrator who imports a file from an untrusted source still decides what the catalog contains |
| Hostile image upload | Administrator only; size and count are bounded (at most six images per Product); files are served with `nosniff` | Content is checked for type and size, not scanned for malware |
| Discount code abuse (SS-134) | Codes are priced and redeemed on the server (ADR 0025); usage limit and last day are enforced there | A code shared by the administrator can be used by the one buyer until its limit |
| Untraceable changes | Append-only audit log written in the change's own transaction (SS-146, ADR 0026) | Whoever holds database access can still edit rows directly |
| Stale data served by the installed app (SS-139) | The service worker stores only the offline page and handles page navigations network-first; no API response is ever cached | None known |
| Lost or stolen backup | The daily database dump is encrypted before it leaves the runner (SS-121); the key is kept by the owner | Losing the key makes backups unreadable; leaking it exposes the data, which is synthetic |
| Compromised repository, workflow or dependency | Actions pinned by SHA, Dependabot, CodeQL on pull requests into `main`, secret scanning by GitGuardian, a pre-commit secret scan (SS-153), squash merges reviewed by the owner | A malicious but plausible dependency update still needs a human to notice it |
| Secrets in the repository or logs | No secrets committed; logs carry method, path, status and duration only | Operators must keep deployment secrets out of version control |
| Unsafe configuration | The `prod` profile refuses to start when enforcement is off, cookies are not secure, the database password is missing or the administrator password is short | An operator can still run without the `prod` profile; the two-step key is a deployment secret that must be set separately in each environment |

## Known limitations at v1.2.0

Sessions live in PostgreSQL and survive a restart; rate limits live in one process and are lost on restart. There is no email verification, no password reset and no external identity provider. Two-step sign-in exists for the administrator only and is optional (SS-115). The store trusts the forwarded client address only behind the platform proxy. Staging uses the same administrator password as production until the owner changes it.

## Review log

| Date | Release | Notes |
| --- | --- | --- |
| 2026-11-27 | v1.0.0 | First model (SS-073). |
| 2026-11-29 | v1.2.0 | Refreshed for Railway, the single-user decision, CSV import, images, discount codes, audit log, the service worker, backups and the repository supply chain (SS-154). Removed the Caddy and multi-account assumptions. |
