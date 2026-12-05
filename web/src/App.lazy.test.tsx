import { render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import App from "./App";
import { AuthProvider } from "./auth/AuthContext";

afterEach(() => {
  vi.unstubAllGlobals();
  window.history.replaceState({}, "", "/");
});

describe("lazy routes", () => {
  it("shows a loading message while a screen's code arrives, then the screen", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn((input: RequestInfo | URL) => {
        const path = String(input);
        const body =
          path === "/api/auth/me"
            ? { id: "1", email: "admin@example.test", displayName: "Admin", role: "ADMIN" }
            : { items: [], page: 1, size: 10, total: 0 };
        return Promise.resolve(
          new Response(JSON.stringify(body), {
            status: 200,
            headers: { "Content-Type": "application/json" },
          }),
        );
      }),
    );
    window.history.replaceState({}, "", "/admin/audit-log");

    render(
      <AuthProvider>
        <App />
      </AuthProvider>,
    );

    expect(await screen.findByText("Loading...")).toBeInTheDocument();
    // The loading state holds a screen of height so the footer does not jump when the page arrives (SS-165).
    expect(screen.getByTestId("page-fallback")).toHaveClass("min-h-[100svh]");
    expect(await screen.findByRole("heading", { name: "Audit log", level: 1 })).toBeInTheDocument();
    expect(screen.queryByText("Loading...")).not.toBeInTheDocument();
  });
});
