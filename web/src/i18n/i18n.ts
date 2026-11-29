import { en, type MessageKey } from "./messages.en";
import { ptBR } from "./messages.pt-BR";

export type Language = "en" | "pt-BR";
export const languages: readonly Language[] = ["en", "pt-BR"];
export const languageStorageKey = "samska-language";

const catalogs: Record<Language, Record<MessageKey, string>> = { en, "pt-BR": ptBR };

let current: Language = "en";
const listeners = new Set<() => void>();

export function getLanguage(): Language {
  return current;
}

export function subscribeToLanguage(listener: () => void): () => void {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

/** Switches the language, keeps the page's `lang` attribute right and remembers the choice in this browser. */
export function setLanguage(language: Language): void {
  if (language === current) return;
  current = language;
  applyDocumentLanguage();
  try {
    window.localStorage.setItem(languageStorageKey, language);
  } catch {
    // Storage is unavailable; the choice lasts until the page is closed.
  }
  listeners.forEach((listener) => listener());
}

function applyDocumentLanguage(): void {
  if (typeof document !== "undefined") document.documentElement.lang = current;
}

/** The saved choice, else Portuguese for a Portuguese browser, else English. */
export function detectLanguage(): Language {
  try {
    const saved = window.localStorage.getItem(languageStorageKey);
    if (saved === "en" || saved === "pt-BR") return saved;
  } catch {
    // Storage is unavailable; fall through to the browser setting.
  }
  const browser = typeof navigator === "undefined" ? "en" : navigator.language;
  return browser.toLowerCase().startsWith("pt") ? "pt-BR" : "en";
}

/** Called once at start-up; tests leave English in place. */
export function initLanguage(): void {
  current = detectLanguage();
  applyDocumentLanguage();
}

/** Test helper: forces a language without touching storage. */
export function resetLanguage(language: Language = "en"): void {
  current = language;
  applyDocumentLanguage();
  listeners.forEach((listener) => listener());
}

export type MessageParams = Record<string, string | number>;

/** Looks a message up in the current language and fills `{name}` placeholders. */
export function t(key: MessageKey, params?: MessageParams): string {
  const template = catalogs[current][key] ?? en[key];
  if (params === undefined) return template;
  return template.replace(/\{(\w+)\}/g, (match, name: string) =>
    name in params ? String(params[name]) : match,
  );
}

/** Picks the `.one` or `.other` form of a message for a count; the count is available as `{count}`. */
export function tCount(base: string, count: number, params: MessageParams = {}): string {
  const form = new Intl.PluralRules(current).select(count) === "one" ? "one" : "other";
  return t(`${base}.${form}` as MessageKey, { ...params, count });
}

/** The BCP 47 tag for number and date formatting. */
export function locale(): string {
  return current === "pt-BR" ? "pt-BR" : "en-GB";
}
