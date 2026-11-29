import { fireEvent, render, screen, within } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import ProductBrowse from "./ProductBrowse";
import type { ProductResponse } from "./catalogApi";

const products: ProductResponse[] = [
  {
    id: "11111111-1111-1111-1111-111111111111",
    name: "Arc Table Lamp",
    description: "A slim steel arc.",
    price: 129,
    mediaKey: null,
    uploadedMediaId: null,
  } as ProductResponse,
  {
    id: "22222222-2222-2222-2222-222222222222",
    name: "Terra Vessel",
    description: "Hand-glazed stoneware.",
    price: 68,
    mediaKey: null,
    uploadedMediaId: null,
  } as ProductResponse,
];

function renderBrowse(overrides: Partial<Parameters<typeof ProductBrowse>[0]> = {}) {
  return render(
    <ProductBrowse
      products={products}
      total={overrides.products?.length ?? products.length}
      page={1}
      pageSize={8}
      onPageChange={() => undefined}
      searchable={(overrides.products?.length ?? products.length) > 0}
      category=""
      onCategoryChange={() => undefined}
      sort="name"
      onSortChange={() => undefined}
      onClearFilters={() => undefined}
      isPending={false}
      error={null}
      isCartPending={false}
      onRetry={() => undefined}
      onAdd={async () => undefined}
      onSelect={() => undefined}
      onViewDetailsRef={() => undefined}
      cartTrigger={null}
      searchTerm=""
      onSearchTermChange={() => undefined}
      onSearchInputRef={() => undefined}
      {...overrides}
    />,
  );
}

describe("ProductBrowse (Bench catalog)", () => {
  it("renders one object card per Product with a catalog number and the price tag", () => {
    renderBrowse();
    const cards = screen.getAllByRole("listitem");

    expect(cards).toHaveLength(2);
    const first = within(cards[0]);
    expect(first.getByRole("heading", { name: "Arc Table Lamp", level: 3 })).toBeInTheDocument();
    expect(first.getByText("$129.00")).toBeInTheDocument();
    expect(cards[0].textContent).toMatch(/No\. \d{4}/);
  });

  it("keeps the price inside the object stage, not as a separate row", () => {
    renderBrowse();
    const price = screen.getByText("$68.00");

    expect(price.closest("p")?.className).toContain("rounded-full");
    expect(price.closest("p")?.className).toContain("absolute");
  });

  it("keeps the accessible names tests and screen readers rely on", () => {
    renderBrowse();

    expect(
      screen.getByRole("button", { name: "View details for Arc Table Lamp" }),
    ).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Add to Cart: Terra Vessel" })).toBeInTheDocument();
    expect(screen.getByRole("heading", { name: "Products", level: 1 })).toBeInTheDocument();
  });

  it("shows the empty state with a dashed ink frame and a link to Admin", () => {
    renderBrowse({ products: [] });

    const link = screen.getByRole("link", { name: "Create a synthetic Product" });
    expect(link).toHaveAttribute("href", "/admin/products/new");
    expect(link.className).toContain("underline");
    expect(link.closest("div")?.className).toContain("border-dashed");
  });

  it("shows the count as a mono label", () => {
    renderBrowse();

    expect(screen.getByText("2 products").className).toContain("font-mono");
  });

  it("keeps the search field and offers a way out when a search finds nothing", () => {
    renderBrowse({ products: [], total: 0, searchTerm: "zzz" });

    expect(screen.getByRole("searchbox", { name: "Search Products by name" })).toHaveValue("zzz");
    expect(screen.getByText(/No Products match/)).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Clear search" })).toBeInTheDocument();
    expect(screen.queryByText(/No Products are available yet/)).not.toBeInTheDocument();
  });

  it("counts the matches over all pages and shows the pager", () => {
    const onPageChange = vi.fn();
    renderBrowse({ total: 18, searchTerm: "a", onPageChange });

    expect(screen.getByText("18 products found")).toBeInTheDocument();
    expect(screen.getByText("1–8 / 18")).toBeInTheDocument();
    screen.getByRole("button", { name: "Page 2" }).click();
    expect(onPageChange).toHaveBeenCalledWith(2);
  });

  it("offers the four categories and reports the one chosen", () => {
    const onCategoryChange = vi.fn();
    renderBrowse({ category: "Kitchen", onCategoryChange });
    const chips = within(screen.getByRole("group", { name: "Filter by category" }));

    expect(chips.getAllByRole("button").map((button) => button.textContent)).toEqual([
      "All",
      "Bags",
      "Kitchen",
      "Home",
      "Workshop",
    ]);
    expect(chips.getByRole("button", { name: "Kitchen" })).toHaveAttribute("aria-pressed", "true");
    expect(chips.getByRole("button", { name: "All" })).toHaveAttribute("aria-pressed", "false");
    chips.getByRole("button", { name: "Bags" }).click();
    expect(onCategoryChange).toHaveBeenCalledWith("Bags");
    chips.getByRole("button", { name: "All" }).click();
    expect(onCategoryChange).toHaveBeenCalledWith("");
  });

  it("offers the sort orders and reports the one chosen", () => {
    const onSortChange = vi.fn();
    renderBrowse({ sort: "newest", onSortChange });
    const select = screen.getByLabelText("Sort by");

    expect(select).toHaveValue("newest");
    expect(
      within(select)
        .getAllByRole("option")
        .map((option) => option.textContent),
    ).toEqual(["Name A–Z", "Price low to high", "Price high to low", "Newest"]);
    fireEvent.change(select, { target: { value: "price_asc" } });
    expect(onSortChange).toHaveBeenCalledWith("price_asc");
  });

  it("explains a category with no Products and clears the filters", () => {
    const onClearFilters = vi.fn();
    renderBrowse({ products: [], total: 0, category: "Bags", searchable: true, onClearFilters });

    expect(screen.getByText("No Products match these filters.")).toBeInTheDocument();
    screen.getByRole("button", { name: "Clear filters" }).click();
    expect(onClearFilters).toHaveBeenCalledTimes(1);
  });

  it("announces loading without cards", () => {
    renderBrowse({ isPending: true, products: [] });

    expect(screen.getByRole("status")).toHaveTextContent("Loading Products...");
    expect(screen.queryAllByRole("listitem")).toHaveLength(0);
  });

  it("shows an alert and a retry control on error", () => {
    const onRetry = vi.fn();
    renderBrowse({ error: "Could not load Products.", onRetry, products: [] });

    expect(screen.getByRole("alert")).toHaveTextContent("Could not load Products.");
    screen.getByRole("button", { name: "Retry Products" }).click();
    expect(onRetry).toHaveBeenCalledTimes(1);
  });

  it("shows stock badges and disables Add for a sold-out Product", () => {
    renderBrowse({
      products: [
        { ...products[0], stock: 0 },
        { ...products[1], stock: 3 },
        { ...products[1], id: "33333333-3333-3333-3333-333333333333", name: "Plenty", stock: 40 },
      ],
    });

    expect(screen.getByText("Sold out", { selector: "span" })).toBeInTheDocument();
    expect(screen.getByText("3 left")).toBeInTheDocument();
    expect(screen.getByText("In stock")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Sold out: Arc Table Lamp" })).toBeDisabled();
    expect(screen.getByRole("button", { name: "Add to Cart: Terra Vessel" })).toBeEnabled();
  });
});
