# SS-141: Less Unused Surface, A Security Contact And CSP Reports

- Status: Active
- Work date: 2026-11-29
- Last reviewed: 2026-11-29
- Work item: SS-141
- Pull request: See the Issue
- ADRs: [0029](../adr/0029-the-store-has-one-user-and-no-sign-up.md)
- Canonical documentation: [Security](../SECURITY.md), [Deployment](../DEPLOYMENT.md)

`Last reviewed` records document maintenance or revalidation, not personal study activity.

## What you should learn

- Why unused, untested deployment paths are a cost, and how to retire one safely.
- What `security.txt` is for and why its contact should not be a personal address.
- How a Content-Security-Policy report endpoint is built defensively.

### Core — Know this for interviews

Documentation that describes something nobody runs is a liability: it drifts, and it makes readers trust steps that were never tested. Retiring it, with the history kept in Git, is cheaper than maintaining it. A report endpoint that anyone on the internet can call must treat every byte as hostile: limit size and rate, validate the shape, log little.

## Concepts explained

### security.txt (RFC 9116)

A small file at `/.well-known/security.txt` tells researchers where to send a vulnerability report. It has a contact and an expiry date, so a stale file is visible. Here the contact is GitHub's private vulnerability reporting, so no personal e-mail is public.

### CSP reporting

A Content-Security-Policy tells the browser which sources a page may load. `report-uri` makes the browser post a JSON report when something is blocked. Real reports show where the policy and the page disagree. Browsers send them without cookies or custom headers, so the endpoint cannot use sign-in or the CSRF token and relies on limits instead.

### Defensive logging

The log line keeps the directive, the page path and the blocked origin. A full URL can carry a token in its query string and a script sample can contain anything, so neither is stored.

### Decision records

An ADR index that does not show which decisions were replaced misleads. Statuses were corrected, and the decision that the store has one user and no sign-up was written down.

## Repository evidence

`backend/.../security/CspReportController.java`, `web/public/.well-known/security.txt`, `web/nginx.conf.template`, `docs/DEPLOYMENT.md`, `docs/adr/`.
