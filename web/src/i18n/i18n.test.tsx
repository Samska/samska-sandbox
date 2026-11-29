import { act, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import LanguageToggle from "./LanguageToggle";
import {
  detectLanguage,
  getLanguage,
  initLanguage,
  languageStorageKey,
  resetLanguage,
  setLanguage,
  t,
  tCount,
} from "./i18n";
import { en } from "./messages.en";
import { ptBR } from "./messages.pt-BR";
import { tRich } from "./rich";

beforeEach(() => window.localStorage.clear());
afterEach(() => {
  resetLanguage("en");
  vi.unstubAllGlobals();
});

const placeholders = (text: string) =>
  [...text.matchAll(/\{(\w+)\}/g)].map((match) => match[1]).sort();

describe("message catalogs", () => {
  it("have the same keys, with the same placeholders, in both languages", () => {
    expect(Object.keys(ptBR).sort()).toEqual(Object.keys(en).sort());
    const mismatched = Object.keys(en).filter(
      (key) =>
        JSON.stringify(placeholders(en[key as keyof typeof en])) !==
        JSON.stringify(placeholders(ptBR[key as keyof typeof en])),
    );
    expect(mismatched).toEqual([]);
  });

  it("give every plural message both forms", () => {
    const bases = new Set(
      Object.keys(en)
        .filter((key) => /\.(one|other)$/.test(key))
        .map((key) => key.replace(/\.(one|other)$/, "")),
    );
    for (const base of bases) {
      expect(Object.keys(en)).toContain(`${base}.one`);
      expect(Object.keys(en)).toContain(`${base}.other`);
    }
  });

  it("translate every Portuguese message, apart from names and codes that stay as they are", () => {
    const same = Object.keys(en).filter(
      (key) => en[key as keyof typeof en] === ptBR[key as keyof typeof en],
    );
    // Brand names, codes and words that read the same in both languages.
    const allowed = new Set([
      "adminDiscountCodes.toggleLabel",
      "adminOrders.admin",
      "adminOrders.sk000128",
      "adminOrders.status",
      "adminProductCreate.admin",
      "adminProductEdit.admin",
      "adminProducts.admin",
      "adminStock.admin",
      "app.2026SamskaStore",
      "app.admin",
      "app.admin2",
      "app.csv",
      "app.samska",
      "app.samskaStore",
      "caseStudy.adr.label",
      "caseStudy.diagram.backend",
      "caseStudy.diagram.browser",
      "caseStudy.diagram.db",
      "caseStudy.diagram.flyway",
      "caseStudy.diagram.nginx",
      "caseStudy.diagram.railway",
      "caseStudy.diagram.web",
      "caseStudy.fact.adrs",
      "caseStudy.fact.releases",
      "cartItemRow.subtotal",
      "cartTotals.subtotal",
      "cartTotals.total",
      "cartTrigger.itemOne",
      "headerMenu.menu",
      "operationsPage.millis",
      "operationsPage.status",
      "orderResult.subtotal",
      "ordersPage.sk000128",
      "ordersPage.status",
      "ordersPage.total",
      "pageTitle.site",
      "productBrowse.actionFor",
      "themeToggle.auto",
    ]);
    expect(same.filter((key) => !allowed.has(key))).toEqual([]);
  });
});

describe("t and tCount", () => {
  it("fill placeholders in the current language", () => {
    expect(t("adminOrders.nowStatus", { number: "SK-000001", status: "Packed" })).toBe(
      "Order SK-000001 is now Packed.",
    );
    resetLanguage("pt-BR");
    expect(t("adminOrders.nowStatus", { number: "SK-000001", status: "Separado" })).toBe(
      "O pedido SK-000001 agora está Separado.",
    );
  });

  it("pick the singular or plural form", () => {
    expect(tCount("accountPage.minute", 1)).toBe("1 minute");
    expect(tCount("accountPage.minute", 2)).toBe("2 minutes");
    resetLanguage("pt-BR");
    expect(tCount("accountPage.minute", 1)).toBe("1 minuto");
    expect(tCount("accountPage.minute", 5)).toBe("5 minutos");
  });

  it("let a placeholder hold an element", () => {
    render(
      <p>{tRich("accountPage.signedInAs", { name: <b>Samuel</b>, email: "s@example.test" })}</p>,
    );
    expect(screen.getByText("Samuel").tagName).toBe("B");
  });
});

describe("choosing the language", () => {
  it("starts in Portuguese for a Portuguese browser and in English otherwise", () => {
    vi.stubGlobal("navigator", { language: "pt-PT" });
    expect(detectLanguage()).toBe("pt-BR");
    vi.stubGlobal("navigator", { language: "fr-FR" });
    expect(detectLanguage()).toBe("en");
  });

  it("prefers the saved choice over the browser", () => {
    vi.stubGlobal("navigator", { language: "pt-BR" });
    window.localStorage.setItem(languageStorageKey, "en");
    initLanguage();
    expect(getLanguage()).toBe("en");
    expect(document.documentElement.lang).toBe("en");
  });

  it("switches the text, the page language and the saved choice from the toggle", () => {
    render(<LanguageToggle />);
    expect(screen.getByRole("button", { name: /English/ })).toHaveAttribute("aria-pressed", "true");

    fireEvent.click(screen.getByRole("button", { name: /Português/ }));

    expect(getLanguage()).toBe("pt-BR");
    expect(document.documentElement.lang).toBe("pt-BR");
    expect(window.localStorage.getItem(languageStorageKey)).toBe("pt-BR");
    expect(screen.getByRole("group", { name: "Idioma" })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: /Português/ })).toHaveAttribute(
      "aria-pressed",
      "true",
    );
  });

  it("still works when storage is unavailable", () => {
    vi.spyOn(Storage.prototype, "setItem").mockImplementation(() => {
      throw new Error("blocked");
    });
    act(() => setLanguage("pt-BR"));
    expect(getLanguage()).toBe("pt-BR");
    vi.restoreAllMocks();
  });
});
