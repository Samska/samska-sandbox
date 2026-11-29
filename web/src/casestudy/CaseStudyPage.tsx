import { useEffect, useRef } from "react";
import { t } from "../i18n/i18n";
import { useLanguage } from "../i18n/useLanguage";
import type { MessageKey } from "../i18n/messages.en";

const repoUrl = "https://github.com/Samska/samska-sandbox";
const blob = `${repoUrl}/blob/main/docs`;

const facts: { value: string; label: MessageKey }[] = [
  { value: "29", label: "caseStudy.fact.adrs" },
  { value: "4", label: "caseStudy.fact.releases" },
  { value: "1", label: "caseStudy.fact.backend" },
  { value: "EN · PT", label: "caseStudy.fact.languages" },
];

const decisions: { adr: string; file: string; title: MessageKey; note: MessageKey }[] = [
  {
    adr: "0001",
    file: "0001-adopt-modular-monolith",
    title: "caseStudy.adr.1.title",
    note: "caseStudy.adr.1.note",
  },
  {
    adr: "0008",
    file: "0008-adopt-postgresql-order-persistence",
    title: "caseStudy.adr.8.title",
    note: "caseStudy.adr.8.note",
  },
  {
    adr: "0020",
    file: "0020-run-on-railway-with-environment-driven-web-image",
    title: "caseStudy.adr.20.title",
    note: "caseStudy.adr.20.note",
  },
  {
    adr: "0023",
    file: "0023-adopt-optional-totp-for-the-administrator",
    title: "caseStudy.adr.23.title",
    note: "caseStudy.adr.23.note",
  },
  {
    adr: "0026",
    file: "0026-audit-log-is-written-by-the-stores-in-the-change-transaction",
    title: "caseStudy.adr.26.title",
    note: "caseStudy.adr.26.note",
  },
  {
    adr: "0029",
    file: "0029-the-store-has-one-user-and-no-sign-up",
    title: "caseStudy.adr.29.title",
    note: "caseStudy.adr.29.note",
  },
];

const screens: {
  src: string;
  width: number;
  height: number;
  alt: MessageKey;
  caption: MessageKey;
}[] = [
  {
    src: "/case-study/market-desktop-light.png",
    width: 1280,
    height: 860,
    alt: "caseStudy.shot.marketLight.alt",
    caption: "caseStudy.shot.marketLight",
  },
  {
    src: "/case-study/market-desktop-dark.png",
    width: 1280,
    height: 860,
    alt: "caseStudy.shot.marketDark.alt",
    caption: "caseStudy.shot.marketDark",
  },
  {
    src: "/case-study/product-desktop-light.png",
    width: 1280,
    height: 860,
    alt: "caseStudy.shot.product.alt",
    caption: "caseStudy.shot.product",
  },
  {
    src: "/case-study/cart-mobile-dark.png",
    width: 780,
    height: 1688,
    alt: "caseStudy.shot.cart.alt",
    caption: "caseStudy.shot.cart",
  },
];

const lessons: MessageKey[] = [
  "caseStudy.lesson.1",
  "caseStudy.lesson.2",
  "caseStudy.lesson.3",
  "caseStudy.lesson.4",
  "caseStudy.lesson.5",
];

const modules = ["catalog", "cart", "order", "inventory", "account", "audit"];

const h2 = "text-[1.4rem] font-black uppercase [font-stretch:90%] text-ink";
const mono = "font-mono text-[0.72rem] uppercase tracking-[0.12em] text-muted";

