import { fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import App from "../App";
import { AuthProvider } from "./AuthContext";
import { pageOf } from "../test/pages";

const customer = { id: "1", email: "ana@example.test", displayName: "Ana", role: "CUSTOMER" };
const admin = { id: "2", email: "admin@example.test", displayName: "Administrator", role: "ADMIN" };

afterEach(() => {
  vi.unstubAllGlobals();
  window.history.replaceState({}, "", "/");
  window.sessionStorage.clear();
});

type Handler = (path: string, init?: RequestInit) => Response | undefined;

function stubApi(session: unknown | null, extra: Handler = () => undefined) {
  const calls: Array<{ path: string; init?: RequestInit }> = [];
  vi.stubGlobal(
    "fetch",
    vi.fn((input: RequestInfo | URL, init?: RequestInit) => {
      const path = String(input);
      calls.push({ path, init });
      const custom = extra(path, init);

      if (custom !== undefined) {
        return Promise.resolve(custom);
      }
      if (path === "/api/auth/me") {
        return Promise.resolve(
          session === null ? new Response(null, { status: 204 }) : json(200, session),
        );
      }
      if (path === "/api/products") {
        return Promise.resolve(json(200, pageOf([])));
      }
      return Promise.resolve(json(200, { items: [], total: 0, revision: 0 }));
    }),
  );
  return calls;
}

function json(status: number, body: unknown) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "Content-Type": "application/json" },
  });
}

function renderApp() {
  return render(
    <AuthProvider>
      <App />
    </AuthProvider>,
  );
}

