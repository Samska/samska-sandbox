# SS-133: A Gallery Built On The Existing Image Flow

- Status: Active
- Work date: 2026-11-29
- Last reviewed: 2026-11-29
- Work item: SS-133
- Pull request: See the Issue
- ADRs: None
- Canonical documentation: [Architecture](../ARCHITECTURE.md), [Security](../SECURITY.md)

`Last reviewed` records document maintenance or revalidation, not personal study activity.

## What you should learn

- How to grow "one" into "many" without breaking existing clients.
- How a deferred unique constraint makes reordering safe.
- Why a limit is enforced on the server and mirrored in the interface.

### Core — Know this for interviews

The primary image keeps its old field (`uploadedMediaId`), and the list is a new field (`imageIds`). Old callers keep working and new ones get more. The old endpoints keep a clear meaning: they act on the primary image.

## Concepts explained

### Order as data

An image's place is a `position` column. The primary is simply position 1, so "make primary" and "move up" are the same operation: save a new order. A unique constraint on product and position stops two images sharing a place, and because it is deferred a reorder can rewrite every position inside one transaction.

### Validate the whole list

A reorder must list exactly the Product's images, each once. Anything else is a `400` and nothing changes, so a stale screen cannot silently drop an image.

### Limits in two places

The server refuses a seventh image (`409`) and the screen disables the picker and says why; the server rule is the one that matters.

### Reuse the upload pipeline

New images go through the same type check, size limits, re-encoding and storage budget as before, so there is no second, weaker path for uploads.

## Repository evidence

`V18__allow_several_product_images.sql`, `JdbcProductStore`, `ProductController`, `ProductApiTest`, `JdbcProductStoreTest`, `web/src/admin/ProductGallerySection.tsx`, `web/src/catalog/ProductDetail.tsx`, `web/e2e/gallery.spec.ts`.
