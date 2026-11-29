import { afterEach, describe, expect, it, vi } from "vitest";
import { applyDiscountCode, CartApiError, getCart, removeDiscountCode } from "./cartApi";

afterEach(() => vi.unstubAllGlobals());

function reply(status: number, body: unknown) {
  vi.stubGlobal(
    "fetch",
    vi.fn().mockResolvedValue(
      new Response(JSON.stringify(body), {
        status,
        headers: { "Content-Type": "application/json" },
      }),
    ),
  );
}

const withDiscount = {
  items: [],
  subtotal: 60,
  discountCode: "WELCOME10",
  discount: 6,
  discountProblem: null,
  total: 54,
  revision: 3,
};

describe("discount calls", () => {
  it("applies a code with PUT and accepts the extended Cart", async () => {
    reply(200, withDiscount);

    const cart = await applyDiscountCode("WELCOME10");

    expect(cart.discount).toBe(6);
    const [path, init] = vi.mocked(fetch).mock.calls[0];
    expect(path).toBe("/api/cart/discount");
    expect(init?.method).toBe("PUT");
    expect(init?.body).toBe('{"code":"WELCOME10"}');
  });

  it("removes a code with DELETE", async () => {
    reply(200, { items: [], total: 0, revision: 4 });

    await removeDiscountCode();

    expect(vi.mocked(fetch).mock.calls[0][1]?.method).toBe("DELETE");
  });

  it.each(["discount-unknown", "discount-inactive", "discount-expired", "discount-used-up"])(
    "maps a 400 %s to its own error kind",
    async (code) => {
      reply(400, { code });

      await expect(applyDiscountCode("X")).rejects.toMatchObject({ kind: code });
    },
  );

  it("treats a 400 without a discount code as a bad request", async () => {
    reply(400, {});

    await expect(applyDiscountCode("X")).rejects.toBeInstanceOf(CartApiError);
    await expect(applyDiscountCode("X")).rejects.toMatchObject({ kind: "bad-request" });
  });

  it("rejects a Cart with an unknown extra field or a malformed discount", async () => {
    reply(200, { ...withDiscount, surprise: true });
    await expect(getCart()).rejects.toMatchObject({ kind: "invalid-response" });

    reply(200, { ...withDiscount, discount: "6" });
    await expect(getCart()).rejects.toMatchObject({ kind: "invalid-response" });

    reply(200, { ...withDiscount, discountProblem: "nonsense" });
    await expect(getCart()).rejects.toMatchObject({ kind: "invalid-response" });
  });
});
