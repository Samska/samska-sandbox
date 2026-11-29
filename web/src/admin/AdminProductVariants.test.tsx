import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import AdminProductEdit from "./AdminProductEdit";
import type { ProductResponse } from "../catalog/catalogApi";

const id = "11111111-1111-1111-1111-111111111111";
const tee: ProductResponse = {
  id,
  name: "Field Tee",
  description: "A tee.",
  price: 20,
  mediaKey: null,
  uploadedMediaId: null,
  stock: 6,
  variants: [
    { id: "v1", size: "M", colour: "Signal", priceDelta: 0, price: 20, stock: 6, lowStock: false },
  ],
};

afterEach(() => {
  vi.unstubAllGlobals();
});

function stub(saved: ProductResponse = tee) {
  const puts: unknown[] = [];
  vi.stubGlobal(
    "fetch",
    vi.fn((input: RequestInfo | URL, options?: RequestInit) => {
      const method = options?.method ?? "GET";
      if (String(input) === `/api/products/${id}` && method === "PUT") {
        puts.push(JSON.parse(String(options?.body)));
        return Promise.resolve({ status: 200, json: async () => saved } as Response);
      }
      return Promise.resolve({ status: 200, json: async () => tee } as Response);
    }),
  );
  return puts;
}

describe("Admin Product variants", () => {
  it("shows the saved variants and saves added and edited rows with the Product", async () => {
    const puts = stub();
    render(<AdminProductEdit productId={id} />);

    expect(await screen.findByDisplayValue("Signal")).toBeInTheDocument();
    expect(screen.getByRole("heading", { name: "Variants" })).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "Add variant" }));
    const sizes = screen.getAllByLabelText("Size");
    const colours = screen.getAllByLabelText("Colour");
    fireEvent.change(sizes[1], { target: { value: "L" } });
    fireEvent.change(colours[1], { target: { value: "Navy" } });
    fireEvent.change(screen.getAllByLabelText("Price ±")[1], { target: { value: "2" } });
    fireEvent.change(screen.getAllByLabelText("Stock")[2], { target: { value: "3" } });
    fireEvent.click(screen.getByRole("button", { name: "Save changes" }));

    await waitFor(() => expect(puts).toHaveLength(1));
    expect((puts[0] as { variants: unknown[] }).variants).toEqual([
      { id: "v1", size: "M", colour: "Signal", stock: 6, priceDelta: 0 },
      { size: "L", colour: "Navy", stock: 3, priceDelta: 2 },
    ]);
  });

  it("explains an incomplete row and saves nothing until it is fixed", async () => {
    const puts = stub();
    render(<AdminProductEdit productId={id} />);
    await screen.findByDisplayValue("Signal");

    fireEvent.click(screen.getByRole("button", { name: "Add variant" }));
    fireEvent.change(screen.getAllByLabelText("Size")[1], { target: { value: "L" } });
    fireEvent.click(screen.getByRole("button", { name: "Save changes" }));

    expect(await screen.findByText("Each variant needs a colour.")).toBeInTheDocument();
    expect(screen.getAllByLabelText("Colour")[1]).toHaveFocus();
    expect(puts).toHaveLength(0);
  });

  it("removes a variant and sends the rest", async () => {
    const puts = stub();
    render(<AdminProductEdit productId={id} />);
    await screen.findByDisplayValue("Signal");

    fireEvent.click(screen.getByRole("button", { name: "Remove variant M Signal" }));
    fireEvent.click(screen.getByRole("button", { name: "Save changes" }));

    await waitFor(() => expect(puts).toHaveLength(1));
    expect((puts[0] as { variants: unknown[] }).variants).toEqual([]);
  });
});
