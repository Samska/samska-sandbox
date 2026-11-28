# SS-115: Two-Step Sign-In With TOTP

- Status: Active
- Work date: 2026-11-28
- Last reviewed: 2026-11-28
- Work item: SS-115 ([#236](https://github.com/Samska/samska-sandbox/issues/236))
- Pull request: See the Issue
- ADRs: [ADR 0023](../adr/0023-adopt-optional-totp-for-the-administrator.md)
- Canonical documentation: [Security](../SECURITY.md), [Threat Model](../THREAT-MODEL.md), [Testing](../TESTING.md)

`Last reviewed` records document maintenance or revalidation, not personal study activity.

## What you should learn

- How an authenticator-app code is computed, and why the server and the phone agree without talking.
- Which defences a second factor needs around it: replay protection, a limit on guesses, recovery, and protecting the stored secret.

### Core — Know this for interviews

TOTP (RFC 6238) is HMAC over a counter that is the current time divided by 30 seconds, cut down to 6 digits. The phone and the server share one secret, so each computes the same code for the same 30-second step. A second factor is only as strong as what surrounds it: a code must work once (store the last accepted step), wrong guesses must be limited (1 in a million per try, so five tries then a wait), the secret must be encrypted with a key that is not in the database, and the person needs a recovery path that does not weaken the rest (single-use codes stored as hashes).

## Concepts explained

### Why the setup token is sealed instead of stored

Between scanning and confirming, the secret is not yet trusted. Sealing it in an expiring AES-GCM token, bound to the account, lets the browser carry it with no unconfirmed secret stored anywhere. Authenticated encryption also means a changed token is rejected.

### Why a wrong code locks even the right one

If the right code still worked while locked, an attacker could keep guessing and win eventually. The wait applies to every code, and it only exists after the password was right, so a stranger cannot use it to lock the owner out.

### Clock drift

Phones drift, so one step either side of now is accepted. The test vectors from the RFC prove the generator, and the browser test computes its own codes to prove the whole path.

## Repository evidence

`Totp`, `TwoStepSecretCipher`, `TwoStepService`, `V14__create_two_step_sign_in.sql`, `TotpTest`, `TwoStepApiTest`, `web/e2e/twostep.spec.ts`.
