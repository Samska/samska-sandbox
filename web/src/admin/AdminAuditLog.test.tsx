import { fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import App from "../App";
import { AuthProvider } from "../auth/AuthContext";
import { pageOf } from "../test/pages";

const admin = { id: "1", email: "admin@example.test", displayName: "Admin", role: "ADMIN" };
const entry = (id: number, kind: string, target: string, summary: string) => ({
  id,
  occurredAt: "2026-11-28T21:41:00Z",
  kind,
  target,
  summary,
  actor: "Samuel",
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

function open(handler: (path: string) => Response | undefined) {
  const paths: string[] = [];
  vi.stubGlobal(
    "fetch",
    vi.fn((input: RequestInfo | URL) => {
      const path = String(input);
      paths.push(path);
      const custom = handler(path);
      if (custom !== undefined) return Promise.resolve(custom);
      if (path === "/api/auth/me") return Promise.resolve(json(200, admin));
      return Promise.resolve(json(404, {}));
    }),
  );
  window.history.replaceState({}, "", "/admin/audit-log");
  render(
    <AuthProvider>
      <App />
    </AuthProvider>,
  );
  return paths;
}

describe("Admin audit log", () => {
  it("lists entries newest first with who and when, and has no way to change them", async () => {
    open((path) =>
      path.startsWith("/api/admin/audit-log")
        ? json(
            200,
            pageOf([
              entry(2, "ORDER", "Order SK-000129", "Status Placed → Packed"),
              entry(1, "CODE", "Code WELCOME10", "Created 10% · limit 20"),
            ]),
          )
        : undefined,
    );

    const list = await screen.findByRole("list", { name: "Audit entries" });
    const items = within(list).getAllByRole("listitem");

    expect(items[0]).toHaveTextContent("Order SK-000129");
    expect(items[0]).toHaveTextContent("Status Placed → Packed");
    expect(items[0]).toHaveTextContent("Samuel");
    expect(within(list).queryByRole("button")).not.toBeInTheDocument();
    expect(document.title).toBe("Audit log · Samska Store");
  });

  it("asks the server for one kind when a filter is chosen", async () => {
    const paths = open((path) =>
      path.startsWith("/api/admin/audit-log") ? json(200, pageOf([])) : undefined,
    );
    await screen.findByText("No entries yet.");

    fireEvent.click(screen.getByRole("button", { name: "Products" }));

    await waitFor(() => expect(paths).toContain("/api/admin/audit-log?kind=PRODUCT"));
    expect(screen.getByRole("button", { name: "Products" })).toHaveAttribute(
      "aria-pressed",
      "true",
    );
  });

  it("says when the account cannot read the log", async () => {
    open((path) => (path.startsWith("/api/admin/audit-log") ? json(403, {}) : undefined));

    expect(await screen.findByText("Your account cannot read the audit log.")).toBeInTheDocument();
  });
});
