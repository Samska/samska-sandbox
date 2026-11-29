# Accessibility

Samska Store aims for WCAG 2.1 level AA. This page records how that is checked, the manual checklist used for the SS-137 pass, and what was found. Automated checks are described in [Testing](TESTING.md#accessibility-checks-ss-108).

## How Accessibility Is Checked

| Layer | What it covers | Where |
| --- | --- | --- |
| axe-core in a real browser | Roughly a third of problems: names, roles, contrast, landmarks. Every screen in light and dark, including the v1.2 Admin screens. | `web/e2e/accessibility.spec.ts` |
| Scripted keyboard and layout checks (SS-137) | Reflow at 320 px, reduced motion, skip link, focus trap and return, focus on arrival, live-region announcements. | `web/e2e/accessibility-pass.spec.ts` |
| Component tests | Names, roles and focus behaviour of single components in jsdom. | `web/src/**/*.test.tsx` |
| Human pass with a screen reader | What no script can judge: whether announcements and reading order make sense. | Owner, on staging (see below) |

## Manual Checklist

Run this for every screen when its layout or behaviour changes, and once before each release.

1. **Keyboard only.** Reach and operate every control with Tab, Shift+Tab, Enter, Space and Escape. The order follows the visual order. Nothing needs a mouse. Focus is always visible.
2. **Focus on arrival.** Opening a screen puts focus on its main heading. Closing a dialog or drawer returns focus to the control that opened it. Tab never leaves an open dialog.
3. **Names and announcements.** Every control and field has an accessible name. Errors are announced and tied to their field. Dynamic results (cart changes, filtered counts, saved changes) are announced by a live region that was already on the page.
4. **Reduced motion.** With the system setting on, nothing scrolls smoothly, animates or transitions.
5. **Reflow and zoom.** At 320 CSS pixels wide (the same as 400% zoom on a 1280 px window) nothing needs horizontal scrolling and nothing is cut off. At 200% zoom the layout still works.
6. **Colour and themes.** Light and dark both pass axe contrast; colour is never the only signal.
7. **Print.** The receipt prints on one page without app chrome (SS-131).

## SS-137 Results (2026-11-29)

Screens: Market, Product detail, Cart drawer, Checkout, Order result, Orders, Tracking, Account and sign-in, Admin Products (list, create, edit), Admin Orders, Admin Stock (with its adjustment dialog), Admin discount codes, Admin catalog CSV, Admin audit log, Operations, Security, not found.

| Check | Result | Evidence |
| --- | --- | --- |
| axe, light and dark, every screen above | Pass (the three v1.2 Admin screens were added to the run) | `accessibility.spec.ts` |
| Reflow at 320 px | Pass on every screen, the Cart drawer, Checkout and Product detail | `accessibility-pass.spec.ts` |
| Reduced motion | **Fixed.** Smooth scrolling ignored the setting; a `prefers-reduced-motion` rule now turns it, transitions and animations off | `index.css`, `accessibility-pass.spec.ts` |
| Skip link | Pass: first Tab stop, moves focus into the main content | `accessibility-pass.spec.ts` |
| Cart drawer and stock dialog: Tab trap, Escape, focus return | Pass | `accessibility-pass.spec.ts` |
| Focus on arrival at a screen | **Fixed** for Account and sign-in, which did not move focus. Pass for the Admin screens, Operations, Security and Orders | `accessibility-pass.spec.ts` |
| Announcing Cart notices | **Fixed.** The notice appeared together with its live region, which some screen readers miss; the region is now always present | `Catalog.tsx`, `accessibility-pass.spec.ts` |
| 200% zoom | Covered by the 320 px check, which is stricter on width; not separately scripted | |
| Screen reader run (NVDA, VoiceOver) of the main journey | **Not done by the agent.** Pending the owner | |

Known limits: the scripted checks prove structure, not usefulness. A screen-reader pass of browse, add to Cart, Checkout and Order remains a human step before the release.
