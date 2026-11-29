import { expect, test } from "@playwright/test";
import { expectNoViolations } from "./axe";
import { clearCart, createOrderViaApi, createProduct, searchMarket } from "./fixtures";
import { xsrfHeaders } from "./session";

// Automated accessibility checks (SS-108): axe-core runs on every screen in
// light and dark. It finds roughly a third of accessibility problems, so it
// complements and does not replace the manual keyboard and screen-reader pass.

const schemes = ["light", "dark"] as const;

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
        { name: "Admin stock", path: "/admin/stock" },
        { name: "Admin discount codes", path: "/admin/discount-codes" },
        { name: "Admin catalog CSV", path: "/admin/catalog-csv" },
        { name: "Admin audit log", path: "/admin/audit-log" },
        { name: "Operations", path: "/admin/operations" },
        { name: "Security", path: "/admin/security" },
        { name: "Case study", path: "/case-study" },
        { name: "Not found", path: "/does-not-exist" },
      ];

      for (const screen of screens) {
        await page.goto(screen.path);
        await expect(page.getByRole("main")).toBeVisible();
        await expectNoViolations(page, `${screen.name} (${scheme})`);
      }

      // The adjustment dialog is a screen of its own.
      await page.goto("/admin/stock");
      await page.getByRole("button", { name: `Adjust stock for ${product.name}` }).click();
      await expect(page.getByRole("dialog")).toBeVisible();
      await expectNoViolations(page, `Stock adjustment dialog (${scheme})`);

      await page.goto("/");
      await searchMarket(page, product.name);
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

      // The error state of the address form must stay accessible too.
      // An earlier Order may have left a remembered address, so empty the fields first.
      for (const label of ["Full name", "Address", "City", "Postal code", "Country"]) {
        await page.getByLabel(label, { exact: true }).fill("");
      }
      await page.getByRole("button", { name: "Place order" }).click();
      await expect(page.getByText("This field is required.").first()).toBeVisible();
      await expectNoViolations(page, `Checkout with errors (${scheme})`);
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