export default function CaseStudyPage() {
  useLanguage();
  const headingRef = useRef<HTMLHeadingElement>(null);

  useEffect(() => {
    headingRef.current?.focus();
  }, []);

  return (
    <article className="mx-auto grid max-w-[60rem] gap-10" aria-labelledby="case-study-heading">
      <section className="grid gap-3">
        <p className={mono}>{t("caseStudy.eyebrow")}</p>
        <h1
          id="case-study-heading"
          ref={headingRef}
          tabIndex={-1}
          className="text-[clamp(2.3rem,7vw,4rem)] font-black uppercase leading-[0.95] [font-stretch:75%] text-ink"
        >
          {t("caseStudy.title")}
        </h1>
        <p className="max-w-[46rem]">{t("caseStudy.intro")}</p>
        <dl className="mt-2 grid grid-cols-[repeat(auto-fit,minmax(11rem,1fr))] gap-2.5">
          {facts.map((fact) => (
            <div key={fact.label} className="rounded-sm border-[1.5px] border-ink bg-surface p-3">
              <dt className={mono}>{t(fact.label)}</dt>
              <dd className="m-0 font-mono text-[1.4rem] font-semibold">{fact.value}</dd>
            </div>
          ))}
        </dl>
      </section>

      <section aria-labelledby="cs-goals" className="grid gap-3">
        <h2 id="cs-goals" className={h2}>
          {t("caseStudy.goals")}
        </h2>
        <p className="max-w-[46rem]">{t("caseStudy.goalsText")}</p>
      </section>

      <section aria-labelledby="cs-arch" className="grid gap-3">
        <h2 id="cs-arch" className={h2}>
          {t("caseStudy.architecture")}
        </h2>
        <figure className="m-0 overflow-x-auto rounded-sm border-[1.5px] border-ink bg-surface p-3">
          <svg
            viewBox="0 0 720 300"
            role="img"
            aria-label={t("caseStudy.diagram.label")}
            className="block h-auto w-full min-w-[34rem] font-mono text-[12px]"
          >
            <g className="fill-surface-muted stroke-ink" strokeWidth="1.5">
              <rect x="10" y="110" width="110" height="60" rx="4" />
              <rect x="170" y="110" width="130" height="60" rx="4" />
              <rect x="350" y="20" width="230" height="260" rx="4" />
              <rect x="620" y="110" width="90" height="60" rx="4" />
            </g>
            <g className="fill-brand stroke-ink" strokeWidth="1.5">
              {modules.map((name, index) => (
                <rect
                  key={name}
                  x={index % 2 === 0 ? 370 : 470}
                  y={56 + Math.floor(index / 2) * 44}
                  width="90"
                  height="34"
                  rx="3"
                />
              ))}
            </g>
            <path
              d="M120 140h50M300 140h50M580 140h40"
              className="stroke-ink"
              strokeWidth="1.5"
              fill="none"
            />
            <g className="fill-ink" textAnchor="middle">
              <text x="65" y="144">
                {t("caseStudy.diagram.browser")}
              </text>
              <text x="235" y="136">
                {t("caseStudy.diagram.web")}
              </text>
              <text x="235" y="154">
                {t("caseStudy.diagram.nginx")}
              </text>
              <text x="465" y="42">
                {t("caseStudy.diagram.backend")}
              </text>
              <text x="465" y="214">
                {t("caseStudy.diagram.ports")}
              </text>
              <text x="465" y="232">
                {t("caseStudy.diagram.deploy")}
              </text>
              <text x="665" y="136">
                {t("caseStudy.diagram.db")}
              </text>
              <text x="665" y="154">
                {t("caseStudy.diagram.flyway")}
              </text>
              <text x="360" y="294">
                {t("caseStudy.diagram.railway")}
              </text>
            </g>
            <g className="fill-on-brand" textAnchor="middle">
              {modules.map((name, index) => (
                <text
                  key={name}
                  x={index % 2 === 0 ? 415 : 515}
                  y={78 + Math.floor(index / 2) * 44}
                >
                  {name}
                </text>
              ))}
            </g>
          </svg>
        </figure>
        <p className="max-w-[46rem] text-muted">{t("caseStudy.archText")}</p>
      </section>

      <section aria-labelledby="cs-adr" className="grid gap-3">
        <h2 id="cs-adr" className={h2}>
          {t("caseStudy.decisions")}
        </h2>
        <ul className="m-0 grid list-none gap-2.5 p-0">
          {decisions.map((decision) => (
            <li
              key={decision.adr}
              className="grid gap-1 rounded-sm border-[1.5px] border-ink bg-surface px-3.5 py-3"
            >
              <a
                className="w-fit font-mono text-[0.78rem] underline"
                href={`${blob}/adr/${decision.file}.md`}
              >
                {t("caseStudy.adr.label", { number: decision.adr })}
              </a>
              <h3 className="text-base font-extrabold">{t(decision.title)}</h3>
              <span className="text-muted">{t(decision.note)}</span>
            </li>
          ))}
        </ul>
      </section>

      <section aria-labelledby="cs-screens" className="grid gap-3">
        <h2 id="cs-screens" className={h2}>
          {t("caseStudy.screens")}
        </h2>
        <ul className="m-0 grid list-none grid-cols-[repeat(auto-fit,minmax(15rem,1fr))] gap-3 p-0">
          {screens.map((shot) => (
            <li key={shot.src}>
              <figure className="m-0 overflow-hidden rounded-sm border-[1.5px] border-ink bg-surface">
                <img
                  src={shot.src}
                  width={shot.width}
                  height={shot.height}
                  alt={t(shot.alt)}
                  loading="lazy"
                  className="block aspect-[4/3] h-auto w-full object-cover object-top"
                />
                <figcaption className="px-2.5 py-2 font-mono text-[0.72rem]">
                  {t(shot.caption)}
                </figcaption>
              </figure>
            </li>
          ))}
        </ul>
      </section>

      <section aria-labelledby="cs-learned" className="grid gap-3">
        <h2 id="cs-learned" className={h2}>
          {t("caseStudy.learned")}
        </h2>
        <ol className="m-0 grid list-none gap-2.5 p-0">
          {lessons.map((lesson, index) => (
            <li key={lesson} className="max-w-[46rem] border-l-[6px] border-brand py-1 pl-3.5">
              <span className="font-mono text-muted">{String(index + 1).padStart(2, "0")} </span>
              {t(lesson)}
            </li>
          ))}
        </ol>
      </section>

      <nav aria-label={t("caseStudy.links")} className="flex flex-wrap gap-2.5">
        <a
          className="inline-flex min-h-11 items-center rounded-sm border-[1.5px] border-ink bg-brand px-3.5 font-mono text-[0.74rem] uppercase text-on-brand no-underline shadow-[0_3px_0_var(--color-ink)]"
          href={repoUrl}
        >
          {t("caseStudy.source")}
        </a>
        <a
          className="inline-flex min-h-11 items-center rounded-sm border-[1.5px] border-ink bg-surface px-3.5 font-mono text-[0.74rem] uppercase text-ink no-underline"
          href={`${blob}/ROADMAP.md`}
        >
          {t("caseStudy.roadmap")}
        </a>
        <a
          className="inline-flex min-h-11 items-center rounded-sm border-[1.5px] border-ink bg-surface px-3.5 font-mono text-[0.74rem] uppercase text-ink no-underline"
          href={`${blob}/adr/README.md`}
        >
          {t("caseStudy.allAdrs")}
        </a>
      </nav>
    </article>
  );
}
