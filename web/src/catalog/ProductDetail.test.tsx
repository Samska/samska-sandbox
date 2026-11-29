import { fireEvent, render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import ProductDetail from "./ProductDetail";
import type { ProductResponse } from "./catalogApi";

const product: ProductResponse = {
  id: "p1",
  name: "Canvas Tote",
  description: "A tote.",
  price: 12.5,
  mediaKey: null,
  uploadedMediaId: "a",
  imageIds: ["a", "b", "c"],
  stock: 9,
};

function show(item: ProductResponse) {
  return render(
    <ProductDetail
      product={item}
      isCartPending={false}
      onBack={vi.fn()}
      onAdd={vi.fn()}
      cartTrigger={null}
    />,
  );
}

describe("Product detail gallery", () => {
  it("shows thumbnails for several images and swaps the main picture on click", () => {
    const { container } = show(product);

    const group = screen.getByRole("group", { name: "Product images" });
    const thumbs = group.querySelectorAll("button");
    expect(thumbs).toHaveLength(3);
    expect(thumbs[0]).toHaveAttribute("aria-pressed", "true");
    const main = () =>
      container.querySelector("section > div:nth-of-type(2) img") as HTMLImageElement;
    expect(main().getAttribute("src")).toBe("/api/products/p1/media/a");

    fireEvent.click(screen.getByRole("button", { name: "Show image 3 of 3" }));

    expect(screen.getByRole("button", { name: "Show image 3 of 3" })).toHaveAttribute(
      "aria-pressed",
      "true",
    );
    expect(main().getAttribute("src")).toBe("/api/products/p1/media/c");
  });

  it("shows no gallery controls for one image or none", () => {
    const { unmount } = show({ ...product, imageIds: ["a"] });
    expect(screen.queryByRole("group", { name: "Product images" })).not.toBeInTheDocument();
    unmount();

    show({ ...product, uploadedMediaId: null, imageIds: [] });
    expect(screen.queryByRole("group", { name: "Product images" })).not.toBeInTheDocument();
  });
});
