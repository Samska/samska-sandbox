import { act, render, screen, within } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import App from "../App";
import { AuthProvider } from "../auth/AuthContext";
import { resetLanguage, setLanguage } from "../i18n/i18n";
import CaseStudyPage from "./CaseStudyPage";

afterEach(() => {
  resetLanguage();
  vi.unstubAllGlobals();
  window.history.replaceState({}, "", "/");
});

describe("CaseStudyPage", () => {
  it("shows the goals, architecture, decisions, screens and lessons", () => {
    render(<CaseStudyPage />);

    expect(
      screen.getByRole("heading", { level: 1, name: /a small store, built to learn/i }),
    ).toHaveFocus();
    for (const name of [
      "Goals",
      "Architecture",
      "Decisions that shaped it",
      "Screens",
      "What was learned",
    ]) {
      expect(screen.getByRole("heading", { level: 2, name })).toBeInTheDocument();
    }
    expect(screen.getByRole("img", { name: /architecture diagram/i })).toBeInTheDocument();
    expect(screen.getAllByRole("listitem").length).toBeGreaterThanOrEqual(15);
  });

  it("links every decision to its ADR on GitHub", () => {
    render(<CaseStudyPage />);

    const adr = screen.getByRole("link", { name: "ADR 0001" });
    expect(adr).toHaveAttribute(
      "href",
      "https://github.com/Samska/samska-sandbox/blob/main/docs/adr/0001-adopt-modular-monolith.md",
    );
    expect(screen.getAllByRole("link", { name: /^ADR \d{4}$/ })).toHaveLength(6);
  });

  it("gives every screenshot a description and the exact size so the page does not jump", () => {
    render(<CaseStudyPage />);

    const screens = within(
      screen.getByRole("heading", { level: 2, name: "Screens" }).parentElement!,
    );
    const images = screens.getAllByRole("img");
    expect(images).toHaveLength(4);
    for (const image of images) {
      expect(image).toHaveAttribute("alt");
      expect(image.getAttribute("alt")).not.toBe("");
      expect(image).toHaveAttribute("width");
      expect(image).toHaveAttribute("height");
    }
  });

  it("follows the interface language", () => {
    render(<CaseStudyPage />);

    act(() => setLanguage("pt-BR"));

    expect(
      screen.getByRole("heading", { level: 1, name: /uma loja pequena, feita para aprender/i }),
    ).toBeInTheDocument();
    expect(screen.getByRole("heading", { level: 2, name: "Objetivos" })).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Código no GitHub" })).toBeInTheDocument();
  });
});

describe("the case-study route", () => {
  it("opens for a visitor who is not signed in, with the tab title and a footer link", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn(() => Promise.resolve(new Response("", { status: 401 }))),
    );
    window.history.replaceState({}, "", "/case-study");

    render(
      <AuthProvider>
        <App />
      </AuthProvider>,
    );

    expect(
      await screen.findByRole("heading", { level: 1, name: /a small store, built to learn/i }),
    ).toBeInTheDocument();
    expect(document.title).toBe("Case study · Samska Store");
    expect(screen.getByRole("link", { name: "Case study" })).toHaveAttribute("href", "/case-study");
  });
});
