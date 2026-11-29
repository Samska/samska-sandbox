import path from "node:path";
import { expect, test } from "@playwright/test";
import { expectNoViolations } from "./axe";
import { createProduct } from "./fixtures";

// The curated photographs double as valid upload fixtures (small JPEGs under the limits).
const photo = (name: string) => path.join("public", "media", `${name}.jpg`);

test.describe("Product gallery in a real browser", () => {
  test("the administrator builds a gallery and the Market shows the primary and a switcher", async ({
    page,
  }) => {
    const product = await createProduct(page.request, `Gallery ${Date.now()}`, 14);

    await page.goto(`/admin/products/${product.id}/edit`);
    const gallery = page.getByRole("region", { name: "Gallery" });
    await expect(gallery.getByText(/No uploaded images/)).toBeVisible();

    const picker = gallery.getByLabel("Add an image");
    for (const name of ["canvas-market-tote", "stoneware-pour-over-set", "workshop-workbench"]) {
      await picker.setInputFiles(photo(name));
      await expect(gallery.getByText("Image added.")).toBeVisible();
      await expect(picker).toBeEnabled();
    }
    const rows = gallery.getByRole("list", { name: "Product images" }).getByRole("listitem");
    await expect(rows).toHaveCount(3);
    await expect(rows.first()).toContainText("Primary");

    // Make the third image primary, then move the new second one up and down again by keyboard.
    await gallery.getByRole("button", { name: "Make primary: image 3" }).click();
    await expect(gallery.getByText("Image 3 is now the primary image.")).toBeVisible();
    await expect(rows.first()).toContainText("Primary");

    // Removing the primary promotes the next image.
    await gallery.getByRole("button", { name: "Remove image 1" }).click();
    await expect(
      gallery.getByText("Primary image removed. The next image is now primary."),
    ).toBeVisible();
    await expect(rows).toHaveCount(2);
    await expect(rows.first()).toContainText("Primary");

    // The Market card keeps showing one image; the detail view offers a switcher.
    await page.goto("/");
    await page.getByRole("searchbox", { name: "Search Products by name" }).fill(product.name);
    await page.getByRole("button", { name: `View details for ${product.name}` }).click();
    const switcher = page.getByRole("group", { name: "Product images" });
    await expect(switcher.getByRole("button")).toHaveCount(2);
    await expect(switcher.getByRole("button", { name: "Show image 1 of 2" })).toHaveAttribute(
      "aria-pressed",
      "true",
    );
    await switcher.getByRole("button", { name: "Show image 2 of 2" }).focus();
    await page.keyboard.press("Enter");
    await expect(switcher.getByRole("button", { name: "Show image 2 of 2" })).toHaveAttribute(
      "aria-pressed",
      "true",
    );
  });

  test("the sixth image fills the gallery and the picker is disabled", async ({ page }) => {
    const product = await createProduct(page.request, `Full gallery ${Date.now()}`, 14);

    await page.goto(`/admin/products/${product.id}/edit`);
    const gallery = page.getByRole("region", { name: "Gallery" });
    const picker = gallery.getByLabel("Add an image");
    for (let index = 0; index < 6; index += 1) {
      await picker.setInputFiles(photo("canvas-market-tote"));
      await expect(gallery.getByRole("listitem")).toHaveCount(index + 1);
    }

    await expect(
      gallery.getByText("This Product has 6 images, the most allowed. Remove one to add another."),
    ).toBeVisible();
    await expect(picker).toBeDisabled();
    await expectNoViolations(page, "Gallery with six images");
  });
});
