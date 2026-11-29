# SS-144: The Main Journey On Firefox And WebKit

- Status: Active
- Work date: 2026-11-29
- Last reviewed: 2026-11-29
- Work item: SS-144
- Pull request: See the Issue
- ADRs: None
- Canonical documentation: [Testing](../TESTING.md)

`Last reviewed` records document maintenance or revalidation, not personal study activity.

## What you should learn

- Why a web page can work in one browser engine and fail in another.
- How Playwright projects assign test files to engines.
- Why the wide suite stays on one engine and only the key journey is repeated.

### Core — Know this for interviews

Chrome, Edge, Firefox and Safari use three engines (Blink, Gecko, WebKit). They differ in CSS support, form behaviour, focus rules and date and number formatting. Running every test on every engine multiplies time and flakiness; running the one journey that earns the money (browse, cart, checkout, order) on each engine catches the breakages that matter at a fraction of the cost.

## Concepts explained

### Playwright projects

A project binds a browser to a set of test files. The config keeps `chromium` for everything and adds `firefox` and `webkit` with `testMatch` limited to `cross-browser.spec.ts`. A script runs only the extra projects, so CI can give them their own job and Chromium feedback stays quick.

### Keep the spec engine-neutral

The spec uses plain clicks and role-based locators, and asserts what the user sees. Engine-specific details (such as Tab order inside dialogs) are tested on Chromium, where a failure is easy to diagnose.

## Repository evidence

`web/playwright.config.ts`, `web/e2e/cross-browser.spec.ts`, `.github/workflows/ci.yml`, [Testing](../TESTING.md).
