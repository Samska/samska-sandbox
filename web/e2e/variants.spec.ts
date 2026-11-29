import { expect, test } from "@playwright/test";
import { expectNoViolations } from "./axe";
import { clearCart, fillCheckoutAddress, searchMarket } from "./fixtures";
import { xsrfHeaders } from "./session";

test.describe("Product variants in a real browser", () => {
  test("the buyer must choose a size and colour, and the Order records the variant", async ({
    page,
    request,
  }) => {
    await clearCart(request);
    const name = `Variant Tee ${Date.now()}`;
    const created = await request.post("/api/products", {
      data: {
        name,
        description: "Synthetic variants fixture",
        price: 20,
        variants: [
          { size: "M", colour: "Signal", stock: 6, priceDelta: 0 },
          { size: "L", colour: "Navy", stock: 3, priceDelta: 2 },
        ],
      },
      headers: await xsrfHeaders(request),
    });
    expect(created.status()).toBe(201);

    // The Market card asks to choose options instead of adding at once.
    await page.goto("/");
    await searchMarket(page, name);
    await page.getByRole("button", { name: `Choose options: ${name}` }).click();
    await expect(page.getByRole("heading", { name, level: 1 })).toBeVisible();

    // Adding without a choice shows the error and adds nothing.
    await page.getByRole("button", { name: `Add to Cart: ${name}` }).click();
    await expect(page.getByRole("alert")).toHaveText("Choose a size and a colour.");
    await expectNoViolations(page, "Product detail needing a variant");

    await page.getByRole("button", { name: "L", exact: true }).click();
    await page.getByRole("button", { name: "Navy" }).click();
    await expect(page.getByText("$22.00")).toBeVisible();
    await expect(page.getByText("3 left")).toBeVisible();
    await expectNoViolations(page, "Product detail with a variant chosen");
    await page.getByRole("button", { name: `Add to Cart: ${name}` }).click();
    await expect(page.getByText(`${name} added to your Cart.`)).toBeVisible();

    await page.goto("/checkout");
    await expect(page.getByText("L / Navy", { exact: true })).toBeVisible();
    await fillCheckoutAddress(page);
    await page.getByRole("button", { name: "Place order" }).click();
    await expect(page.getByRole("heading", { name: "Order created", level: 1 })).toBeVisible();
    await expect(page.getByText("(L / Navy)")).toBeVisible();
    await expect(page.getByText("Order total: $22.00")).toBeVisible();
  });
});
