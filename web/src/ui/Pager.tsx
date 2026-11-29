import { pageCount } from "../paging";
import { t } from "../i18n/i18n";
import { useLanguage } from "../i18n/useLanguage";

/** The page numbers to show: the first, the last and the neighbours of the current page, with gaps as null. */
export function visiblePages(current: number, last: number): Array<number | null> {
  const wanted = new Set([1, last, current - 1, current, current + 1]);
  const pages = [...wanted].filter((page) => page >= 1 && page <= last).sort((a, b) => a - b);
  const result: Array<number | null> = [];

  for (const page of pages) {
    const previous = result[result.length - 1];
    if (typeof previous === "number" && page - previous > 1) {
      result.push(null);
    }
    result.push(page);
  }

  return result;
}

const pageButton =
  "inline-flex min-h-11 min-w-11 items-center justify-center rounded-sm border-[1.5px] border-ink bg-surface px-2 font-mono text-[0.8rem] hover:bg-ink hover:text-canvas disabled:cursor-not-allowed disabled:opacity-45 disabled:hover:bg-surface disabled:hover:text-ink aria-[current=page]:bg-ink aria-[current=page]:text-canvas";

export default function Pager({
  page,
  size,
  total,
  onPageChange,
  label = t("pager.pagination"),
}: {
  page: number;
  size: number;
  total: number;
  onPageChange: (page: number) => void;
  label?: string;
}) {
  useLanguage();
  const last = pageCount(total, size);

  if (total === 0 || last === 1) {
    return null;
  }
  const first = (page - 1) * size + 1;
  const through = Math.min(page * size, total);

  return (
    <nav
      aria-label={label}
      className="flex flex-wrap items-center justify-between gap-3 border-t-[1.5px] border-dashed border-ink pt-3"
    >
      <p className="m-0 font-mono text-xs uppercase tracking-[0.12em] text-muted">
        {first}–{through} / {total}
      </p>
      <div className="flex flex-wrap gap-1.5">
        <button
          type="button"
          className={pageButton}
          disabled={page <= 1}
          aria-label={t("pager.previousPage")}
          onClick={() => onPageChange(page - 1)}
        >
          ‹
        </button>
        {visiblePages(page, last).map((entry, index) =>
          entry === null ? (
            <span
              key={`gap-${index}`}
              aria-hidden="true"
              className="inline-flex min-h-11 items-center px-1 font-mono text-muted"
            >
              …
            </span>
          ) : (
            <button
              key={entry}
              type="button"
              className={pageButton}
              aria-current={entry === page ? "page" : undefined}
              aria-label={t("pager.page", { number: entry })}
              onClick={() => onPageChange(entry)}
            >
              {entry}
            </button>
          ),
        )}
        <button
          type="button"
          className={pageButton}
          disabled={page >= last}
          aria-label={t("pager.nextPage")}
          onClick={() => onPageChange(page + 1)}
        >
          ›
        </button>
      </div>
    </nav>
  );
}
