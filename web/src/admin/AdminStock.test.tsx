import { fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import App from "../App";
import { AuthProvider } from "../auth/AuthContext";
import { pageOf } from "../test/pages";

const admin = { id: "1", email: "admin@example.test", displayName: "Admin", role: "ADMIN" };

afterEach(() => {
  vi.unstubAllGlobals();
  window.history.replaceState({}, "", "/");
});

function json(status: number, body: unknown) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "Content-Type": "application/json" },
  });
}

const product = (id: string, name: string, stock: number, lowStock = false) => ({
  id,
  name,
  description: "Synthetic",
  price: 10,
  mediaKey: null,
  uploadedMediaId: null,
  stock,
  category: null,
  lowStock,
});

const products = [
  product("p1", "Canvas Tote", 40),
  product("p2", "Pour-Over Set", 3, true),
  product("p3", "Mug", 0),
];

const movement = (id: number, delta: number, stockAfter: number, reason: string) => ({
  id,
  delta,
  stockAfter,
  reason,
  actor: "Admin",
  createdAt: "2026-11-28T20:12:00Z",
});

function open(
  handler: (path: string, init?: RequestInit) => Response | undefined = () => undefined,
) {
  const calls: { path: string; method: string; body?: string }[] = [];
  vi.stubGlobal(
    "fetch",
    vi.fn((input: RequestInfo | URL, init?: RequestInit) => {
      const path = String(input);
      calls.push({ path, method: init?.method ?? "GET", body: init?.body as string | undefined });
      const custom = handler(path, init);
      if (custom !== undefined) return Promise.resolve(custom);
      if (path === "/api/auth/me") return Promise.resolve(json(200, admin));
      if (path.startsWith("/api/products"))
        return Promise.resolve(json(200, pageOf(products, { size: 50 })));
      if (path === "/api/admin/stock/settings") {
        return Promise.resolve(json(200, { lowStockThreshold: 5 }));
      }
      if (path.startsWith("/api/admin/stock/p2/history")) {
        return Promise.resolve(
          json(
            200,
            pageOf(
              [movement(2, 10, 13, "Restock from workshop"), movement(1, 3, 3, "Sample catalog")],
              {
                size: 10,
              },
            ),
          ),
        );
      }
      return Promise.resolve(json(404, {}));
    }),
  );
  window.history.replaceState({}, "", "/admin/stock");
  render(
    <AuthProvider>
      <App />
    </AuthProvider>,
  );
  return calls;
}

