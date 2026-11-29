# ADR 0028: The Interface Language Is A Small In-House Message Catalog

- Status: Accepted
- Date: 2026-11-29
- Decision makers: Owner (scope in SS-138), implemented by the agent
- Related: SS-138, [Architecture](../ARCHITECTURE.md), [Testing](../TESTING.md), [learning record](../learning/ss-138-pt-br.md)
- Learning notes: [SS-138](../learning/ss-138-pt-br.md)

## Context

The store speaks English only. The owner wants a Portuguese (pt-BR) interface for the whole application, customer and Admin screens, with a switch. The application has about 700 pieces of text, some with numbers, names or plurals inside them. There was no translation layer, and existing tests assert the English text exactly.

## Decision

- No i18n library. `web/src/i18n/` holds the whole mechanism in under 100 lines: a current language, `t(key, params)` that fills `{placeholder}`, `tCount(base, count, params)` that picks `base.one` or `base.other` with `Intl.PluralRules`, `tRich` for sentences that contain an element, and `useLanguage()` so a component re-renders when the language changes (`useSyncExternalStore`).
- Two catalogs, `messages.en.ts` (the source of truth for keys) and `messages.pt-BR.ts` typed as `Record<MessageKey, string>`, so a missing Portuguese key is a compile error. A test also checks that both languages use the same placeholders and that no Portuguese message was left equal to the English one by accident.
- The language is the saved choice (`localStorage`, key `samska-language`), else Portuguese for a Portuguese browser, else English. `<html lang>` follows it, so screen readers pick the right voice. A two-button toggle with `aria-pressed` sits in both headers.
- The dollar sign stays: amounts are synthetic dollars in both languages, and only the separators change (`$1,249.99`, `$1.249,99`). Dates follow the language.
- A unit test (`noHardcodedText.test.ts`) parses every source file and fails on user-facing English left in JSX or in a string, so new screens cannot skip the catalog.
- Text that the server produces (CSV row messages, validation `detail` lines, audit summaries) stays in English; translating it needs a server-side message layer and is out of scope.
- The Market name search ignores accents on the server (`translate()` in SQL, `Normalizer` in memory), so "cafe" finds "Café". The `unaccent` extension was not used because it needs an extension and a migration for a short fixed list of Latin accents.

## Alternatives Considered

- **react-i18next or FormatJS.** Mature, but a dependency, a build step or runtime for pluralisation and ICU syntax that two languages and `Intl.PluralRules` already cover.
- **Separate Portuguese routes (`/pt/...`).** Better for search engines, but the store is private and signed in; a route prefix would touch every link and test.
- **Translating the text on the server.** Would translate the server messages too, but couples every API response to a language header.

## Consequences

- Every new piece of text needs a key in both catalogs; the compiler and the tests enforce it.
- Module-level text must be a function or a getter, not a constant, or it keeps the language it was created in.
- The Portuguese wording was written for review by the owner; it can be changed in one file.

## Validation

`i18n.test.tsx` (catalog parity, placeholders, plurals, language choice, toggle, `lang` attribute), `noHardcodedText.test.ts`, the existing component tests (English unchanged), `web/e2e/language.spec.ts` (switch, saved choice, accent search, a full Order in Portuguese, axe and a 390 px layout on every screen) and `ProductPagingApiTest` / `JdbcProductStoreTest` for the accent search. Revisit when a third language or translated server messages are wanted.
