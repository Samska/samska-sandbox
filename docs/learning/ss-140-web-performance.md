# SS-140: Send Less Code And Smaller Images On The First Visit

- Status: Active
- Work date: 2026-11-29
- Last reviewed: 2026-11-29
- Work item: SS-140
- Pull request: See the Issue
- ADRs: None (no durable architecture decision; the choices are recorded in [Architecture](../ARCHITECTURE.md))
- Canonical documentation: [Architecture](../ARCHITECTURE.md)

`Last reviewed` records document maintenance or revalidation, not personal study activity.

## What you should learn

- How route-level code splitting shrinks the first download, and what it costs.
- How `srcset`, `sizes` and `<picture>` let the browser choose an image.
- Why content-addressed URLs can be cached forever.

### Core — Know this for interviews

A visitor to the Market does not need the admin screens. `React.lazy` with a dynamic `import()` makes the bundler emit each screen as its own file, fetched when the route is first shown, with a `Suspense` fallback while it arrives. The first JavaScript download fell from 434.40 kB (123.55 kB gzip) to 294.51 kB (87.88 kB gzip) without changing a screen.

## Concepts explained

### Splitting only at route boundaries

Routes are natural seams: a visitor takes one at a time and a short "Loading..." is acceptable. Splitting small components would add requests for no gain. The path constants moved to one module so that importing a route's path does not pull its code into the first bundle.

### Let the browser choose

`srcset` lists candidates with their widths and `sizes` says how wide the image is drawn; the browser picks the smallest sharp enough for the screen and pixel density. `<picture>` adds WebP with the JPEG as the fallback. Fixed `width` and `height` plus an aspect-ratio box reserve the space, so nothing shifts when an image arrives.

### Do not add what is not needed

The JDK writes JPEG but not WebP, and a WebP encoder would be a new dependency. Uploaded images therefore get resized JPEG copies (`?w=320`, `?w=640`) from a few lines of `ImageIO`, and only the repository's curated photos, converted once at build time, are WebP. The widths are a fixed list so a request cannot ask for unbounded work.

### Cache what never changes

An image ID never changes content because replacing an image gives it a new ID. The response can be `immutable` for a year, so each size is downloaded and resized once per visitor, not on every visit. This replaces `no-store`, which would have made every resized copy cost CPU again.

## Repository evidence

`web/src/App.tsx` (lazy routes), `web/src/journey/routes.ts`, `web/src/catalog/mediaCatalog.ts`, `web/src/catalog/ProductMedia.tsx`, `MediaResizer`, `ProductController`, `web/public/media/*.webp`, `App.lazy.test.tsx`, `ProductApiTest`.
