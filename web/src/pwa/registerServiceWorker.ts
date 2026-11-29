// Registers the worker in /sw.js once the page has loaded, in a production build only: the development server
// and the tests never run a worker. A failed registration is ignored; the store works the same without it.
export function registerServiceWorker(): void {
  if (!import.meta.env.PROD || !("serviceWorker" in navigator)) return;
  window.addEventListener("load", () => {
    navigator.serviceWorker.register("/sw.js", { scope: "/" }).catch(() => undefined);
  });
}
