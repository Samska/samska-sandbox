import { expect, test, type APIRequestContext } from "@playwright/test";
import { expectNoViolations } from "./axe";
import { xsrfHeaders } from "./session";

// SS-128: category, search and sort narrow the Market on the server and live in the URL.

async function createCategorised(
  request: APIRequestContext,
  name: string,
  price: number,
  category: string,
): Promise<void> {
  const response = await request.post("/api/products", {
    data: { name, description: `Synthetic E2E fixture for ${name}`, price, category },
    headers: await xsrfHeaders(request),
  });
  expect(response.status(), `create ${name}`).toBe(201);
}

test("narrows by category, orders by price and keeps the view through a reload", async ({
  page,
  request,
}) => {
  const tag = `Filt${Date.now()}`;
  await createCategorised(request, `${tag} Cheap`, 10, "Workshop");
  await createCategorised(request, `${tag} Dear`, 30, "Workshop");
  await createCategorised(request, `${tag} Sack`, 20, "Bags");

  await page.goto(`/?q=${tag}&sort=price_desc`);
  const names = page.getByRole("heading", { level: 3 });
  await expect(names).toHaveText([`${tag} Dear`, `${tag} Sack`, `${tag} Cheap`]);

  await page.getByRole("button", { name: "Workshop" }).click();
  await expect(names).toHaveText([`${tag} Dear`, `${tag} Cheap`]);
  await expect(page).toHaveURL(new RegExp(`category=Workshop`));
  await expect(page.getByRole("button", { name: "Workshop" })).toHaveAttribute(
    "aria-pressed",
    "true",
  );

  await page.reload();
  await expect(names).toHaveText([`${tag} Dear`, `${tag} Cheap`]);
  await expect(page.getByLabel("Sort by")).toHaveValue("price_desc");

  await page.getByLabel("Sort by").selectOption("price_asc");
  await expect(names).toHaveText([`${tag} Cheap`, `${tag} Dear`]);

  await page.getByRole("button", { name: "Bags" }).click();
  await page.getByLabel("Search Products by name").fill("nothing-matches-this");
  await expect(page.getByText("No Products match")).toBeVisible();
  await page.getByRole("button", { name: "Clear filters" }).click();
  await expect(page).toHaveURL(/\/$/);
  await expect(page.getByRole("button", { name: "All" })).toHaveAttribute("aria-pressed", "true");
});

for (const scheme of ["light", "dark"] as const) {
  for (const width of [390, 1280]) {
    test(`filtered and empty Market pass axe (${scheme}, ${width}px)`, async ({
      page,
      request,
    }) => {
      await page.emulateMedia({ colorScheme: scheme });
      await page.setViewportSize({ width, height: 900 });
      const tag = `Axf${scheme}${width}${Date.now()}`;
      await createCategorised(request, `${tag} Item`, 12, "Kitchen");

      await page.goto(`/?q=${tag}&category=Kitchen&sort=price_asc`);
      await expect(page.getByRole("heading", { name: `${tag} Item`, level: 3 })).toBeVisible();
      await expectNoViolations(page, `Market filtered (${scheme}, ${width})`);

      await page.getByRole("button", { name: "Bags" }).click();
      await expect(page.getByText("No Products match")).toBeVisible();
      await expectNoViolations(page, `Market empty (${scheme}, ${width})`);
    });
  }
}
