import { afterEach, describe, expect, it, vi } from "vitest";
import { createOrder, getLastAddress, OrderApiError } from "./orderApi";
import { testAddress } from "../test/address";

const requestId = "aaaaaaaa-1111-1111-1111-111111111111";
const order = {
  orderId: "bbbbbbbb-2222-2222-2222-222222222222",
  orderNumber: "SK-000128",
  cartRevision: 1,
  items: [
    {
      productId: "cccccccc-3333-3333-3333-333333333333",
      name: "Canvas Tote",
      unitPrice: 12.5,
      quantity: 2,
      lineSubtotal: 25,
    },
  ],
  total: 25,
  shippingAddress: testAddress,
  note: null,
};

function response(status: number, body: unknown): Response {
  return { status, json: async () => body } as Response;
}

afterEach(() => vi.unstubAllGlobals());

describe("Order API adapter", () => {
  it("submits the request ID and the reviewed Cart revision", async () => {
    const fetchMock = vi.fn().mockResolvedValue(response(201, order));
    vi.stubGlobal("fetch", fetchMock);
    expect(await createOrder(requestId, 1, testAddress, "")).toEqual(order);
    expect(fetchMock).toHaveBeenCalledWith("/api/orders", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ requestId, cartRevision: 1, address: testAddress }),
    });
    fetchMock.mockResolvedValue(response(200, order));
    expect(await createOrder(requestId, 1, testAddress, "")).toEqual(order);
  });

  it("sends the trimmed note only when there is one", async () => {
    const fetchMock = vi.fn().mockResolvedValue(response(201, { ...order, note: "Ring twice." }));
    vi.stubGlobal("fetch", fetchMock);

    expect((await createOrder(requestId, 1, testAddress, "  Ring twice.  ")).note).toBe(
      "Ring twice.",
    );
    expect(JSON.parse(fetchMock.mock.calls[0][1].body as string)).toEqual({
      requestId,
      cartRevision: 1,
      address: testAddress,
      note: "Ring twice.",
    });
  });

  it("accepts an Order placed before addresses existed", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn().mockResolvedValue(response(200, { ...order, shippingAddress: null, note: null })),
    );

    expect((await createOrder(requestId, 1, testAddress, "")).shippingAddress).toBeNull();
  });

  it("reads the last address, and treats none or a failure as no address", async () => {
    const fetchMock = vi.fn().mockResolvedValue(response(200, testAddress));
    vi.stubGlobal("fetch", fetchMock);
    expect(await getLastAddress()).toEqual(testAddress);
    expect(fetchMock).toHaveBeenCalledWith("/api/orders/last-address", undefined);

    fetchMock.mockResolvedValue(response(204, undefined));
    expect(await getLastAddress()).toBeNull();
    fetchMock.mockResolvedValue(response(200, { fullName: "only a name" }));
    expect(await getLastAddress()).toBeNull();
    fetchMock.mockRejectedValue(new Error("offline"));
    expect(await getLastAddress()).toBeNull();
  });

  it("distinguishes refusals from uncertain responses", async () => {
    const fetchMock = vi.fn().mockResolvedValue(response(503, { code: "order-store-unavailable" }));
    vi.stubGlobal("fetch", fetchMock);
    await expect(createOrder(requestId, 1, testAddress, "")).rejects.toMatchObject({
      kind: "server",
    });
    fetchMock.mockResolvedValue(response(409, { code: "cart-changed" }));
    await expect(createOrder(requestId, 1, testAddress, "")).rejects.toMatchObject({
      kind: "cart-changed",
    });
    fetchMock.mockResolvedValue(response(409, { code: "out-of-stock" }));
    await expect(createOrder(requestId, 1, testAddress, "")).rejects.toMatchObject({
      kind: "out-of-stock",
    });
    fetchMock.mockResolvedValue(response(400, {}));
    await expect(createOrder(requestId, 1, testAddress, "")).rejects.toMatchObject({
      kind: "bad-request",
    });
    fetchMock.mockResolvedValue(response(201, { ...order, items: "not-lines" }));
    await expect(createOrder(requestId, 1, testAddress, "")).rejects.toMatchObject({
      kind: "invalid-response",
    });
    fetchMock.mockRejectedValue(new Error("lost response"));
    await expect(createOrder(requestId, 1, testAddress, "")).rejects.toEqual(
      new OrderApiError("network"),
    );
  });
});
