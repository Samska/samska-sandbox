import { useState } from "react";
import {
  applyThemePreference,
  readThemePreference,
  saveThemePreference,
  themePreferences,
  type ThemePreference,
} from "./theme";
import { t } from "../i18n/i18n";
import { useLanguage } from "../i18n/useLanguage";

const labelKeys = {
  system: "themeToggle.auto",
  light: "themeToggle.light",
  dark: "themeToggle.dark",
} as const;

/** Auto follows the system setting; Light and Dark override it and are remembered in this browser. */
export default function ThemeToggle({ inverted = false }: { inverted?: boolean }) {
  useLanguage();
  const [preference, setPreference] = useState<ThemePreference>(readThemePreference);

  function choose(next: ThemePreference) {
    setPreference(next);
    applyThemePreference(next);
    saveThemePreference(next);
  }

  const pressed = inverted ? "bg-canvas text-ink" : "bg-ink text-canvas";
  const idle = inverted ? "text-canvas hover:bg-canvas/20" : "text-ink hover:bg-surface-muted";

  return (
    <div
      role="group"
      aria-label={t("themeToggle.theme")}
      className={`inline-flex w-full overflow-hidden min-[40rem]:w-auto rounded-sm border-[1.5px] ${inverted ? "border-canvas" : "border-ink"}`}
    >
      {themePreferences.map((option) => (
        <button
          key={option}
          type="button"
          aria-pressed={preference === option}
          onClick={() => choose(option)}
          className={`min-h-11 flex-1 px-2.5 min-[40rem]:min-h-9 min-[40rem]:flex-none font-mono text-[0.7rem] font-semibold uppercase tracking-[0.06em] ${preference === option ? pressed : idle}`}
        >
          {t(labelKeys[option])}
        </button>
      ))}
    </div>
  );
}