describe("Admin stock", () => {
  it("lists the lowest stock first with a tag for sold out, low and fine", async () => {
    open();

    expect(await screen.findByRole("heading", { name: "Stock", level: 1 })).toBeInTheDocument();
    expect(document.title).toBe("Admin stock · Samska Store");
    const rows = within(
      await screen.findByRole("list", { name: "Products by stock" }),
    ).getAllByRole("listitem");
    expect(rows.map((row) => within(row).getByRole("heading").textContent)).toEqual([
      "Mug",
      "Pour-Over Set",
      "Canvas Tote",
    ]);
    expect(within(rows[0]).getByText("Sold out")).toBeInTheDocument();
    expect(within(rows[1]).getByText("Low")).toBeInTheDocument();
    expect(within(rows[2]).getByText("OK")).toBeInTheDocument();
    const navigation = screen.getByRole("navigation", { name: "Admin" });
    expect(within(navigation).getByRole("link", { name: "Stock" })).toHaveAttribute(
      "aria-current",
      "page",
    );
  });

  it("previews the new stock and refuses an empty reason or a negative result", async () => {
    const calls = open();
    fireEvent.click(await screen.findByRole("button", { name: "Adjust stock for Pour-Over Set" }));

    const dialog = await screen.findByRole("dialog", { name: /Adjust stock/ });
    expect(within(dialog).getByLabelText("Action")).toHaveFocus();
    fireEvent.change(within(dialog).getByLabelText("Quantity"), { target: { value: "10" } });
    expect(within(dialog).getByTestId("new-stock")).toHaveTextContent("13");

    fireEvent.click(within(dialog).getByRole("button", { name: "Save adjustment" }));
    expect(await within(dialog).findByText("A reason is required.")).toBeInTheDocument();

    fireEvent.change(within(dialog).getByLabelText("Action"), { target: { value: "REMOVE" } });
    expect(within(dialog).getByTestId("new-stock")).toHaveTextContent("—");
    fireEvent.change(within(dialog).getByLabelText("Reason (required)"), {
      target: { value: "Oops" },
    });
    fireEvent.click(within(dialog).getByRole("button", { name: "Save adjustment" }));
    expect(
      await within(dialog).findByText(/keeps the stock between 0 and 100000/),
    ).toBeInTheDocument();
    expect(calls.some((call) => call.method === "POST")).toBe(false);
  });

  it("saves an adjustment, updates the row and shows what was saved", async () => {
    const calls = open((path, init) =>
      path === "/api/admin/stock/p2/adjustments" && init?.method === "POST"
        ? json(200, movement(3, 10, 13, "Restock from workshop"))
        : undefined,
    );
    fireEvent.click(await screen.findByRole("button", { name: "Adjust stock for Pour-Over Set" }));
    const dialog = await screen.findByRole("dialog", { name: /Adjust stock/ });
    fireEvent.change(within(dialog).getByLabelText("Quantity"), { target: { value: "10" } });
    fireEvent.change(within(dialog).getByLabelText("Reason (required)"), {
      target: { value: "  Restock from workshop " },
    });
    fireEvent.click(within(dialog).getByRole("button", { name: "Save adjustment" }));

    expect(await screen.findByText(/Stock saved\. Pour-Over Set: \+10/)).toBeInTheDocument();
    expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
    const post = calls.find((call) => call.method === "POST");
    expect(JSON.parse(post?.body ?? "{}")).toEqual({
      action: "ADD",
      quantity: 10,
      reason: "Restock from workshop",
    });
    const row = screen.getByRole("heading", { name: "Pour-Over Set" }).closest("li") as HTMLElement;
    expect(within(row).getByText("13 units")).toBeInTheDocument();
    expect(within(row).getByText("OK")).toBeInTheDocument();
  });

  it("closes the dialog with Escape and gives focus back to the button", async () => {
    open();
    const opener = await screen.findByRole("button", { name: "Adjust stock for Mug" });
    opener.focus();
    fireEvent.click(opener);
    const dialog = await screen.findByRole("dialog");

    fireEvent.keyDown(dialog, { key: "Escape" });

    expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
    expect(opener).toHaveFocus();
  });

  it("shows a Product's history with who, why and the resulting stock", async () => {
    open();
    fireEvent.click(await screen.findByRole("button", { name: "Show history for Pour-Over Set" }));

    const heading = await screen.findByRole("heading", { name: "History · Pour-Over Set" });
    const section = heading.closest("section") as HTMLElement;
    const rows = await within(section).findAllByRole("listitem");
    expect(rows).toHaveLength(2);
    expect(within(rows[0]).getByText("+10")).toBeInTheDocument();
    expect(within(rows[0]).getByText(/Restock from workshop/)).toBeInTheDocument();
    expect(within(rows[0]).getByText(/Admin/)).toBeInTheDocument();
    expect(within(rows[0]).getByText("→ 13")).toBeInTheDocument();
  });

  it("saves the threshold and re-tags Products", async () => {
    const calls = open((path, init) =>
      path === "/api/admin/stock/settings" && init?.method === "PUT"
        ? json(200, { lowStockThreshold: 50 })
        : undefined,
    );
    const field = await screen.findByLabelText("Low-stock threshold");
    fireEvent.change(field, { target: { value: "-2" } });
    fireEvent.click(screen.getByRole("button", { name: "Save threshold" }));
    expect(await screen.findByText(/Enter a whole number from 0 to 1000/)).toBeInTheDocument();

    fireEvent.change(field, { target: { value: "50" } });
    fireEvent.click(screen.getByRole("button", { name: "Save threshold" }));

    expect(await screen.findByText(/Threshold saved/)).toBeInTheDocument();
    await waitFor(() => {
      const row = screen.getByRole("heading", { name: "Canvas Tote" }).closest("li") as HTMLElement;
      expect(within(row).getByText("Low")).toBeInTheDocument();
    });
    expect(calls.filter((call) => call.method === "PUT")).toHaveLength(1);
  });

  it("explains when the stock cannot be loaded", async () => {
    open((path) => (path === "/api/admin/stock/settings" ? json(500, {}) : undefined));

    expect(await screen.findByText(/Could not load the stock/)).toBeInTheDocument();
  });

  it("lists a Product with variants as one row per variant and adjusts the variant's own stock", async () => {
    const tee = {
      ...product("p9", "Field Tee", 9),
      variants: [
        {
          id: "v-m",
          size: "M",
          colour: "Signal",
          priceDelta: 0,
          price: 10,
          stock: 6,
          lowStock: false,
        },
        {
          id: "v-l",
          size: "L",
          colour: "Navy",
          priceDelta: 2,
          price: 12,
          stock: 3,
          lowStock: true,
        },
      ],
    };
    const calls = open((path, init) => {
      if (path.startsWith("/api/products")) return json(200, pageOf([tee], { size: 50 }));
      if (path === "/api/admin/stock/v-l/adjustments" && init?.method === "POST") {
        return json(200, movement(5, 4, 7, "Delivery"));
      }
      return undefined;
    });

    const list = await screen.findByRole("list", { name: "Products by stock" });
    const rows = within(list).getAllByRole("listitem");
    expect(rows.map((row) => within(row).getByRole("heading").textContent)).toEqual([
      "Field Tee · L / Navy",
      "Field Tee · M / Signal",
    ]);

    fireEvent.click(screen.getByRole("button", { name: "Adjust stock for Field Tee · L / Navy" }));
    const dialog = await screen.findByRole("dialog", { name: /Adjust stock/ });
    fireEvent.change(within(dialog).getByLabelText("Quantity"), { target: { value: "4" } });
    fireEvent.change(within(dialog).getByLabelText("Reason (required)"), {
      target: { value: "Delivery" },
    });
    fireEvent.click(within(dialog).getByRole("button", { name: "Save adjustment" }));

    await waitFor(() =>
      expect(
        calls.some(
          (call) => call.path === "/api/admin/stock/v-l/adjustments" && call.method === "POST",
        ),
      ).toBe(true),
    );
  });
});
