import { useEffect, useRef } from "react";
import { t } from "./i18n/i18n";
import { useLanguage } from "./i18n/useLanguage";

export default function NotFound() {
  useLanguage();
  const headingRef = useRef<HTMLHeadingElement>(null);

  useEffect(() => {
    headingRef.current?.focus();
  }, []);

  return (
    <section
      className="grid max-w-prose gap-4 rounded-sm border-[1.5px] border-ink bg-surface p-6"
      aria-labelledby="not-found-heading"
    >
      <p className="font-mono text-[0.75rem] font-medium uppercase tracking-[0.14em] text-muted">
        {t("notFound.pageNotFound")}
      </p>
      <h1
        id="not-found-heading"
        ref={headingRef}
        tabIndex={-1}
        className="text-[clamp(1.5rem,3vw,2.125rem)] leading-[1.15] tracking-[-0.025em] text-ink"
      >
        {t("notFound.thisPageDoesNot")}
      </h1>
      <p className="text-muted">{t("notFound.theAddressYouOpened")}</p>
      <a
        className="w-fit font-bold text-brand-dark underline decoration-brand decoration-2 underline-offset-4"
        href="/"
      >
        {t("notFound.goToMarket")}
      </a>
    </section>
  );
}
