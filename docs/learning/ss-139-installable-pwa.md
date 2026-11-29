# SS-139: Make The Store Installable Without Caching Anything Risky

- Status: Active
- Work date: 2026-11-29
- Last reviewed: 2026-11-29
- Work item: SS-139
- Pull request: See the Issue
- ADRs: None (the choice is recorded in [Architecture](../ARCHITECTURE.md) and [Security](../SECURITY.md))
- Canonical documentation: [Architecture](../ARCHITECTURE.md)

`Last reviewed` records document maintenance or revalidation, not personal study activity.

## What you should learn

- What a browser needs before it offers to install a site.
- Why a service worker is a security surface and how to keep it small.
- How to test a worker's cache rules without a browser.

### Core — Know this for interviews

A Progressive Web App is a normal site plus a web app manifest (name, icons, start URL, display mode) and, in most browsers, a service worker. The worker is a script that sits between the page and the network. It can answer requests from a cache, which is powerful and dangerous: a cached signed-in page or API response can outlive a logout. This store's worker therefore handles page navigations only, tries the network first, and stores exactly one thing, the offline page.

## Concepts explained

### The manifest

`manifest.webmanifest` gives the name, `standalone` display, theme colours and icons at 192 and 512 pixels plus a maskable 512 pixel icon. A maskable icon is drawn full-bleed with the mark inside the central safe zone, so Android can crop it to a circle or squircle without cutting the mark. The manifest link uses `crossorigin="use-credentials"`: manifests are fetched without credentials by default, which fails when the site is behind HTTP basic authentication.

### A worker that remembers almost nothing

The install step caches `/offline.html`. The fetch step ignores everything except navigations and, for those, calls `fetch` and only falls back to the cached offline page if the network fails. Nothing the network returns is ever written to a cache, so a stale Order or session cannot be served. The activate step deletes any other cache name, so a future change cannot leave old data behind.

### Testing without a browser

The worker is a plain script, so the test runs it in a Node `vm` context with a fake `self`, `caches` and `fetch`. It asserts which requests are ignored, that a successful navigation never touches a cache, that the offline page appears only when `fetch` rejects, and that the source never calls `cache.put`. A real Chromium run against a production build confirmed that the page becomes controlled, the cache holds only `/offline.html`, and an offline navigation shows the notice.

### Updating a worker

Browsers re-check the worker script on each visit, but an HTTP cache could delay that, so nginx serves `sw.js` with `no-cache`. The worker calls `skipWaiting` and `clients.claim` so a new version takes over at once; that is safe here because it holds no data.

## Repository evidence

`web/public/manifest.webmanifest`, `web/public/sw.js`, `web/public/offline.html`, `web/public/icons/`, `web/src/pwa/`, `web/nginx.conf.template`, `web/index.html`, `manifest.test.ts`, `serviceWorker.test.ts`, `InstallBanner.test.tsx`.
