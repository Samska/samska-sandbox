# SS-110: An Effect That Reset The User's First Choice

- Status: Active
- Work date: 2026-11-28
- Last reviewed: 2026-11-28
- Work item: SS-110 ([#224](https://github.com/Samska/samska-sandbox/issues/224))
- Pull request: See the Issue
- ADRs: None
- Canonical documentation: [Testing](../TESTING.md)

`Last reviewed` records document maintenance or revalidation, not personal study activity.

## What you should learn

- Why a flaky test can point at a real race.
- Why copying a prop into state in an effect can overwrite a user's input.

### Core — Know this for interviews

An Admin test failed about one run in six. The cause was a mount effect that copied the saved status into the draft state. It runs after the first paint, so a fast first choice could be overwritten. Syncing the draft while rendering, only when the saved value changes, removes the race. Forty repeated runs went from roughly one failure in six to none.

## Concepts explained

### Derived state during render

Compare the previous prop with the current one and update state in the same render. React re-renders immediately, with no frame where the draft is stale.
