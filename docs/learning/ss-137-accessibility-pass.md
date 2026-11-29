# SS-137: A Manual Accessibility Pass, Turned Into Regression Checks

- Status: Active
- Work date: 2026-11-29
- Last reviewed: 2026-11-29
- Work item: SS-137
- Pull request: See the Issue
- ADRs: None
- Canonical documentation: [Accessibility](../ACCESSIBILITY.md)

`Last reviewed` records document maintenance or revalidation, not personal study activity.

## What you should learn

- What axe cannot see, and how to cover those gaps with scripted browser checks.
- Why reduced motion, reflow and live regions are separate requirements.
- How to record a manual checklist so the pass can be repeated.

### Core — Know this for interviews

Automated rules (axe) catch missing names, bad contrast and wrong roles, but not whether focus moves sensibly, whether a dialog traps Tab, or whether an announcement is delivered. A manual pass finds those; the useful follow-up is to turn each finding into a small browser test so it cannot come back, and to keep a checklist for what only a person can judge.

## Concepts explained

### Reflow (WCAG 1.4.10)

Content must work at 320 CSS pixels wide without horizontal scrolling; that is the same viewport as 400% zoom on a 1280 pixel window, so one check covers zoom. The test compares `scrollWidth` with `clientWidth` on every screen.

### Reduced motion (WCAG 2.3.3)

`@media (prefers-reduced-motion: reduce)` lets a person who gets dizzy from motion turn it off in their system. The page had `scroll-behavior: smooth` and ignored the setting. The fix sets it back to `auto` and shortens transitions and animations to almost zero; the test reads computed styles with the preference emulated.

### Live regions that already exist

A screen reader announces changes inside a live region it is already watching. A region that is created together with its text is announced unreliably. The Cart notice therefore sits inside a `role="status"` container that is always in the page, and the message itself no longer carries a role (so it is not announced twice).

### Focus on arrival

On a single-page app a route change does not reload the page, so nothing tells a keyboard or screen-reader user that the screen changed. Moving focus to the new heading does. The Account screen was the one screen that did not; a test now visits every screen and asserts which element has focus.

## Repository evidence

`web/e2e/accessibility-pass.spec.ts`, `web/e2e/accessibility.spec.ts`, `web/src/index.css`, `web/src/catalog/Catalog.tsx` (`CartNoticeRegion`), `web/src/ui/StatusMessage.tsx`, `web/src/auth/AccountPage.tsx`, [Accessibility](../ACCESSIBILITY.md).
