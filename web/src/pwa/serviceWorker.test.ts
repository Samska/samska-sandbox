import { runInNewContext } from "node:vm";
import { describe, expect, it, vi } from "vitest";
import workerSource from "../../public/sw.js?raw";

type Listener = (event: Record<string, unknown>) => void;

function loadWorker(fetchImpl: (request: unknown) => Promise<unknown>) {
  const listeners: Record<string, Listener> = {};
  const stored = new Map<string, unknown>();
  const cachePut = vi.fn();
  const cache = {
    add: vi.fn(async (request: { url: string }) => {
      stored.set(request.url, "offline page");
    }),
    put: cachePut,
    match: vi.fn(async (url: string) => stored.get(url)),
  };
  const caches = {
    open: vi.fn(async () => cache),
    keys: vi.fn(async () => ["samska-offline-v1", "old-cache"]),
    delete: vi.fn(async () => true),
  };
  const self = {
    addEventListener: (name: string, listener: Listener) => {
      listeners[name] = listener;
    },
    skipWaiting: vi.fn(async () => undefined),
    clients: { claim: vi.fn(async () => undefined) },
  };
  runInNewContext(workerSource, {
    self,
    caches,
    fetch: fetchImpl,
    Request: class {
      url: string;
      constructor(url: string) {
        this.url = url;
      }
    },
    Promise,
  });
  return { listeners, cache, caches, self, cachePut };
}

function dispatch(listener: Listener, extra: Record<string, unknown>) {
  let waited: Promise<unknown> | undefined;
  let responded: Promise<unknown> | undefined;
  listener({
    ...extra,
    waitUntil: (promise: Promise<unknown>) => (waited = promise),
    respondWith: (promise: Promise<unknown>) => (responded = promise),
  });
  return { waited, responded };
}

describe("service worker cache rules", () => {
  it("stores only the offline page, and only when it installs", async () => {
    const { listeners, cache, self } = loadWorker(async () => "network");
    await dispatch(listeners.install, {}).waited;
    expect(cache.add).toHaveBeenCalledTimes(1);
    expect((cache.add.mock.calls[0][0] as { url: string }).url).toBe("/offline.html");
    expect(self.skipWaiting).toHaveBeenCalled();
  });

  it("removes every other cache when it activates", async () => {
    const { listeners, caches, self } = loadWorker(async () => "network");
    await dispatch(listeners.activate, {}).waited;
    expect(caches.delete).toHaveBeenCalledWith("old-cache");
    expect(caches.delete).not.toHaveBeenCalledWith("samska-offline-v1");
    expect(self.clients.claim).toHaveBeenCalled();
  });

  it("does not touch requests that are not page navigations (API calls, images, scripts)", () => {
    const { listeners } = loadWorker(async () => "network");
    for (const mode of ["cors", "no-cors", "same-origin"]) {
      const { responded } = dispatch(listeners.fetch, {
        request: { mode, url: "https://store.test/api/orders" },
      });
      expect(responded).toBeUndefined();
    }
  });

  it("serves a navigation from the network and never writes the response to a cache", async () => {
    const { listeners, cachePut, caches } = loadWorker(async () => "live page");
    const { responded } = dispatch(listeners.fetch, {
      request: { mode: "navigate", url: "https://store.test/orders" },
    });
    await expect(responded).resolves.toBe("live page");
    expect(cachePut).not.toHaveBeenCalled();
    expect(caches.open).not.toHaveBeenCalled();
  });

  it("shows the offline page only when a navigation fails", async () => {
    const { listeners } = loadWorker(async () => {
      throw new TypeError("Failed to fetch");
    });
    await dispatch(listeners.install, {}).waited;
    const { responded } = dispatch(listeners.fetch, {
      request: { mode: "navigate", url: "https://store.test/orders" },
    });
    await expect(responded).resolves.toBe("offline page");
  });

  it("never calls cache.put anywhere in its source", () => {
    expect(workerSource).not.toMatch(/cache\.put|\.addAll\(|\bput\(/);
  });
});
