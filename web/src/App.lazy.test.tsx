import { render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { readFileSync } from "node:fs";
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
    // The loading state is marked, and index.css hides the footer while a marked fallback is on screen (SS-165).
    expect(document.querySelector("[data-page-fallback]")).not.toBeNull();
    expect(await screen.findByRole("heading", { name: "Audit log", level: 1 })).toBeInTheDocument();
    expect(screen.queryByText("Loading...")).not.toBeInTheDocument();
  });

  it("hides the footer while a page loads so nothing drops when it arrives", () => {
    const css = readFileSync("src/index.css", "utf8");
    expect(css).toMatch(
      /main:has\(\[data-page-fallback\]\)\s*\+\s*footer\s*\{\s*visibility:\s*hidden/,
    );
  });
});
