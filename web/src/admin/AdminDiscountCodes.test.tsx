import { fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import App from "../App";
import { AuthProvider } from "../auth/AuthContext";

const admin = { id: "1", email: "admin@example.test", displayName: "Admin", role: "ADMIN" };
const welcome = {
  code: "WELCOME10",
  kind: "PERCENT",
  value: 10,
  expiresOn: "2099-12-31",
  usageLimit: 20,
  used: 3,
  active: true,
};
const flat = {
  ...welcome,
  code: "FLAT5",
  kind: "FIXED",
  value: 5,
  expiresOn: null,
  usageLimit: null,
  used: 0,
};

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
  const calls: { path: string; method: string; body?: string }[] = [];
  vi.stubGlobal(
    "fetch",
    vi.fn((input: RequestInfo | URL, init?: RequestInit) => {
      const path = String(input);
      calls.push({ path, method: init?.method ?? "GET", body: init?.body as string | undefined });
      const custom = handler(path, init);
      if (custom !== undefined) return Promise.resolve(custom);
      if (path === "/api/auth/me") return Promise.resolve(json(200, admin));
      return Promise.resolve(json(404, {}));
    }),
  );
  window.history.replaceState({}, "", "/admin/discount-codes");
  render(
    <AuthProvider>
      <App />
    </AuthProvider>,
  );
  return calls;
}

describe("Admin discount codes", () => {
  it("lists codes with their use, expiry and status", async () => {
    open((path) => (path === "/api/admin/discount-codes" ? json(200, [welcome, flat]) : undefined));

    const list = await screen.findByRole("list", { name: "Discount codes" });
    const items = within(list).getAllByRole("listitem");

    expect(items[0]).toHaveTextContent("WELCOME10");
    expect(items[0]).toHaveTextContent("10% off · used 3 / 20 · expires 2099-12-31");
    expect(items[1]).toHaveTextContent("5.00 off · used 0 / ∞ · expires never");
    expect(document.title).toBe("Discount codes · Samska Store");
  });

  it("creates a code from the form and shows it in the list", async () => {
    const calls = open((path, init) => {
      if (path === "/api/admin/discount-codes" && init?.method === "POST") {
        return json(201, { ...welcome, code: "SPRING15", value: 15 });
      }
      if (path === "/api/admin/discount-codes") return json(200, [welcome]);
      return undefined;
    });
    await screen.findByText("WELCOME10");

    fireEvent.click(screen.getByRole("button", { name: "New code" }));
    fireEvent.change(screen.getByLabelText("Code"), { target: { value: "spring15" } });
    fireEvent.change(screen.getByLabelText("Value"), { target: { value: "15" } });
    fireEvent.click(screen.getByRole("button", { name: "Create code" }));

    await screen.findByText("SPRING15");
    const post = calls.find((call) => call.method === "POST");
    expect(JSON.parse(post?.body ?? "{}")).toMatchObject({
      code: "SPRING15",
      kind: "PERCENT",
      value: 15,
      expiresOn: null,
      usageLimit: null,
    });
  });

  it("validates the form before sending and explains a duplicate", async () => {
    const calls = open((path, init) => {
      if (path === "/api/admin/discount-codes" && init?.method === "POST") {
        return json(409, { code: "code-exists" });
      }
      if (path === "/api/admin/discount-codes") return json(200, [welcome]);
      return undefined;
    });
    await screen.findByText("WELCOME10");
    fireEvent.click(screen.getByRole("button", { name: "New code" }));

    fireEvent.click(screen.getByRole("button", { name: "Create code" }));
    expect(screen.getAllByRole("alert").length).toBeGreaterThanOrEqual(2);
    expect(calls.some((call) => call.method === "POST")).toBe(false);

    fireEvent.change(screen.getByLabelText("Code"), { target: { value: "welcome10" } });
    fireEvent.change(screen.getByLabelText("Value"), { target: { value: "10" } });
    fireEvent.click(screen.getByRole("button", { name: "Create code" }));

    await waitFor(() => expect(screen.getByText("This code already exists.")).toBeInTheDocument());
    expect(screen.getByLabelText("Code")).toHaveAttribute("aria-invalid", "true");
  });

  it("deactivates a code with the whole definition and reflects the answer", async () => {
    const calls = open((path, init) => {
      if (path === "/api/admin/discount-codes/WELCOME10" && init?.method === "PUT") {
        return json(200, { ...welcome, active: false });
      }
      if (path === "/api/admin/discount-codes") return json(200, [welcome]);
      return undefined;
    });
    await screen.findByText("WELCOME10");

    fireEvent.click(screen.getByRole("button", { name: "Deactivate WELCOME10" }));

    await screen.findByRole("button", { name: "Activate WELCOME10" });
    const put = calls.find((call) => call.method === "PUT");
    expect(JSON.parse(put?.body ?? "{}")).toMatchObject({
      code: "WELCOME10",
      active: false,
      value: 10,
    });
    expect(screen.getByText("WELCOME10 deactivated.")).toBeInTheDocument();
  });
});
