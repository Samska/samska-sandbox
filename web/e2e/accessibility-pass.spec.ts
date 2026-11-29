import { expect, test, type Page } from "@playwright/test";
import { clearCart, createOrderViaApi, createProduct, searchMarket } from "./fixtures";
import { xsrfHeaders } from "./session";

// Manual-pass regression checks (SS-137): what axe cannot see. Reflow at 320 px (WCAG 1.4.10, which
// also covers 400% zoom), reduced motion (2.3.3), focus handling and the keyboard path (2.4.3, 2.1.2).
// The manual checklist and its results live in docs/ACCESSIBILITY.md.

async function screens(request: Parameters<typeof clearCart>[0]) {
  await clearCart(request);
  const product = await createProduct(request, `A11y pass ${Date.now()}`, 18);
  const order = await createOrderViaApi(request, product.id, 1);
  await clearCart(request);
  return [
    { name: "Market", path: "/" },
    { name: "Orders", path: "/orders" },
    { name: "Tracking", path: `/orders/${order.orderId}` },
    { name: "Account", path: "/account" },
    { name: "Admin products", path: "/admin/products" },
    { name: "Admin create", path: "/admin/products/new" },
    { name: "Admin edit", path: `/admin/products/${product.id}/edit` },
    { name: "Admin orders", path: "/admin/orders" },
    { name: "Admin stock", path: "/admin/stock" },
    { name: "Admin discount codes", path: "/admin/discount-codes" },
    { name: "Admin catalog CSV", path: "/admin/catalog-csv" },
    { name: "Admin audit log", path: "/admin/audit-log" },
    { name: "Operations", path: "/admin/operations" },
    { name: "Security", path: "/admin/security" },
    { name: "Not found", path: "/does-not-exist" },
  ];
}

async function horizontalOverflow(page: Page): Promise<number> {
  return page.evaluate(
    () => document.documentElement.scrollWidth - document.documentElement.clientWidth,
  );
}

test.describe("Reflow at 320 px", () => {
  test("no screen needs horizontal scrolling", async ({ page, request }) => {
    const all = await screens(request);
    await page.setViewportSize({ width: 320, height: 640 });
    const overflowing: string[] = [];
    for (const screen of all) {
      await page.goto(screen.path);
      await expect(page.getByRole("main")).toBeVisible();
      await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
      const overflow = await horizontalOverflow(page);
      if (overflow > 0) overflowing.push(`${screen.name} (+${overflow}px)`);
    }
    expect(overflowing, "screens wider than 320 px").toEqual([]);
  });

  test("cart drawer, checkout and product detail reflow too", async ({ page, request }) => {
    await clearCart(request);
    const product = await createProduct(request, `A11y reflow ${Date.now()}`, 12);
    const added = await request.post("/api/cart/items", {
      data: { productId: product.id, quantity: 1 },
      headers: await xsrfHeaders(request),
    });
    expect(added.status()).toBe(200);
    await page.setViewportSize({ width: 320, height: 640 });

    await page.goto("/");
    await page.getByRole("button", { name: /^Cart/ }).click();
    await expect(page.getByRole("dialog")).toBeVisible();
    expect(await horizontalOverflow(page), "cart drawer").toBe(0);

    await page.goto("/checkout");
    await expect(page.getByRole("main")).toBeVisible();
    expect(await horizontalOverflow(page), "checkout").toBe(0);

    await page.goto("/");
    await searchMarket(page, product.name);
    await page.getByRole("button", { name: `View details for ${product.name}` }).click();
    await expect(page.getByRole("main")).toBeVisible();
    expect(await horizontalOverflow(page), "product detail").toBe(0);
    await clearCart(request);
  });
});

test.describe("Reduced motion", () => {
  test("smooth scrolling and transitions are switched off", async ({ page }) => {
    await page.emulateMedia({ reducedMotion: "reduce" });
    await page.goto("/");
    await expect(page.getByRole("main")).toBeVisible();
    const state = await page.evaluate(() => {
      const motion: string[] = [];
      for (const element of document.querySelectorAll("*")) {
        const style = getComputedStyle(element);
        const longest = (value: string) =>
          Math.max(...value.split(",").map((part) => parseFloat(part) || 0));
        if (longest(style.transitionDuration) > 0.01 || longest(style.animationDuration) > 0.01) {
          motion.push(element.tagName.toLowerCase());
        }
      }
      return { scrollBehavior: getComputedStyle(document.documentElement).scrollBehavior, motion };
    });
    expect(state.scrollBehavior).toBe("auto");
    expect(state.motion, "elements that still animate").toEqual([]);
  });
});

