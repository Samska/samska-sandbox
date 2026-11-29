// Minimal service worker (SS-139). It exists so the browser treats the store as installable and so a failed
// navigation shows an offline notice instead of the browser's error page. Cache rules, by design:
//   - the only thing ever stored is the offline page itself, fetched when the worker installs;
//   - nothing else is written to a cache: no API response, no page, no script, no image;
//   - only page navigations are handled, and always network-first, so a signed-in page or an Order is never
//     served from a copy. Every other request goes straight to the network, untouched by this worker.
// Kept as a separate plain file because the Content-Security-Policy allows scripts from the same origin only.
const OFFLINE_CACHE = "samska-offline-v1";
const OFFLINE_URL = "/offline.html";

self.addEventListener("install", (event) => {
  event.waitUntil(
    caches
      .open(OFFLINE_CACHE)
      .then((cache) => cache.add(new Request(OFFLINE_URL, { cache: "reload" })))
      .then(() => self.skipWaiting()),
  );
});

self.addEventListener("activate", (event) => {
  event.waitUntil(
    caches
      .keys()
      .then((names) =>
        Promise.all(
          names.filter((name) => name !== OFFLINE_CACHE).map((name) => caches.delete(name)),
        ),
      )
      .then(() => self.clients.claim()),
  );
});

self.addEventListener("fetch", (event) => {
  const request = event.request;
  if (request.mode !== "navigate") return;
  event.respondWith(
    fetch(request).catch(() =>
      caches.open(OFFLINE_CACHE).then((cache) => cache.match(OFFLINE_URL)),
    ),
  );
});
