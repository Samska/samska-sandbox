import { expect, test } from "@playwright/test";
import { expectNoViolations } from "./axe";
import { createProduct } from "./fixtures";
import { xsrfHeaders } from "./session";

test.describe("Audit log in a real browser", () => {
  test("administrator changes appear in the log, filterable and read-only", async ({
    page,
    request,
  }) => {
    const product = await createProduct(request, `Audit Vase ${Date.now()}`, 30);
    const adjusted = await request.post(`/api/admin/stock/${product.id}/adjustments`, {
      data: { action: "ADD", quantity: 3, reason: "Audit check" },
      headers: await xsrfHeaders(request),
    });
    expect(adjusted.status()).toBe(200);

    await page.goto("/admin/audit-log");
    await expect(page.getByRole("heading", { name: "Audit log", level: 1 })).toBeVisible();
    const entries = page.getByRole("list", { name: "Audit entries" });
    await expect(entries.getByText(`Product ${product.name}`)).toBeVisible();
    await expect(entries.getByText(/Stock \+3 · Audit check/)).toBeVisible();
    await expectNoViolations(page, "Audit log");

    await page.getByRole("button", { name: "Products" }).click();
    await expect(page.getByRole("button", { name: "Products" })).toHaveAttribute(
      "aria-pressed",
      "true",
    );
    await expect(entries.getByText(/Stock \+3/)).toHaveCount(0);
    await expect(entries.getByText(`Product ${product.name}`)).toBeVisible();

    // The log has no control that changes an entry.
    await expect(entries.getByRole("button")).toHaveCount(0);
  });
});