test.describe("Keyboard and focus", () => {
  test("the skip link is the first stop and moves focus to the main content", async ({ page }) => {
    await page.goto("/");
    await expect(page.getByRole("main")).toBeVisible();
    await page.keyboard.press("Tab");
    const skip = page.getByRole("link", { name: "Skip to main content" });
    await expect(skip).toBeFocused();
    await page.keyboard.press("Enter");
    const inMain = await page.evaluate(() => {
      const main = document.getElementById("main-content");
      return (
        main !== null && (document.activeElement === main || main.contains(document.activeElement))
      );
    });
    expect(inMain, "focus is in the main content after the skip link").toBe(true);
  });

  test("the cart drawer keeps Tab inside, closes on Escape and returns focus", async ({
    page,
    request,
  }) => {
    await clearCart(request);
    const product = await createProduct(request, `A11y drawer ${Date.now()}`, 9);
    const added = await request.post("/api/cart/items", {
      data: { productId: product.id, quantity: 1 },
      headers: await xsrfHeaders(request),
    });
    expect(added.status()).toBe(200);
    await page.goto("/");
    const trigger = page.getByRole("button", { name: /^Cart/ });
    await trigger.focus();
    await page.keyboard.press("Enter");
    const dialog = page.getByRole("dialog");
    await expect(dialog).toBeVisible();
    for (let step = 0; step < 12; step += 1) {
      await page.keyboard.press("Tab");
      const inside = await dialog.evaluate((node) => node.contains(document.activeElement));
      expect(inside, `Tab stop ${step + 1} stays inside the drawer`).toBe(true);
    }
    for (let step = 0; step < 12; step += 1) {
      await page.keyboard.press("Shift+Tab");
      const inside = await dialog.evaluate((node) => node.contains(document.activeElement));
      expect(inside, `Shift+Tab stop ${step + 1} stays inside the drawer`).toBe(true);
    }
    await page.keyboard.press("Escape");
    await expect(dialog).toBeHidden();
    await expect(trigger).toBeFocused();
    await clearCart(request);
  });

  test("the stock adjustment dialog traps Tab, closes on Escape and returns focus", async ({
    page,
    request,
  }) => {
    const product = await createProduct(request, `A11y stock ${Date.now()}`, 9);
    await page.goto("/admin/stock");
    const opener = page.getByRole("button", { name: `Adjust stock for ${product.name}` });
    await opener.focus();
    await page.keyboard.press("Enter");
    const dialog = page.getByRole("dialog");
    await expect(dialog).toBeVisible();
    for (let step = 0; step < 10; step += 1) {
      await page.keyboard.press("Tab");
      const inside = await dialog.evaluate((node) => node.contains(document.activeElement));
      expect(inside, `Tab stop ${step + 1} stays inside the dialog`).toBe(true);
    }
    await page.keyboard.press("Escape");
    await expect(dialog).toBeHidden();
    await expect(opener).toBeFocused();
  });

  test("moving to another screen puts focus on that screen's heading", async ({ page }) => {
    await page.goto("/admin/products");
    await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
    for (const path of [
      "/admin/orders",
      "/admin/stock",
      "/admin/discount-codes",
      "/admin/catalog-csv",
      "/admin/audit-log",
      "/admin/security",
      "/admin/operations",
      "/orders",
      "/account",
    ]) {
      await page.goto(path);
      const heading = page.getByRole("heading", { level: 1 });
      await expect(heading).toBeVisible();
      await expect(heading, `focus on the heading of ${path}`).toBeFocused();
    }
  });
});

test.describe("Announcements", () => {
  test("adding to the Cart is announced by a live region that was already on the page", async ({
    page,
    request,
  }) => {
    await clearCart(request);
    const product = await createProduct(request, `A11y live ${Date.now()}`, 7);
    await page.goto("/");
    await searchMarket(page, product.name);
    const regionsBefore = await page.locator('[role="status"][aria-live="polite"]').count();
    expect(regionsBefore, "a polite status region exists before the notice").toBeGreaterThan(0);

    await page.getByRole("button", { name: `Add to Cart: ${product.name}` }).click();
    const notice = `${product.name} added to your Cart.`;
    await expect(page.getByText(notice)).toBeVisible();
    const announcedBy = await page.getByText(notice).evaluate((node) => {
      const region = node.closest('[role="status"], [role="alert"], [aria-live]');
      return region?.getAttribute("role") ?? region?.getAttribute("aria-live") ?? null;
    });
    expect(announcedBy, "the notice sits inside a live region").not.toBeNull();
    await clearCart(request);
  });
});
