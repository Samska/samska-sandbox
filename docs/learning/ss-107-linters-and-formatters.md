# SS-107: Linters And Formatters In CI

- Status: Active
- Work date: 2026-11-28
- Last reviewed: 2026-11-28
- Work item: SS-107 ([#217](https://github.com/Samska/samska-sandbox/issues/217))
- Pull request: See the Issue
- ADRs: None
- Canonical documentation: [Testing](../TESTING.md)

`Last reviewed` records document maintenance or revalidation, not personal study activity.

## What you should learn

- The difference between a formatter (layout) and a linter (likely mistakes).
- Why a first formatting pass is a separate, behavior-free change.

### Core — Know this for interviews

A formatter makes style a machine decision so reviews focus on logic. A linter finds suspicious code such as unused variables or broken hook rules. Both run in CI so style cannot drift. Adopting them on an existing codebase means choosing rules the code can meet today and recording the stricter ones as later work.

## Concepts explained

### Scoped adoption

ESLint runs the recommended JavaScript and TypeScript rules plus the two classic hook rules. Spotless on the backend only removes unused imports and trailing whitespace, so the diff stays small and reviewable.
