import { expect, test } from "@playwright/test";
import { createProduct } from "./fixtures";
import { xsrfHeaders } from "./session";

test.describe("Admin stock adjustments in a real browser", () => {
  test("the administrator adjusts stock with a reason and finds it in the history", async ({
    page,
    request,
  }) => {
    const name = `Adjusted ${Date.now()}`;
    const product = await createProduct(request, name, 11);
    const set = await request.put(`/api/products/${product.id}`, {
      data: { name, description: "Synthetic stock fixture", price: 11, stock: 3 },
      headers: await xsrfHeaders(request),
    });
    expect(set.status()).toBe(200);

    await page.goto("/admin/products");
    await page
      .getByRole("navigation", { name: "Admin" })
      .getByRole("link", { name: "Stock" })
      .click();
    await expect(page).toHaveURL(/\/admin\/stock$/);
    await expect(page.getByRole("heading", { name: "Stock", level: 1 })).toBeFocused();

    const row = page.getByRole("listitem").filter({ hasText: name });
    await expect(row).toContainText("3 units");
    await row.getByRole("button", { name: `Adjust stock for ${name}` }).click();

    const dialog = page.getByRole("dialog");
    await expect(dialog.getByLabel("Action")).toBeFocused();
    await dialog.getByLabel("Quantity").fill("10");
    await expect(dialog.getByTestId("new-stock")).toHaveText("13");

    // A reason is required, and the stock cannot go below zero.
    await dialog.getByRole("button", { name: "Save adjustment" }).click();
    await expect(dialog.getByText("A reason is required.")).toBeVisible();
    await dialog.getByLabel("Reason (required)").fill("Restock from workshop");
    await dialog.getByRole("button", { name: "Save adjustment" }).click();

    await expect(page.getByText(/Stock saved\./)).toBeVisible();
    await expect(dialog).toBeHidden();
    await expect(row).toContainText("13 units");

    await row.getByRole("button", { name: `Show history for ${name}` }).click();
    const history = page.getByRole("region", { name: `History · ${name}` });
    await expect(history.getByRole("listitem")).toHaveCount(3);
    await expect(history.getByRole("listitem").first()).toContainText("+10");
    await expect(history.getByRole("listitem").first()).toContainText("Restock from workshop");
    await expect(history.getByRole("listitem").first()).toContainText("→ 13");
  });
});
