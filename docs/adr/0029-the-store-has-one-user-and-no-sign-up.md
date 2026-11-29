# ADR 0029: The Store Has One User And No Sign-Up

- Status: Accepted
- Date: 2026-11-29
- Decision makers: Owner (SS-095), recorded by the agent in SS-141
- Related: [ADR 0013](0013-adopt-account-sessions-and-ownership.md), [ADR 0021](0021-remove-the-simulated-payment.md), [Security](../SECURITY.md), [Threat Model](../THREAT-MODEL.md)
- Learning notes: [SS-141](../learning/ss-141-hygiene.md)

## Context

[ADR 0013](0013-adopt-account-sessions-and-ownership.md) introduced accounts with a sign-up endpoint so more than one person could shop. The store is a one-owner demonstration with synthetic data. A public sign-up reveals whether an email exists, invites automated account creation, and stores personal-looking data for no purpose. SS-095 removed it, but the decision was only written down in release notes and in a consequence line of ADR 0013.

## Decision

- There is no self sign-up. The only account is the administrator, created at start-up from `SAMSKA_ADMIN_EMAIL` and `SAMSKA_ADMIN_PASSWORD`; without them no account exists.
- Visitors browse the Market without signing in. Using the Cart and placing an Order need a sign-in, and the same account administers the store, so the owner can shop and test the full journey.
- Cart and Orders stay keyed by account, so the model does not change if more accounts are ever wanted; there is just no door to create them.
- Sign-in answers the same way for an unknown email and a wrong password and is rate limited, so the account list cannot be probed.

## Alternatives Considered

- **Keep open sign-up with e-mail verification.** Needs mail delivery and abuse handling that a demonstration does not justify.
- **Invitation-only accounts.** More machinery than one user needs; it can be added later behind the same ownership model.
- **Remove the account concept and use one shared password.** Would lose per-account Carts, Orders and the audit log's actor.

## Consequences

- Nothing in the store can create a new user, so the attack surface and the data kept about people stay minimal.
- Adding another buyer later is a deliberate change (a new decision), not a configuration switch.
- The customer role still exists in the model and tests.

## Validation

`AccountSecurityApiTest` (no sign-up endpoint, indistinguishable failures, BCrypt storage), the sign-in rate limiting checks and the Orders ownership tests. Revisit if a second real user is wanted.
