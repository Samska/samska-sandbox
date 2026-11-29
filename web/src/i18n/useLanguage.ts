import { useSyncExternalStore } from "react";
import { getLanguage, subscribeToLanguage, type Language } from "./i18n";

/** Subscribes a component to language changes so it re-renders with the new text. */
export function useLanguage(): Language {
  return useSyncExternalStore(subscribeToLanguage, getLanguage, getLanguage);
}
