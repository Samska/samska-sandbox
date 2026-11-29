import { getLanguage, languages, setLanguage, t, type Language } from "./i18n";
import { useLanguage } from "./useLanguage";

const shortName: Record<Language, string> = { en: "EN", "pt-BR": "PT" };
const fullName: Record<Language, string> = { en: "English", "pt-BR": "Português" };

/** The language switch of SS-138: two buttons, the pressed one is the language in use. */
export default function LanguageToggle({ inverted = false }: { inverted?: boolean }) {
  useLanguage();
  const current = getLanguage();
  const pressed = inverted ? "bg-canvas text-ink" : "bg-ink text-canvas";
  const idle = inverted ? "text-canvas hover:bg-canvas/20" : "text-ink hover:bg-surface-muted";

  return (
    <div
      role="group"
      aria-label={t("languageToggle.language")}
      className={`inline-flex w-full overflow-hidden min-[40rem]:w-auto rounded-sm border-[1.5px] ${inverted ? "border-canvas" : "border-ink"}`}
    >
      {languages.map((option) => (
        <button
          key={option}
          type="button"
          lang={option}
          aria-pressed={current === option}
          aria-label={`${shortName[option]} – ${fullName[option]}`}
          onClick={() => setLanguage(option)}
          className={`min-h-11 flex-1 px-2.5 min-[40rem]:min-h-9 min-[40rem]:flex-none font-mono text-[0.7rem] font-semibold uppercase tracking-[0.06em] ${current === option ? pressed : idle}`}
        >
          {shortName[option]}
        </button>
      ))}
    </div>
  );
}
