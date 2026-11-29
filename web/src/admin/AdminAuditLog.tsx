import { useEffect, useRef, useState } from "react";
import { formatWhen } from "../orders/shipmentText";
import Pager from "../ui/Pager";
import StatusMessage from "../ui/StatusMessage";
import {
  AuditApiError,
  auditKindLabel,
  auditKinds,
  listAuditLog,
  type AuditEntry,
  type AuditKind,
} from "./auditApi";
import { t } from "../i18n/i18n";
import { useLanguage } from "../i18n/useLanguage";

type Load =
  | { state: "loading" }
  | { state: "error"; forbidden: boolean }
  | { state: "ready"; entries: AuditEntry[]; page: number; size: number; total: number };
type Filter = AuditKind | "ALL";

export default function AdminAuditLog() {
  useLanguage();
  const [load, setLoad] = useState<Load>({ state: "loading" });
  const [filter, setFilter] = useState<Filter>("ALL");
  const [page, setPage] = useState(1);
  const headingRef = useRef<HTMLHeadingElement>(null);

  useEffect(() => {
    headingRef.current?.focus();
  }, []);

  useEffect(() => {
    let active = true;
    setLoad((current) => (current.state === "ready" ? current : { state: "loading" }));

    listAuditLog({ page, kind: filter === "ALL" ? undefined : filter }).then(
      (result) => {
        if (active) {
          setLoad({
            state: "ready",
            entries: result.items,
            page: result.page,
            size: result.size,
            total: result.total,
          });
        }
      },
      (error: unknown) => {
        if (active) {
          setLoad({
            state: "error",
            forbidden: error instanceof AuditApiError && error.kind === "forbidden",
          });
        }
      },
    );

    return () => {
      active = false;
    };
  }, [page, filter]);

  function changeFilter(next: Filter) {
    setFilter(next);
    setPage(1);
  }

  return (
    <section className="grid gap-5" aria-labelledby="audit-heading">
      <h1
        id="audit-heading"
        ref={headingRef}
        tabIndex={-1}
        className="text-[clamp(1.5rem,3vw,2.125rem)] tracking-[-0.025em] text-ink"
      >
        {t("adminAuditLog.auditLog")}
      </h1>
      <p className="max-w-prose text-muted">{t("adminAuditLog.whatChangedWhenAnd")}</p>
      <div
        role="group"
        aria-label={t("adminAuditLog.filterByActionType")}
        className="flex flex-wrap gap-2"
      >
        {(["ALL", ...auditKinds] as Filter[]).map((value) => (
          <button
            key={value}
            type="button"
            aria-pressed={filter === value}
            onClick={() => changeFilter(value)}
            className="min-h-10 rounded-full border-[1.5px] border-ink px-3 font-mono text-[0.72rem] uppercase tracking-[0.06em] aria-pressed:bg-ink aria-pressed:text-canvas"
          >
            {value === "ALL" ? t("adminAuditLog.all") : auditKindLabel[value]}
          </button>
        ))}
      </div>
      {load.state === "loading" ? (
        <StatusMessage tone="pending">{t("adminAuditLog.loadingTheAuditLog")}</StatusMessage>
      ) : null}
      {load.state === "error" ? (
        <StatusMessage tone="error">
          {load.forbidden ? t("adminAuditLog.forbidden") : t("adminAuditLog.loadFailed")}
        </StatusMessage>
      ) : null}
      {load.state === "ready" ? (
        <>
          {load.entries.length === 0 ? (
            <p className="text-muted">{t("adminAuditLog.noEntriesYet")}</p>
          ) : (
            <ul
              className="m-0 grid list-none gap-3 p-0"
              aria-label={t("adminAuditLog.auditEntries")}
            >
              {load.entries.map((entry) => (
                <li
                  key={entry.id}
                  className="flex flex-wrap items-center justify-between gap-x-4 gap-y-1 rounded-sm border-[1.5px] border-ink bg-surface px-4 py-3"
                >
                  <div className="min-w-0">
                    <p className="font-mono text-base font-semibold">{entry.target}</p>
                    <p className="text-sm text-muted">
                      {formatWhen(entry.occurredAt)} · {entry.actor}
                    </p>
                  </div>
                  <p className="min-w-0 break-words font-bold">{entry.summary}</p>
                </li>
              ))}
            </ul>
          )}
          <Pager
            page={load.page}
            size={load.size}
            total={load.total}
            onPageChange={setPage}
            label={t("adminAuditLog.auditLogPagination")}
          />
        </>
      ) : null}
    </section>
  );
}
