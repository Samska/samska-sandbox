# ADR 0023: Adopt Optional TOTP Two-Step Sign-In For The Administrator

- Status: Accepted
- Date: 2026-11-28
- Decision makers: Samuel (owner)
- Related: SS-113 (design), SS-115 ([#236](https://github.com/Samska/samska-sandbox/issues/236)), [Security](../SECURITY.md), [Threat Model](../THREAT-MODEL.md)
- Learning notes: [SS-115](../learning/ss-115-two-step-sign-in.md)

## Context

The store is public and only the administrator's password protects the catalog and every order. The data is synthetic, so the real risk is low, but a leaked password would let anyone change orders and stock, and two-step sign-in is a common practice worth showing.

## Decision

Add optional time-based one-time passwords (RFC 6238) for the administrator account only.

- TOTP is implemented with the JDK (HMAC-SHA1, 6 digits, 30-second steps, one step of drift). No server dependency is added.
- The secret is stored AES-256-GCM encrypted with a key from configuration (`SAMSKA_SECURITY_TWO_STEP_KEY`), kept out of the database. Without the key the feature is unavailable, and an enrolled account fails closed.
- Setup is stateless: a sealed, expiring token carries the pending secret between "scan" and "confirm", so no unconfirmed secret is stored anywhere, including the session table.
- Sign-in stays one request: the browser resends email, password and code, so there is no half-signed-in session.
- Each accepted step is recorded to stop replay. Five wrong codes in a row lock all codes for five minutes, per account and in memory.
- Eight single-use recovery codes are shown once and stored as BCrypt hashes.
- The QR code is drawn in the browser with the small `qrcode-generator` library, because writing a QR encoder by hand is error-prone and the library needs only the link the server just produced.

## Alternatives Considered

- A TOTP library on the server (for example a Java library plus a QR library): more dependencies for an algorithm of about fifty lines that RFC vectors can verify.
- Storing the secret in the session between steps: puts an unconfirmed secret in a table the sessions feature does not protect.
- A half-signed-in session after the password: needs a new state in the session and a second endpoint to defend; resending the credentials is simpler and has no new state.
- Passkeys or an email code: larger changes (a relying-party setup, or sending email) for a single-user store.
- Required for the administrator: it would lock the owner out if the deployment key were missing; optional was the approved design.

## Consequences

- The administrator must keep recovery codes; losing the phone and all codes needs a database edit (delete the row in `account_two_step`).
- The deployment gains one secret. Changing it while two-step is on makes the stored secret unreadable.
- The wrong-code count resets on restart and is per process, like the other limits.
- The sign-in request now carries optional `code` and `recoveryCode` fields, and `422`, `429` and `409` answers exist for the Security screen.

## Validation

RFC 6238 test vectors, API tests on PostgreSQL, component tests, and a real-browser journey with axe in light and dark (see [Testing](../TESTING.md)). Revisit if the store gains customers, which would need required or per-account two-step and a recovery process.
