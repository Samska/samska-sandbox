# SS-148: Case-Study Page

- Status: Active
- Work date: 2026-11-29
- Last reviewed: 2026-11-29
- Work item: [SS-148](https://github.com/Samska/samska-sandbox/issues/321)
- Pull request: See the Issue
- ADRs: [ADR 0028](../adr/0028-interface-language-is-a-small-in-house-catalog.md)
- Canonical documentation: [Product](../PRODUCT.md), [Design](../design/samska-store/README.md)

`Last reviewed` records document maintenance or revalidation, not personal study activity.

## What you should learn

- How a portfolio page tells an engineering story: goal, structure, decisions, evidence, lessons.
- Why the prototype was approved before the page was built.
- How an accessible inline SVG diagram works.

### Core — Know this for interviews

A diagram is only useful if it shows the real mechanism, and it must be accessible: an inline SVG with `role="img"` and a text description gives screen-reader users the same structure. A design approved as a prototype first makes the build a comparison against an agreed target.

## How Samska uses it

`web/src/casestudy/CaseStudyPage.tsx` renders the approved prototype as a lazy route; all text is in the typed catalogs so the English and Portuguese versions cannot drift, and the existing axe check covers the page in light and dark.

## Reference

- Issue: [SS-148 / #321](https://github.com/Samska/samska-sandbox/issues/321)
- Canonical documentation: [Product](../PRODUCT.md)
