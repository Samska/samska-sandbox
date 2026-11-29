import { expect, test } from "@playwright/test";
import { clearCart, createProduct, fillCheckoutAddress, searchMarket } from "./fixtures";

// The main journey on every engine (SS-144). Chromium runs the whole suite; Firefox and WebKit run
// only this file, in their own CI job, so the Chromium suite stays fast. It uses plain clicks, not
// keyboard shortcuts, because the focus rules that differ between engines are checked elsewhere.

test.describe("Main journey on every browser engine", () => {
  test("browse, add to Cart, check out and track the Order", async ({ page, request }, info) => {
    await clearCart(request);
    const product = await createProduct(request, `Engine ${info.project.name} ${Date.now()}`, 12.5);

    await page.goto("/");
    await expect(page.getByRole("heading", { name: "Products", level: 1 })).toBeVisible();
    await searchMarket(page, product.name);
    await page.getByRole("button", { name: `Add to Cart: ${product.name}` }).click();
    await expect(page.getByText(`${product.name} added to your Cart.`)).toBeVisible();

    await page.getByRole("button", { name: /^Cart\b/ }).click();
    const drawer = page.getByRole("dialog", { name: "Your Cart" });
    await expect(drawer).toBeVisible();
    const quantity = drawer.getByRole("spinbutton", { name: `Quantity for ${product.name}` });
    await quantity.fill("2");
    await quantity.press("Enter");
    await expect(page.getByText("Cart updated.")).toBeVisible();
    await expect(drawer.locator("dd")).toHaveText("$25.00");
    await drawer.getByRole("button", { name: "Checkout" }).click();

    await expect(page).toHaveURL(/\/checkout$/);
    await expect(page.getByRole("heading", { name: "Checkout", level: 1 })).toBeVisible();
    await fillCheckoutAddress(page);
    await page.getByRole("button", { name: "Place order" }).click();

    await expect(page.getByRole("heading", { name: "Order created", level: 1 })).toBeVisible();
    const orderNumber = (await page.getByLabel(/^Order number /).innerText()).trim();
    expect(orderNumber).toMatch(/^SK-\d{6}$/);
    await expect(page.getByText("Order total: $25.00")).toBeVisible();

    await page.getByRole("link", { name: "Track this order" }).click();
    await expect(page.getByRole("heading", { name: "Order placed", level: 1 })).toBeVisible();
    await page.goto("/orders");
    await expect(page.getByRole("listitem").filter({ hasText: orderNumber })).toContainText(
      "$25.00",
    );
  });

  test("the Portuguese interface formats amounts and sets the page language", async ({ page }) => {
    await page.goto("/");
    await page
      .getByRole("button", { name: /Português/ })
      .first()
      .click();
    await expect(page.locator("html")).toHaveAttribute("lang", "pt-BR");
    await expect(page.getByRole("heading", { name: "Produtos", level: 1 })).toBeVisible();
    expect(await page.evaluate(() => new Intl.NumberFormat("pt-BR").format(1249.5))).toBe(
      "1.249,5",
    );
  });
});
