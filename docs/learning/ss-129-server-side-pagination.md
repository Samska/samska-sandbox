# SS-129: Server-Side Pagination And Search

- Status: Active
- Work date: 2026-11-28
- Last reviewed: 2026-11-28
- Work item: SS-129
- Pull request: See the Issue
- ADRs: None
- Canonical documentation: [Architecture](../ARCHITECTURE.md#paged-lists-ss-129), [Product](../PRODUCT.md)

`Last reviewed` records document maintenance or revalidation, not personal study activity.

## What you should learn

- Why a list endpoint needs a page contract before the data grows.
- Why a search term must be escaped before it reaches a `LIKE` pattern.

### Core — Know this for interviews

A list that returns everything is cheap while the data is small and fails quietly as it grows. A page contract (`page`, `size`, a maximum size, a total) bounds the work per request. Reject invalid values with `400` instead of silently clamping them, so a client bug is visible. Filtering and searching then belong on the server, because the client no longer holds the whole list.

## Concepts explained

### The contract

`GET` list endpoints return `{items, page, size, total}`. Products default to 8 per page and Orders to 10; the maximum is 50. The web client omits default parameters, so the first page keeps a plain URL.

### Escaping search input

`%` and `_` are wildcards in `LIKE`. The store escapes them, so a search for `50%_off` matches that text and not "anything".

### A behavior trade-off

The old Market search ran in the browser and ignored accents. The server search ignores case but not accents. An `unaccent` follow-up is possible if the owner misses the old behavior.

## Repository evidence

`backend/.../paging/PageRequest.java`, `LikePatternTest`, `ProductPagingApiTest`, `web/src/ui/Pager.tsx`, `web/src/paging.ts`.
