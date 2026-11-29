import { afterEach, describe, expect, it } from "vitest";
import { formatAmount } from "./formatAmount";
import { resetLanguage } from "./i18n/i18n";

afterEach(() => resetLanguage("en"));

describe("formatAmount", () => {
  it("shows the currency symbol and two decimal places", () => {
    expect(formatAmount(12.5)).toBe("$12.50");
    expect(formatAmount(0)).toBe("$0.00");
  });

  it("groups large amounts", () => {
    expect(formatAmount(1249.99)).toBe("$1,249.99");
    expect(formatAmount(1234567.5)).toBe("$1,234,567.50");
  });

  it("keeps the dollar sign and uses Portuguese separators in pt-BR", () => {
    resetLanguage("pt-BR");
    expect(formatAmount(12.5)).toBe("$12,50");
    expect(formatAmount(1249.99)).toBe("$1.249,99");
    expect(formatAmount(-3)).toBe("-$3,00");
  });
});
