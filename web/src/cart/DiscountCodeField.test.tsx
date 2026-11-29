import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import CartPanel from "./Cart";
import DiscountCodeField from "./DiscountCodeField";
import type { CartResponse } from "./cartApi";

const line = {
  productId: "f84c1a1d-6d7a-4c07-b40f-3c5ca66ab612",
  name: "Canvas Tote",
  quantity: 2,
  unitPrice: 30,
  lineSubtotal: 60,
};
const plain: CartResponse = { items: [line], total: 60, revision: 1 };
const discounted: CartResponse = {
  items: [line],
  subtotal: 60,
  discountCode: "WELCOME10",
  discount: 6,
  discountProblem: null,
  total: 54,
  revision: 2,
};

function field(cart: CartResponse, onApply = vi.fn().mockResolvedValue(null), onRemove = vi.fn()) {
  render(
    <DiscountCodeField
      idPrefix="cart"
      cart={cart}
      disabled={false}
      onApply={onApply}
      onRemove={onRemove}
    />,
  );

  return { onApply, onRemove };
}

describe("DiscountCodeField", () => {
  it("sends the typed code and clears the field once it is applied", async () => {
    const { onApply } = field(plain);

    fireEvent.change(screen.getByLabelText("Discount code"), { target: { value: " welcome10 " } });
    fireEvent.click(screen.getByRole("button", { name: "Apply" }));

    await waitFor(() => expect(onApply).toHaveBeenCalledWith("welcome10"));
    await waitFor(() => expect(screen.getByLabelText("Discount code")).toHaveValue(""));
  });

  it("announces a refusal on the field and clears it when the visitor types again", async () => {
    field(plain, vi.fn().mockResolvedValue("This code does not exist."));

    fireEvent.change(screen.getByLabelText("Discount code"), { target: { value: "NOPE" } });
    fireEvent.click(screen.getByRole("button", { name: "Apply" }));

    const alert = await screen.findByRole("alert");
    expect(alert).toHaveTextContent("This code does not exist.");
    expect(screen.getByLabelText("Discount code")).toHaveAttribute("aria-invalid", "true");

    fireEvent.change(screen.getByLabelText("Discount code"), { target: { value: "NOPE2" } });
    expect(screen.queryByRole("alert")).not.toBeInTheDocument();
  });

  it("asks for a code instead of sending an empty one", () => {
    const { onApply } = field(plain);

    fireEvent.click(screen.getByRole("button", { name: "Apply" }));

    expect(screen.getByRole("alert")).toHaveTextContent("Enter a code.");
    expect(onApply).not.toHaveBeenCalled();
  });

  it("shows an applied code with a confirmation and lets it be removed", () => {
    const { onRemove } = field(discounted);

    expect(screen.getByTestId("applied-code")).toHaveTextContent("WELCOME10");
    expect(screen.getByRole("status")).toHaveTextContent("Code applied");
    fireEvent.click(screen.getByRole("button", { name: "Remove" }));

    expect(onRemove).toHaveBeenCalledTimes(1);
  });

  it("explains an applied code that stopped working", () => {
    field({ ...discounted, discount: 0, total: 60, discountProblem: "discount-expired" });

    expect(screen.getByRole("alert")).toHaveTextContent("This code has expired.");
  });
});

describe("Cart totals with a discount", () => {
  function panel(cart: CartResponse) {
    render(
      <CartPanel
        cart={cart}
        isPending={false}
        error={null}
        onRetry={vi.fn()}
        onUpdateQuantity={vi.fn()}
        onRemoveItem={vi.fn()}
        onApplyDiscount={vi.fn().mockResolvedValue(null)}
        onRemoveDiscount={vi.fn()}
      />,
    );
  }

  it("shows subtotal, discount and the server's total", () => {
    panel(discounted);

    expect(screen.getByText("Subtotal", { selector: "dt" }).parentElement).toHaveTextContent(
      "60.00",
    );
    expect(screen.getByText("Discount · WELCOME10").parentElement).toHaveTextContent("6.00");
    expect(screen.getByText("Total").parentElement).toHaveTextContent("54.00");
  });

  it("shows only the total, and the code field, when no code is applied", () => {
    panel(plain);

    expect(screen.queryByText("Subtotal", { selector: "dt" })).not.toBeInTheDocument();
    expect(screen.getByText("Total").parentElement).toHaveTextContent("60.00");
    expect(screen.getByLabelText("Discount code")).toBeInTheDocument();
  });
});
