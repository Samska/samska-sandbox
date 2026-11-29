import { expect, test } from "@playwright/test";
import { expectNoViolations } from "./axe";
import { clearCart, createProduct, fillCheckoutAddress, searchMarket } from "./fixtures";
import { xsrfHeaders } from "./session";

test.describe("Discount codes in a real browser", () => {
  test("the admin creates a code and the buyer's Order stores the discount", async ({
    page,
    request,
  }) => {
    await clearCart(request);
    const product = await createProduct(request, `Discount Mug ${Date.now()}`, 20);
    const code = `E2E${Date.now().toString(36).toUpperCase()}`.slice(0, 12);

    // The admin page creates the code.
    await page.goto("/admin/discount-codes");
    await expect(page.getByRole("heading", { name: "Discount codes", level: 1 })).toBeVisible();
    await page.getByRole("button", { name: "New code" }).click();
    await page.getByLabel("Code", { exact: true }).fill(code);
    await page.getByLabel("Value").fill("10");
    await expectNoViolations(page, "Admin discount code form");
    await page.getByRole("button", { name: "Create code" }).click();
    await expect(page.getByText(`${code} created.`)).toBeVisible();
    await expectNoViolations(page, "Admin discount codes list");

    // A second code of the same name is refused on the field.
    await page.getByRole("button", { name: "New code" }).click();
    await page.getByLabel("Code", { exact: true }).fill(code);
    await page.getByLabel("Value").fill("10");
    await page.getByRole("button", { name: "Create code" }).click();
    await expect(page.getByText("This code already exists.")).toBeVisible();
    await page.getByRole("button", { name: "Cancel" }).click();

    // The buyer adds the product and applies the code in the Cart drawer.
    await page.goto("/");
    await searchMarket(page, product.name);
    await page.getByRole("button", { name: `Add to Cart: ${product.name}` }).click();
    await expect(page.getByText(`${product.name} added to your Cart.`)).toBeVisible();
    await page.goto("/checkout");

    await page.getByLabel("Discount code").fill("NOSUCHCODE");
    await page.getByRole("button", { name: "Apply" }).click();
    await expect(page.getByText("This code does not exist.")).toBeVisible();

    await page.getByLabel("Discount code").fill(code.toLowerCase());
    await page.getByRole("button", { name: "Apply" }).click();
    await expect(page.getByText("Code applied")).toBeVisible();
    await expect(page.getByText(`Discount · ${code}`)).toBeVisible();
    await expect(page.getByText("$18.00").first()).toBeVisible();
    await expectNoViolations(page, "Checkout with a discount code applied");

    await fillCheckoutAddress(page);
    await page.getByRole("button", { name: "Place order" }).click();
    await expect(page.getByRole("heading", { name: "Order created", level: 1 })).toBeVisible();
    await expect(page.getByText(`Discount · ${code}`)).toBeVisible();
    await expect(page.getByText("Order total: $18.00")).toBeVisible();

    // The used count is visible to the admin.
    const codes = await request.get("/api/admin/discount-codes", {
      headers: await xsrfHeaders(request),
    });
    const stored = ((await codes.json()) as { code: string; used: number }[]).find(
      (item) => item.code === code,
    );
    expect(stored?.used).toBe(1);
  });
});
