# SS-116: A Growing Wait After Failed Sign-Ins

- Status: Active
- Work date: 2026-11-28
- Last reviewed: 2026-11-28
- Work item: SS-116 ([#238](https://github.com/Samska/samska-sandbox/issues/238))
- Pull request: See the Issue
- ADRs: None
- Canonical documentation: [Security](../SECURITY.md), [Threat Model](../THREAT-MODEL.md), [Testing](../TESTING.md)

`Last reviewed` records document maintenance or revalidation, not personal study activity.

## What you should learn

- Why a fixed per-minute limit only slows guessing, and how a growing wait changes the arithmetic.
- Why the wait belongs to the client address and not to the account.

### Core — Know this for interviews

A fixed limit lets an attacker resume at full speed every minute; a wait that doubles after each failure makes the cost grow faster than the attacker can afford, while a person who mistypes twice loses nothing. Locking the account instead would let anyone lock the real owner out by guessing wrongly on purpose, so the penalty follows the client address. Its limit is honest: many addresses defeat it, so it complements strong passwords and the optional second step and does not replace them.

## Concepts explained

### Counting the right outcomes

The filter sees only the response, so it counts `401` (wrong password) and `422` (wrong code) as failures and a `200` as success. The `401` that asks for the code is a correct password, so the handler marks the request and the filter skips it. Otherwise an enrolled administrator would be penalised for signing in normally.

### Testing time

The wait uses the injected clock, so the unit test moves time instead of sleeping.

## Repository evidence

`SignInPenalty`, `RateLimitFilter`, `SignInPenaltyTest`, `SignInWaitApiTest`.
