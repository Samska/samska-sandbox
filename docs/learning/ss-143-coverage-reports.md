# SS-143: Coverage Reports Without A Threshold

- Status: Active
- Work date: 2026-11-29
- Last reviewed: 2026-11-29
- Work item: SS-143
- Pull request: See the Issue
- ADRs: None
- Canonical documentation: [Testing](../TESTING.md)

`Last reviewed` records document maintenance or revalidation, not personal study activity.

## What you should learn

- What line and branch coverage measure, and what they cannot tell you.
- Why a coverage number should start as information before it becomes a rule.
- How a CI job can publish a summary and a report without gating the build.

### Core — Know this for interviews

Coverage says which code ran during the tests, not whether the tests checked anything. A threshold turns the number into a target, and people then write tests that execute code without asserting behaviour. Measuring first shows where tests are thin, and a threshold, if any, is chosen later with data.

## Concepts explained

### Line and branch coverage

Line coverage counts lines that ran. Branch coverage counts each side of an `if` or a `switch`, so a line with a condition can be fully "covered" by lines and half covered by branches.

### Two tools, one summary

The backend uses JaCoCo, a Java agent that records which bytecode ran. The web app uses the v8 coverage built into the JavaScript engine, read by Vitest. A small script reads both outputs and writes one Markdown table per job into the job summary, with the full HTML report as an artifact.

### Measurement is not a runtime dependency

JaCoCo and `@vitest/coverage-v8` are only used while tests run; neither is part of the application that ships.

## Repository evidence

`backend/pom.xml`, `web/vite.config.ts`, `scripts/coverage-summary.py`, `.github/workflows/ci.yml`, [Testing](../TESTING.md).
