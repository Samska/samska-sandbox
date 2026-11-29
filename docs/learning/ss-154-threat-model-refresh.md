# SS-154: Threat-Model Refresh And Dependency-Risk Review

- Status: Active
- Work date: 2026-11-29
- Last reviewed: 2026-11-29
- Work item: [SS-154](https://github.com/Samska/samska-sandbox/issues/327)
- Pull request: See the Issue
- ADRs: [ADR 0029](../adr/0029-the-store-has-one-user-and-no-sign-up.md)
- Canonical documentation: [Threat Model](../THREAT-MODEL.md), [Security](../SECURITY.md)

`Last reviewed` records document maintenance or revalidation, not personal study activity.

## What you should learn

- A threat model is a living document: it stays true only if it is reviewed when the system changes.
- How to list assets, entry points, threats, controls and residual risk.
- How dependency risk differs from a known vulnerability.

### Core — Know this for interviews

Start from what you protect and where untrusted input enters, then ask what could go wrong at each entry point and what already prevents it. Record what remains, honestly. A dependency review also asks who maintains the code and how easy it is to replace, not only whether an advisory exists today.

## How Samska uses it

The review compared the v1.0.0 model with v1.2.0: the hosting changed (Railway instead of Caddy), the user model changed (one user), and new entry points appeared (CSV import, uploads, discount codes, the service worker, backups). Each gained a row or a corrected row.

## Reference

- Issue: [SS-154 / #327](https://github.com/Samska/samska-sandbox/issues/327)
- Canonical documentation: [Threat Model](../THREAT-MODEL.md)
