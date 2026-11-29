import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import type { ProductResponse } from "./catalogApi";
import StockBadge from "./StockBadge";

const product = (over: Partial<ProductResponse>): ProductResponse => ({
  id: "p1",
  name: "Mug",
  description: "Synthetic",
  price: 10,
  mediaKey: null,
  uploadedMediaId: null,
  ...over,
});

describe("StockBadge", () => {
  it("follows the server's low-stock flag, which comes from the Admin threshold", () => {
    const { rerender } = render(<StockBadge product={product({ stock: 12, lowStock: true })} />);
    expect(screen.getByText("12 left")).toBeInTheDocument();

    rerender(<StockBadge product={product({ stock: 3, lowStock: false })} />);
    expect(screen.getByText("In stock")).toBeInTheDocument();
  });

  it("falls back to five or fewer when the server sends no flag", () => {
    const { rerender } = render(<StockBadge product={product({ stock: 5 })} />);
    expect(screen.getByText("5 left")).toBeInTheDocument();

    rerender(<StockBadge product={product({ stock: 6 })} />);
    expect(screen.getByText("In stock")).toBeInTheDocument();
  });

  it("shows sold out at zero and nothing without stock", () => {
    const { rerender, container } = render(<StockBadge product={product({ stock: 0 })} />);
    expect(screen.getByText("Sold out")).toBeInTheDocument();

    rerender(<StockBadge product={product({})} />);
    expect(container).toBeEmptyDOMElement();
  });
});
