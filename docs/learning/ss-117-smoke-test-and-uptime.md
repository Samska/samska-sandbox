# SS-117: A Smoke Test And An Uptime Check

- Status: Active
- Work date: 2026-11-28
- Last reviewed: 2026-11-28
- Work item: SS-117 ([#239](https://github.com/Samska/samska-sandbox/issues/239))
- Pull request: See the Issue
- ADRs: None
- Canonical documentation: [Deployment](../DEPLOYMENT.md), [Testing](../TESTING.md)

`Last reviewed` records document maintenance or revalidation, not personal study activity.

## What you should learn

- What a smoke test is for, and what it deliberately does not do.
- How a scheduled pipeline can serve as a cheap uptime monitor.

### Core — Know this for interviews

A smoke test asks the smallest questions that prove a deployment is alive: does it answer, can it read its data, does it still refuse what it must. It is read-only and fast, so it can run after every deploy and on a schedule. Checking refusals (anonymous requests get `401`) matters as much as checking success, because a broken deploy can fail open. It does not replace the test suite, which runs before merge; it catches what only a real environment shows, such as a missing variable or a proxy misconfiguration.

## Concepts explained

### Uptime from the pipeline

A scheduled workflow that fails when the script fails is a monitor: GitHub emails the owner. Its limits are honest: scheduled runs are best-effort in timing, only run from the default branch, and cannot alert faster than the schedule.

### Testing a script

The script is run against a healthy local backend, where it must pass, and against a closed port, where it must fail loudly with exit code 1. A check that has never been seen failing proves little.

## Repository evidence

`scripts/smoke-test.sh`, `.github/workflows/smoke-test.yml`.

## Fix after the v1.2.0 deploy

SS-129 made `GET /api/products` return a page (`{"items":[...],"page":...}`) instead of a bare array, but the smoke test still expected a body starting with `[`, so the first production run after the v1.2.0 deploy failed on "catalog is readable" while the store itself was healthy. The check now expects `{"items":[`. Lesson: a deployment check that asserts a response shape must be updated in the same change that alters the shape; the scheduled uptime run would otherwise have failed every two hours.
