import { expect, test } from "@playwright/test";
import { expectNoViolations } from "./axe";
import { clearCart, createOrderViaApi, createProduct, e2eAddress } from "./fixtures";

// Portuguese interface (SS-138). The other specs run in English; this one follows a real browser
// through the switch, the persisted choice, the main journey in Portuguese and the 390 px layout.

const storageKey = "samska-language";

async function usePortuguese(page: import("@playwright/test").Page) {
  await page.addInitScript((key) => window.localStorage.setItem(key, "pt-BR"), storageKey);
}

test.describe("Portuguese interface", () => {
  test("the toggle switches the language, the page language and survives a reload", async ({
    page,
  }) => {
    await page.goto("/");
    await expect(page.locator("html")).toHaveAttribute("lang", "en");
    await expect(page.getByRole("heading", { name: "Products", level: 1 })).toBeVisible();

    await page.getByRole("button", { name: "Português" }).first().click();

    await expect(page.locator("html")).toHaveAttribute("lang", "pt-BR");
    await expect(page.getByRole("heading", { name: "Produtos", level: 1 })).toBeVisible();
    await page.reload();
    await expect(page.getByRole("heading", { name: "Produtos", level: 1 })).toBeVisible();
    await expect(page.getByRole("button", { name: "Português" }).first()).toHaveAttribute(
      "aria-pressed",
      "true",
    );

    await page.getByRole("button", { name: "English" }).first().click();
    await expect(page.getByRole("heading", { name: "Products", level: 1 })).toBeVisible();
  });

  test("a Portuguese browser starts in Portuguese", async ({ browser }) => {
    const context = await browser.newContext({ locale: "pt-BR" });
    const page = await context.newPage();
    await page.goto("/");
    await expect(page.locator("html")).toHaveAttribute("lang", "pt-BR");
    await expect(page.getByRole("heading", { name: "Produtos", level: 1 })).toBeVisible();
    await context.close();
  });

  test("the Market search finds a name without the accents", async ({ page, request }) => {
    const name = `Caneca Acentuação ${Date.now()}`;
    await createProduct(request, name, 9);
    await usePortuguese(page);
    await page.goto("/");

    await page.getByRole("searchbox", { name: "Buscar produtos pelo nome" }).fill("acentuacao");
    await expect(page.getByRole("heading", { name, level: 3 })).toBeVisible();
  });

  test("places an Order in Portuguese, with dollar amounts in Portuguese separators", async ({
    page,
    request,
  }) => {
    await clearCart(request);
    const product = await createProduct(request, `Pedido PT ${Date.now()}`, 1249.5);
    await usePortuguese(page);
    await page.goto("/");

    await page.getByRole("searchbox", { name: "Buscar produtos pelo nome" }).fill(product.name);
    await expect(page.getByRole("heading", { name: product.name, level: 3 })).toBeVisible();
    await page.getByRole("button", { name: `Adicionar ao carrinho: ${product.name}` }).click();
    await expect(page.getByText(`${product.name} adicionado ao seu carrinho.`)).toBeVisible();

    await page.getByRole("button", { name: /^Carrinho\b/ }).click();
    const drawer = page.getByRole("dialog", { name: "Seu carrinho" });
    await expect(drawer).toBeVisible();
    await expect(drawer.locator("dd")).toHaveText("$1.249,50");
    await drawer.getByRole("button", { name: "Finalizar pedido" }).click();

    await expect(page.getByRole("heading", { name: "Finalizar pedido", level: 1 })).toBeFocused();
    await page.getByLabel("Nome completo").fill(e2eAddress.fullName);
    await page.getByLabel("Endereço", { exact: true }).fill(e2eAddress.line);
    await page.getByLabel("Cidade").fill(e2eAddress.city);
    await page.getByLabel("CEP").fill(e2eAddress.postalCode);
    await page.getByLabel("País").fill(e2eAddress.country);
    await page.getByRole("button", { name: "Fazer pedido" }).click();

    await expect(page.getByRole("heading", { name: "Pedido criado", level: 1 })).toBeVisible();
    await expect(page.getByText("Esta é uma demonstração: nada foi cobrado.")).toBeVisible();
  });

  test("main screens pass axe and fit a 390 px phone in Portuguese", async ({ page, request }) => {
    await clearCart(request);
    const product = await createProduct(request, `Layout PT ${Date.now()}`, 18);
    const order = await createOrderViaApi(request, product.id, 1);
    await clearCart(request);
    await usePortuguese(page);
    await page.setViewportSize({ width: 390, height: 800 });

    const screens = [
      "/",
      "/orders",
      `/orders/${order.orderId}`,
      "/account",
      "/admin/products",
      "/admin/products/new",
      `/admin/products/${product.id}/edit`,
      "/admin/orders",
      "/admin/stock",
      "/admin/discount-codes",
      "/admin/catalog-csv",
      "/admin/audit-log",
      "/admin/operations",
      "/admin/security",
      "/does-not-exist",
    ];
    const overflowing: string[] = [];
    for (const path of screens) {
      await page.goto(path);
      await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
      await expect(page.locator("html")).toHaveAttribute("lang", "pt-BR");
      await expectNoViolations(page, `${path} (pt-BR)`);
      const overflow = await page.evaluate(
        () => document.documentElement.scrollWidth - document.documentElement.clientWidth,
      );
      if (overflow > 0) overflowing.push(`${path} (+${overflow}px)`);
    }
    expect(overflowing, "screens wider than 390 px").toEqual([]);
  });
});
