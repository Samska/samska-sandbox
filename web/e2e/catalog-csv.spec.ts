import { readFile } from "node:fs/promises";
import { expect, test } from "@playwright/test";
import { expectNoViolations } from "./axe";
import { createProduct } from "./fixtures";

test.describe("Catalog CSV in a real browser", () => {
  test("export, preview with errors, then a confirmed import", async ({ page, request }) => {
    const product = await createProduct(request, `CSV Bowl ${Date.now()}`, 18);

    await page.goto("/admin/catalog-csv");
    await expect(page.getByRole("heading", { name: "Catalog CSV", level: 1 })).toBeVisible();
    await expectNoViolations(page, "Catalog CSV start");

    // The export is a file whose rows include the new product.
    const downloading = page.waitForEvent("download");
    await page.getByRole("button", { name: "Export CSV" }).click();
    const download = await downloading;
    const exported = await readFile((await download.path()) as string, "utf-8");
    expect(download.suggestedFilename()).toBe("samska-catalog.csv");
    expect(exported).toContain(product.name);
    const line = exported.split("\r\n").find((row) => row.includes(product.name)) as string;
    const number = line.slice(0, line.indexOf(","));

    // A file with an error is previewed with its line and cannot be confirmed.
    await page.locator('input[type="file"]').setInputFiles({
      name: "bad.csv",
      mimeType: "text/csv",
      buffer: Buffer.from(
        "number,name,category,price,stock,description\r\n" +
          `${number},${product.name},Garden,18.00,5,x\r\n`,
      ),
    });
    await expect(page.getByText("Unknown category")).toBeVisible();
    await expect(page.getByRole("button", { name: "Confirm import" })).toBeDisabled();
    await expectNoViolations(page, "Catalog CSV preview with an error");
    await page.getByRole("button", { name: "Cancel" }).click();

    // A good file is previewed, confirmed and applied; hostile cells are stored as plain text.
    await page.locator('input[type="file"]').setInputFiles({
      name: "good.csv",
      mimeType: "text/csv",
      buffer: Buffer.from(
        "number,name,category,price,stock,description\r\n" +
          `${number},${product.name},Home,19.50,6,Updated by CSV\r\n` +
          ',=HYPERLINK("http://evil.example"),,3.00,2,Created by CSV\r\n',
      ),
    });
    await expect(page.getByText(/Preview: 1 update, 1 new/)).toBeVisible();
    await page.getByRole("button", { name: "Confirm import" }).click();
    await expect(page.getByText(/Import applied: 1 updated, 1 created/)).toBeVisible();
    await expectNoViolations(page, "Catalog CSV applied");

    const after = await request.get("/api/admin/catalog/export");
    const text = await after.text();
    expect(text).toContain(`${product.name},Home,19.50,6,Updated by CSV`);
    expect(text).toContain("'=HYPERLINK(");
  });
});
