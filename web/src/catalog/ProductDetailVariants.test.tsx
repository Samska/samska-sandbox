import { fireEvent, render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import ProductDetail from "./ProductDetail";
import type { ProductResponse } from "./catalogApi";

const product: ProductResponse = {
  id: "p1",
  name: "Field Tee",
  description: "A tee.",
  price: 20,
  mediaKey: null,
  uploadedMediaId: null,
  stock: 9,
  lowStock: false,
  variants: [
    {
      id: "v-m-signal",
      size: "M",
      colour: "Signal",
      priceDelta: 0,
      price: 20,
      stock: 6,
      lowStock: false,
    },
    {
      id: "v-l-navy",
      size: "L",
      colour: "Navy",
      priceDelta: 2,
      price: 22,
      stock: 3,
      lowStock: true,
    },
    {
      id: "v-l-signal",
      size: "L",
      colour: "Signal",
      priceDelta: 2,
      price: 22,
      stock: 0,
      lowStock: false,
    },
  ],
};

function show(onAdd = vi.fn(() => Promise.resolve())) {
  render(
    <ProductDetail
      product={product}
      isCartPending={false}
      onBack={vi.fn()}
      onAdd={onAdd}
      cartTrigger={null}
    />,
  );
  return onAdd;
}

describe("Product detail variants", () => {
  it("asks for a size and a colour before adding and adds nothing without them", () => {
    const onAdd = show();

    fireEvent.click(screen.getByRole("button", { name: "Add to Cart: Field Tee" }));

    expect(screen.getByRole("alert")).toHaveTextContent("Choose a size and a colour.");
    fireEvent.click(screen.getByRole("button", { name: "M" }));
    fireEvent.click(screen.getByRole("button", { name: "Add to Cart: Field Tee" }));
    expect(screen.getByRole("alert")).toHaveTextContent("Choose a size and a colour.");
    expect(onAdd).not.toHaveBeenCalled();
  });

  it("adds the chosen variant and shows its price and stock", () => {
    const onAdd = show();

    fireEvent.click(screen.getByRole("button", { name: "L" }));
    fireEvent.click(screen.getByRole("button", { name: "Navy" }));

    expect(screen.getByText("$22.00")).toBeInTheDocument();
    expect(screen.getByText("3 left")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "L" })).toHaveAttribute("aria-pressed", "true");

    fireEvent.click(screen.getByRole("button", { name: "Add to Cart: Field Tee" }));

    expect(onAdd).toHaveBeenCalledWith(product, "v-l-navy");
    expect(screen.queryByRole("alert")).not.toBeInTheDocument();
  });

  it("disables an option nobody has in stock for the other choice, and says so", () => {
    show();

    fireEvent.click(screen.getByRole("button", { name: "L" }));

    expect(screen.getByRole("button", { name: "Signal – sold out" })).toBeDisabled();
    expect(screen.getByRole("button", { name: "Navy" })).toBeEnabled();
  });

  it("adds a Product without variants directly", () => {
    const onAdd = vi.fn(() => Promise.resolve());
    const plain: ProductResponse = { ...product, variants: [] };
    render(
      <ProductDetail
        product={plain}
        isCartPending={false}
        onBack={vi.fn()}
        onAdd={onAdd}
        cartTrigger={null}
      />,
    );

    fireEvent.click(screen.getByRole("button", { name: "Add to Cart: Field Tee" }));

    expect(onAdd).toHaveBeenCalledWith(plain);
    expect(screen.queryByRole("button", { name: "M" })).not.toBeInTheDocument();
  });
});
