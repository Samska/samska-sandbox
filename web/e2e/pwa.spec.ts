import { expect, test } from "@playwright/test";

test.describe("Installable app in a real browser", () => {
  test("the page links a manifest with icons that load, and the worker file is served", async ({
    page,
    request,
  }) => {
    await page.goto("/");
    const href = await page.locator('link[rel="manifest"]').getAttribute("href");
    expect(href).toBe("/manifest.webmanifest");

    const manifestResponse = await request.get(href!);
    expect(manifestResponse.status()).toBe(200);
    const manifest = (await manifestResponse.json()) as { icons: { src: string }[] };
    for (const icon of manifest.icons) {
      const iconResponse = await request.get(icon.src);
      expect(iconResponse.status()).toBe(200);
      expect(iconResponse.headers()["content-type"]).toContain("image/png");
    }

    const worker = await request.get("/sw.js");
    expect(worker.status()).toBe(200);
    expect(worker.headers()["content-type"]).toMatch(/javascript/);
    expect((await request.get("/offline.html")).status()).toBe(200);
  });
});
