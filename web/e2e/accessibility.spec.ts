import AxeBuilder from "@axe-core/playwright";
import { expect, test, type Page } from "@playwright/test";
import { clearCart, createOrderViaApi, createProduct } from "./fixtures";
import { xsrfHeaders } from "./session";

// Automated accessibility checks (SS-108): axe-core runs on every screen in
// light and dark. It finds roughly a third of accessibility problems, so it
// complements and does not replace the manual keyboard and screen-reader pass.

const schemes = ["light", "dark"] as const;

async function expectNoViolations(page: Page, label: string) {
  const results = await new AxeBuilder({ page })
    .withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa"])
    .analyze();
  const summary = results.violations.map(
    (violation) =>
      `${violation.id} (${violation.impact}): ${violation.nodes
        .slice(0, 3)
        .map((node) => node.target.join(" "))
        .join(" | ")}`,
  );
  expect(summary, `${label} has accessibility violations`).toEqual([]);
}

test.describe("Accessibility (axe) on every screen", () => {
  for (const scheme of schemes) {
    test(`signed-in screens (${scheme})`, async ({ page, request }) => {
      await page.emulateMedia({ colorScheme: scheme });
      await clearCart(request);
      const product = await createProduct(request, `Axe ${scheme} ${Date.now()}`, 18);
      const order = await createOrderViaApi(request, product.id, 1);
      await clearCart(request);

      const screens: { name: string; path: string }[] = [
        { name: "Market", path: "/" },
        { name: "Orders", path: "/orders" },
        { name: "Tracking", path: `/orders/${order.orderId}` },
        { name: "Order not found", path: "/orders/00000000-0000-4000-8000-000000000000" },
        { name: "Account", path: "/account" },
        { name: "Admin products", path: "/admin/products" },
        { name: "Admin create", path: "/admin/products/new" },
        { name: "Admin edit", path: `/admin/products/${product.id}/edit` },
        { name: "Admin orders", path: "/admin/orders" },
        { name: "Operations", path: "/admin/operations" },
        { name: "Not found", path: "/does-not-exist" },
      ];

      for (const screen of screens) {
        await page.goto(screen.path);
        await expect(page.getByRole("main")).toBeVisible();
        await expectNoViolations(page, `${screen.name} (${scheme})`);
      }

      await page.goto("/");
      await page.getByRole("button", { name: `View details for ${product.name}` }).click();
      await expect(page.getByRole("main")).toBeVisible();
      await expectNoViolations(page, `Product detail (${scheme})`);
    });

    test(`cart drawer and checkout (${scheme})`, async ({ page, request }) => {
      await page.emulateMedia({ colorScheme: scheme });
      await clearCart(request);
      const product = await createProduct(request, `Axe cart ${scheme} ${Date.now()}`, 12);
      const added = await request.post("/api/cart/items", {
        data: { productId: product.id, quantity: 1 },
        headers: await xsrfHeaders(request),
      });
      expect(added.status(), "add to cart").toBe(200);

      await page.goto("/");
      await page.getByRole("button", { name: /^Cart/ }).click();
      await expect(page.getByRole("dialog")).toBeVisible();
      await expectNoViolations(page, `Cart drawer (${scheme})`);

      await page.goto("/checkout");
      await expect(page.getByRole("main")).toBeVisible();
      await expectNoViolations(page, `Checkout (${scheme})`);
      await clearCart(request);
    });
  }

  test.describe("signed out", () => {
    test.use({ storageState: { cookies: [], origins: [] } });

    for (const scheme of schemes) {
      test(`sign-in screen (${scheme})`, async ({ page }) => {
        await page.emulateMedia({ colorScheme: scheme });
        await page.goto("/account");
        await expect(page.getByRole("main")).toBeVisible();
        await expectNoViolations(page, `Sign-in (${scheme})`);
      });
    }
  });
});
