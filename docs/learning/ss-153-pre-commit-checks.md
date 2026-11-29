# SS-153: Pre-Commit Checks For Formatting And Secrets

- Status: Active
- Work date: 2026-11-29
- Last reviewed: 2026-11-29
- Work item: [SS-153](https://github.com/Samska/samska-sandbox/issues/326)
- Pull request: See the Issue
- ADRs: None
- Canonical documentation: [Security](../SECURITY.md), [Contributing](../../CONTRIBUTING.md)

`Last reviewed` records document maintenance or revalidation, not personal study activity.

## What you should learn

- Shift-left: the cheapest place to catch a problem is before the commit exists.
- Why a local hook cannot be the authority and CI must repeat the check.
- Why a secret that reached history is already compromised.

### Core — Know this for interviews

A pre-commit hook is fast feedback, not enforcement: it can be skipped, so CI repeats the checks. For secrets, prevention matters most, because removing a pushed secret from history does not undo its exposure; the secret must be rotated.

## How Samska uses it

`.githooks/pre-commit` (enabled with `core.hooksPath`) and `scripts/scan-secrets.sh`. A plain script was chosen over a hook framework or third-party scanner because the need is small and the repository avoids dependencies without a demonstrated need. The test builds fake secrets at run time so no secret-looking text is committed.

## Reference

- Issue: [SS-153 / #326](https://github.com/Samska/samska-sandbox/issues/326)
- Canonical documentation: [Security](../SECURITY.md)
