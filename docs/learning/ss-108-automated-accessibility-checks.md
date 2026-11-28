# SS-108: Automated Accessibility Checks With axe

- Status: Active
- Work date: 2026-11-28
- Last reviewed: 2026-11-28
- Work item: SS-108 ([#218](https://github.com/Samska/samska-sandbox/issues/218))
- Pull request: See the Issue
- ADRs: None
- Canonical documentation: [Testing](../TESTING.md)

`Last reviewed` records document maintenance or revalidation, not personal study activity.

## What you should learn

- What axe-core can and cannot detect.
- Why accessibility checks run in a real browser.

### Core — Know this for interviews

axe inspects the rendered page for rule violations such as missing names, low contrast and invalid ARIA. It catches a minority of real accessibility problems, so it is a regression guard, not a certification. Running it on every screen in both themes means a colour or markup change that breaks contrast fails the pull request.

## Concepts explained

### Why a real browser

Contrast and focus order depend on computed styles and layout, which a DOM-only unit test does not have.