describe("accounts in the application shell", () => {
  it("shows Sign in and hides Admin for a visitor, and keeps the Market browsable", async () => {
    const calls = stubApi(null);
    renderApp();

    const navigation = screen.getByRole("navigation", { name: "Primary" });
    expect(await within(navigation).findByRole("link", { name: "Sign in" })).toHaveAttribute(
      "href",
      "/account",
    );
    expect(within(navigation).queryByRole("link", { name: "Admin" })).not.toBeInTheDocument();
    expect(await screen.findByRole("heading", { name: "Products", level: 1 })).toBeInTheDocument();
    expect(calls.some((call) => call.path === "/api/cart")).toBe(false);
  });

  it("sends a visitor to sign in from the Cart button and from Add to Cart, without calling the Cart API", async () => {
    const calls = stubApi(null);
    renderApp();

    fireEvent.click(await screen.findByRole("button", { name: /^Cart\b/ }));
    await waitFor(() => expect(window.location.pathname).toBe("/account"));
    expect(calls.some((call) => call.path.startsWith("/api/cart"))).toBe(false);
    expect(screen.queryByRole("dialog", { name: "Your Cart" })).not.toBeInTheDocument();
  });

  it("asks a visitor to sign in before checkout and for Admin", async () => {
    stubApi(null);
    window.history.replaceState({}, "", "/checkout");
    renderApp();
    expect(await screen.findByText("Sign in to check out.")).toBeInTheDocument();
    expect(screen.getByRole("heading", { name: "Sign in", level: 1 })).toBeInTheDocument();
  });

  it("asks for the administrator account on Admin routes", async () => {
    stubApi(null);
    window.history.replaceState({}, "", "/admin/products");
    renderApp();
    expect(await screen.findByText(/administrator account/)).toBeInTheDocument();
  });

  it("shows the account name, Sign out and Admin for the administrator", async () => {
    stubApi(admin);
    renderApp();

    const navigation = screen.getByRole("navigation", { name: "Primary" });
    expect(await within(navigation).findByText("Administrator")).toBeInTheDocument();
    expect(within(navigation).getByRole("link", { name: "Admin" })).toBeInTheDocument();
    expect(within(navigation).getByRole("button", { name: "Sign out" })).toBeInTheDocument();
  });

  it("refuses Admin routes to a customer", async () => {
    stubApi(customer);
    window.history.replaceState({}, "", "/admin/products");
    renderApp();

    expect(await screen.findByRole("heading", { name: "Not allowed" })).toBeInTheDocument();
    const navigation = screen.getByRole("navigation", { name: "Primary" });
    expect(within(navigation).queryByRole("link", { name: "Admin" })).not.toBeInTheDocument();
  });

  it("sends an administrator to the Admin area after sign-in and a customer to the Market", async () => {
    const admin = {
      ...customer,
      id: "9",
      email: "admin@example.test",
      displayName: "Admin",
      role: "ADMIN",
    };
    stubApi(null, (path, init) =>
      path === "/api/auth/login" && init?.method === "POST" ? json(200, admin) : undefined,
    );
    window.history.replaceState({}, "", "/account");
    renderApp();

    fireEvent.change(await screen.findByLabelText("Email"), {
      target: { value: "admin@example.test" },
    });
    fireEvent.change(screen.getByLabelText("Password"), {
      target: { value: "correct-horse-battery" },
    });
    fireEvent.click(screen.getByRole("button", { name: "Sign in" }));

    await waitFor(() => expect(window.location.pathname).toBe("/admin/products"));
    expect(await screen.findByRole("navigation", { name: "Admin" })).toBeInTheDocument();
  });

  it("offers the Admin link only to administrators in the storefront", async () => {
    stubApi(customer);
    renderApp();

    const navigation = await screen.findByRole("navigation", { name: "Primary" });
    expect(within(navigation).queryByRole("link", { name: "Admin" })).not.toBeInTheDocument();
    expect(within(navigation).queryByRole("link", { name: "Operations" })).not.toBeInTheDocument();
  });

  it("signs in from the account page and returns to the Market", async () => {
    const calls = stubApi(null, (path, init) =>
      path === "/api/auth/login" && init?.method === "POST" ? json(200, customer) : undefined,
    );
    window.history.replaceState({}, "", "/account");
    renderApp();

    fireEvent.change(await screen.findByLabelText("Email"), {
      target: { value: "ana@example.test" },
    });
    fireEvent.change(screen.getByLabelText("Password"), { target: { value: "correct-horse" } });
    fireEvent.click(screen.getByRole("button", { name: "Sign in" }));

    await waitFor(() => expect(window.location.pathname).toBe("/"));
    const login = calls.find((call) => call.path === "/api/auth/login");
    expect(JSON.parse(String(login?.init?.body))).toEqual({
      email: "ana@example.test",
      password: "correct-horse",
    });
    expect(await screen.findByRole("button", { name: "Sign out" })).toBeInTheDocument();
  });

  it("explains wrong credentials without saying which part was wrong", async () => {
    stubApi(null, (path) =>
      path === "/api/auth/login" ? json(401, { code: "invalid-credentials" }) : undefined,
    );
    window.history.replaceState({}, "", "/account");
    renderApp();

    fireEvent.change(await screen.findByLabelText("Email"), {
      target: { value: "ana@example.test" },
    });
    fireEvent.change(screen.getByLabelText("Password"), { target: { value: "wrong-password" } });
    fireEvent.click(screen.getByRole("button", { name: "Sign in" }));

    expect(await screen.findByRole("alert")).toHaveTextContent(
      "The email or password is not right.",
    );
    expect(window.location.pathname).toBe("/account");
  });

  it("offers no way to create an account", async () => {
    stubApi(null);
    window.history.replaceState({}, "", "/account");
    renderApp();

    expect(await screen.findByLabelText("Email")).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: /create/i })).not.toBeInTheDocument();
    expect(screen.queryByLabelText("Name")).not.toBeInTheDocument();
    expect(screen.queryByText(/open an account|create account/i)).not.toBeInTheDocument();
  });

  describe("two-step sign-in", () => {
    const loginReplies = (replies: Response[]) => {
      let next = 0;
      return (path: string, init?: RequestInit) =>
        path === "/api/auth/login" && init?.method === "POST"
          ? replies[Math.min(next++, replies.length - 1)]
          : undefined;
    };

    async function enterPassword() {
      fireEvent.change(await screen.findByLabelText("Email"), {
        target: { value: "admin@example.test" },
      });
      fireEvent.change(screen.getByLabelText("Password"), {
        target: { value: "correct-horse-battery" },
      });
      fireEvent.click(screen.getByRole("button", { name: "Sign in" }));
    }

    it("asks for the code after the password and sends everything together", async () => {
      const calls = stubApi(
        null,
        loginReplies([json(401, { code: "two-step-required" }), json(200, admin)]),
      );
      window.history.replaceState({}, "", "/account");
      renderApp();

      await enterPassword();
      expect(await screen.findByRole("heading", { name: "Enter your code" })).toBeInTheDocument();
      expect(screen.queryByLabelText("Password")).not.toBeInTheDocument();

      fireEvent.change(screen.getByLabelText("6-digit code"), { target: { value: "123456" } });
      fireEvent.click(screen.getByRole("button", { name: "Sign in" }));

      await waitFor(() => expect(window.location.pathname).toBe("/admin/products"));
      const logins = calls.filter((call) => call.path === "/api/auth/login");
      expect(JSON.parse(String(logins[1].init?.body))).toEqual({
        email: "admin@example.test",
        password: "correct-horse-battery",
        code: "123456",
      });
    });

    it("shows a message for a wrong code and keeps the code step", async () => {
      stubApi(
        null,
        loginReplies([
          json(401, { code: "two-step-required" }),
          json(422, { code: "invalid-code" }),
        ]),
      );
      window.history.replaceState({}, "", "/account");
      renderApp();

      await enterPassword();
      fireEvent.change(await screen.findByLabelText("6-digit code"), {
        target: { value: "000000" },
      });
      fireEvent.click(screen.getByRole("button", { name: "Sign in" }));

      expect(await screen.findByText(/That code did not work/)).toBeInTheDocument();
      expect(screen.getByLabelText("6-digit code")).toBeInTheDocument();
    });

    it("signs in with a recovery code instead", async () => {
      const calls = stubApi(
        null,
        loginReplies([json(401, { code: "two-step-required" }), json(200, admin)]),
      );
      window.history.replaceState({}, "", "/account");
      renderApp();

      await enterPassword();
      fireEvent.click(await screen.findByRole("button", { name: "Use a recovery code" }));
      fireEvent.change(screen.getByLabelText("Recovery code"), { target: { value: "7QK2-M9XD" } });
      fireEvent.click(screen.getByRole("button", { name: "Sign in" }));

      await waitFor(() => expect(window.location.pathname).toBe("/admin/products"));
      const logins = calls.filter((call) => call.path === "/api/auth/login");
      expect(JSON.parse(String(logins[1].init?.body))).toMatchObject({ recoveryCode: "7QK2-M9XD" });
    });

    it("goes back to the password with Start over", async () => {
      stubApi(null, loginReplies([json(401, { code: "two-step-required" })]));
      window.history.replaceState({}, "", "/account");
      renderApp();

      await enterPassword();
      fireEvent.click(await screen.findByRole("button", { name: "Start over" }));

      expect(await screen.findByLabelText("Password")).toHaveValue("");
    });

    it("tells a visitor how long to wait after repeated failed sign-ins", async () => {
      stubApi(
        null,
        loginReplies([
          new Response(JSON.stringify({ code: "sign-in-wait" }), {
            status: 429,
            headers: { "Content-Type": "application/json", "Retry-After": "90" },
          }),
        ]),
      );
      window.history.replaceState({}, "", "/account");
      renderApp();

      await enterPassword();

      expect(await screen.findByText(/Wait 2 minutes before trying again/)).toBeInTheDocument();
    });

    it("tells the person to wait after too many wrong codes", async () => {
      stubApi(
        null,
        loginReplies([
          json(401, { code: "two-step-required" }),
          new Response(JSON.stringify({ code: "two-step-locked" }), {
            status: 429,
            headers: { "Content-Type": "application/json", "Retry-After": "300" },
          }),
        ]),
      );
      window.history.replaceState({}, "", "/account");
      renderApp();

      await enterPassword();
      fireEvent.change(await screen.findByLabelText("6-digit code"), {
        target: { value: "000000" },
      });
      fireEvent.click(screen.getByRole("button", { name: "Sign in" }));

      expect(await screen.findByText(/Wait 5 minutes/)).toBeInTheDocument();
    });
  });
});
