import { getLanguage } from "./i18n/i18n";

const formatters = {
  en: new Intl.NumberFormat("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 }),
  "pt-BR": new Intl.NumberFormat("pt-BR", { minimumFractionDigits: 2, maximumFractionDigits: 2 }),
};

/**
 * Formats a synthetic amount with a dollar sign and two decimals. The symbol stays the same in every
 * language; only the separators follow it: `$1,249.99` in English, `$1.249,99` in Portuguese.
 */
export function formatAmount(amount: number): string {
  const digits = formatters[getLanguage() === "pt-BR" ? "pt-BR" : "en"].format(Math.abs(amount));
  return `${amount < 0 ? "-" : ""}$${digits}`;
}
