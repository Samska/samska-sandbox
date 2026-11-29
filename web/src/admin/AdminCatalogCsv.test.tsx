import { fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import App from "../App";
import { AuthProvider } from "../auth/AuthContext";

const admin = { id: "1", email: "admin@example.test", displayName: "Admin", role: "ADMIN" };
const row = (line: number, result: string, message = "") => ({
  line,
  number: "0101",
  name: "Canvas Tote",
  category: "Bags",
  price: "29.90",
  stock: "12",
  result,
  message,
});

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

function open(handler: (path: string, init?: RequestInit) => Response | undefined) {
  const calls: { path: string; method: string; body?: string; type?: string }[] = [];
  vi.stubGlobal(
    "fetch",
    vi.fn((input: RequestInfo | URL, init?: RequestInit) => {
      const path = String(input);
      calls.push({
        path,
        method: init?.method ?? "GET",
        body: init?.body as string | undefined,
        type: new Headers(init?.headers).get("Content-Type") ?? undefined,
      });
      const custom = handler(path, init);
      if (custom !== undefined) return Promise.resolve(custom);
      if (path === "/api/auth/me") return Promise.resolve(json(200, admin));
      return Promise.resolve(json(404, {}));
    }),
  );
  window.history.replaceState({}, "", "/admin/catalog-csv");
  render(
    <AuthProvider>
      <App />
    </AuthProvider>,
  );
  return calls;
}

function choose(content: string) {
  const input = document.querySelector<HTMLInputElement>('input[type="file"]');
  const file = new File([content], "products.csv", { type: "text/csv" });
  fireEvent.change(input as HTMLInputElement, { target: { files: [file] } });
}

describe("Admin catalog CSV", () => {
  it("shows a preview with a result per line and imports only after the confirmation", async () => {
    const calls = open((path) => {
      if (path === "/api/admin/catalog/import/preview") {
        return json(200, {
          rows: [row(2, "UPDATE"), row(3, "NEW"), row(4, "UNCHANGED")],
          created: 1,
          updated: 1,
          unchanged: 1,
          errors: 0,
        });
      }
      if (path === "/api/admin/catalog/import")
        return json(200, { created: 1, updated: 1, unchanged: 1 });
      return undefined;
    });
    await screen.findByRole("heading", { name: "Catalog CSV", level: 1 });

    choose("number,name\n");

    const table = await screen.findByRole("table");
    expect(within(table).getAllByRole("row")).toHaveLength(4);
    expect(screen.getByText(/Preview: 1 update, 1 new, 1 unchanged/)).toBeInTheDocument();
    expect(calls.some((call) => call.path === "/api/admin/catalog/import")).toBe(false);

    fireEvent.click(screen.getByRole("button", { name: "Confirm import" }));

    expect(
      await screen.findByText(/Import applied: 1 updated, 1 created, 1 unchanged/),
    ).toBeInTheDocument();
    const apply = calls.find((call) => call.path === "/api/admin/catalog/import");
    expect(apply?.method).toBe("POST");
    expect(apply?.type).toBe("text/csv");
    expect(apply?.body).toBe("number,name\n");
  });

  it("blocks the confirmation when any row has an error and says why", async () => {
    open((path) =>
      path === "/api/admin/catalog/import/preview"
        ? json(200, {
            rows: [row(2, "UPDATE"), row(3, "ERROR", "Unknown category")],
            created: 0,
            updated: 1,
            unchanged: 0,
            errors: 1,
          })
        : undefined,
    );
    await screen.findByRole("heading", { name: "Catalog CSV", level: 1 });

    choose("x");

    expect(await screen.findByText("Unknown category")).toBeInTheDocument();
    expect(screen.getByText(/1 row has errors. Nothing was imported./)).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Confirm import" })).toBeDisabled();
  });

  it("explains an unreadable file and returns to the start", async () => {
    open((path) =>
      path === "/api/admin/catalog/import/preview"
        ? json(400, { code: "invalid-file", message: "The file has more than 500 rows" })
        : undefined,
    );
    await screen.findByRole("heading", { name: "Catalog CSV", level: 1 });

    choose("x");

    expect(await screen.findByText("The file has more than 500 rows")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Export CSV" })).toBeInTheDocument();
  });

  it("downloads the export as a file", async () => {
    const created = vi.fn(() => "blob:csv");
    vi.stubGlobal(
      "URL",
      Object.assign(URL, { createObjectURL: created, revokeObjectURL: vi.fn() }),
    );
    open((path) =>
      path === "/api/admin/catalog/export"
        ? new Response("number,name\r\n", { status: 200, headers: { "Content-Type": "text/csv" } })
        : undefined,
    );
    await screen.findByRole("heading", { name: "Catalog CSV", level: 1 });

    fireEvent.click(screen.getByRole("button", { name: "Export CSV" }));

    await waitFor(() => expect(created).toHaveBeenCalledTimes(1));
  });
});
