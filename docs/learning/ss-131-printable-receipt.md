# SS-131: A Printable Receipt Without A PDF Library

- Status: Active
- Work date: 2026-11-29
- Last reviewed: 2026-11-29
- Work item: SS-131
- Pull request: See the Issue
- ADRs: None
- Canonical documentation: [Architecture](../ARCHITECTURE.md)

`Last reviewed` records document maintenance or revalidation, not personal study activity.

## What you should learn

- How CSS print media turns a screen into a document.
- Why a print theme is set explicitly instead of inherited.
- How to test print output in a browser test.

### Core — Know this for interviews

The browser already knows how to print and save as PDF. A stylesheet for `@media print` decides what appears on paper, so no PDF library, server code or dependency is needed.

## Concepts explained

### Hiding chrome, keeping content

Header, footer and buttons carry `print:hidden`, so the page that prints is the receipt alone.

### Always ink on white

The dark theme is set with CSS variables. One `@media print` block overrides them, with a deliberately higher selector so it beats both dark rules, so a person in dark mode still gets a readable, ink-saving page.

### Testing print

Playwright's `emulateMedia({ media: "print" })` applies the print rules to the live page, so the test can assert what is hidden and what colour the page is.

## Repository evidence

`web/src/order/OrderResult.tsx`, `web/src/index.css`, `web/src/App.tsx`, `web/e2e/first-order.spec.ts`.
