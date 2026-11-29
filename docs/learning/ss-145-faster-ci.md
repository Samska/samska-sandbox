# SS-145: A Faster Pipeline By Sharding The Slowest Job

- Status: Active
- Work date: 2026-11-29
- Last reviewed: 2026-11-29
- Work item: SS-145
- Pull request: See the Issue
- ADRs: None
- Canonical documentation: [Testing](../TESTING.md)

`Last reviewed` records document maintenance or revalidation, not personal study activity.

## What you should learn

- What the critical path of a pipeline is and why only the slowest job matters for waiting time.
- What a shard is and what makes a test suite safe to split.
- How to measure before and after instead of guessing.

### Core — Know this for interviews

Independent jobs already run side by side, so the pipeline takes as long as its slowest job. Caching and more jobs do nothing for the others; the way to a shorter wait is to shorten the slowest one. Sharding splits one suite into slices that run in parallel jobs, each with its own copy of the database and the application.

## Concepts explained

### Measure first

The step times of a run show where the minutes go: here, about 220 of 280 seconds were the browser tests on a single worker. A median over a dozen runs is a fairer baseline than one run, because CI timing varies by tens of seconds.

### What makes a suite shardable

Each spec file must create the data it needs and not depend on another file having run before it. The suite was written that way, and each shard gets a fresh database, which also removes accidental sharing.

### What was left alone

Dependency caches (keyed by the lockfile, so a change always misses) and Testcontainers reuse (which trades isolation for speed and does not help a fresh runner).

## Repository evidence

`.github/workflows/ci.yml`, [Testing](../TESTING.md).
