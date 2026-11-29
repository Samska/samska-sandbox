# SS-138: A Portuguese Interface Without A Library

- Status: Active
- Work date: 2026-11-29
- Last reviewed: 2026-11-29
- Work item: SS-138
- Pull request: See the Issue
- ADRs: [0028](../adr/0028-interface-language-is-a-small-in-house-catalog.md)
- Canonical documentation: [Architecture](../ARCHITECTURE.md), [Testing](../TESTING.md)

`Last reviewed` records document maintenance or revalidation, not personal study activity.

## What you should learn

- What internationalisation (i18n) is made of: message keys, placeholders, plurals, formats and the page language.
- Why text must never be glued together from pieces, and why constants break a language switch.
- How a test can guard a rule such as "no English left in the screens".

### Core — Know this for interviews

Translating is the small part. The design work is keeping text out of the code (keys and catalogs), handling what changes with the language (plural forms, number and date formats, the `lang` attribute) and making a forgotten translation fail a build rather than reach a user.

## Concepts explained

### Keys, catalogs and placeholders

Code asks for `t("cart.updatingCart")`; each language file maps the key to text. A sentence with a value inside uses a placeholder, `Order {number} is now {status}.`, so a translator can reorder the words (Portuguese puts them differently). Joining "Order " + number + " is now " breaks as soon as the grammar differs.

### Plurals

English has two forms ("1 minute", "2 minutes"); other languages have more. `Intl.PluralRules` tells which form a count needs, and the catalog stores `.one` and `.other`.

### Why a constant is a bug

`const LABEL = t("x")` at module level runs once, in the language of that moment, and never changes. Text must be created while rendering, or as a getter that calls `t` each time. Each component also calls `useLanguage()` so React re-renders it on a switch.

### The language of the page

`<html lang="pt-BR">` makes a screen reader use a Portuguese voice and lets the browser hyphenate and translate correctly. A button's accessible name must also contain its visible text (WCAG 2.5.3): the language buttons read "EN – English", not just "English", which axe caught.

### A test that scans the code

`noHardcodedText.test.ts` parses each file with the TypeScript compiler and reports JSX text and sentence-like strings that are not routed through `t`. It found strings the conversion missed, including a visible label that reused a key with an unfilled `{name}` placeholder.

### Accent-insensitive search

"cafe" should find "Café". PostgreSQL lowercases and replaces accented letters with `translate()` on both sides; the in-memory store uses `Normalizer`. Both implement the same rule and both are tested.

## Repository evidence

`web/src/i18n/`, `web/e2e/language.spec.ts`, `backend/.../JdbcProductStore.java`, `InMemoryProductStore.java`, [ADR 0028](../adr/0028-interface-language-is-a-small-in-house-catalog.md).
