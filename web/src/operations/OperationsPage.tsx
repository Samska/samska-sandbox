import { useCallback, useEffect, useRef, useState, type ReactNode } from "react";
import Button from "../ui/Button";
import StatusMessage from "../ui/StatusMessage";
import { formatWhen } from "../orders/shipmentText";
import { getOperations, OperationsApiError, type OperationsSnapshot } from "./operationsApi";
import { t } from "../i18n/i18n";
import { useLanguage } from "../i18n/useLanguage";

type Load =
  | { state: "loading" }
  | { state: "error"; forbidden: boolean }
  | { state: "ready"; snapshot: OperationsSnapshot };

const percent = (rate: number | null) =>
  rate === null ? t("operationsPage.noDataYet") : `${(rate * 100).toFixed(1)}%`;

export default function OperationsPage() {
  useLanguage();
  const [load, setLoad] = useState<Load>({ state: "loading" });
  const [refreshing, setRefreshing] = useState(false);
  const headingRef = useRef<HTMLHeadingElement>(null);
  const refresh = useCallback(async () => {
    setRefreshing(true);

    try {
      setLoad({ state: "ready", snapshot: await getOperations() });
    } catch (error) {
      setLoad({
        state: "error",
        forbidden: error instanceof OperationsApiError && error.forbidden,
      });
    } finally {
      setRefreshing(false);
    }
  }, []);

  useEffect(() => {
    void refresh();
  }, [refresh]);

  useEffect(() => {
    headingRef.current?.focus();
  }, []);

  return (
    <section className="grid gap-5">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <p className="font-mono text-[0.75rem] font-semibold uppercase tracking-[0.12em] text-muted">
            {t("operationsPage.operations")}
          </p>
          <h1
            ref={headingRef}
            tabIndex={-1}
            className="text-[clamp(2rem,5vw,3.25rem)] font-black uppercase leading-none"
          >
            {t("operationsPage.storeHealth")}
          </h1>
        </div>
        <Button variant="secondary" size="sm" disabled={refreshing} onClick={() => void refresh()}>
          {refreshing ? "Refreshing..." : t("operationsPage.refresh")}
        </Button>
      </div>
      {load.state === "loading" ? (
        <StatusMessage tone="pending">{t("operationsPage.loadingStoreFigures")}</StatusMessage>
      ) : null}
      {load.state === "error" ? (
        <StatusMessage tone="error">
          {load.forbidden
            ? t("operationsPage.yourAccountCannotRead")
            : t("operationsPage.storeFiguresCouldNot")}
        </StatusMessage>
      ) : null}
      {load.state === "ready" ? <Figures snapshot={load.snapshot} /> : null}
    </section>
  );
}

function Figures({ snapshot }: { snapshot: OperationsSnapshot }) {
  useLanguage();
  return (
    <>
      <p className="text-sm text-muted">
        {t("operationsPage.figures", { when: formatWhen(snapshot.generatedAt) })}
      </p>
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        <Figure label={t("operationsPage.ordersLastHour")} value={String(snapshot.ordersLastHour)}>
          {t("operationsPage.last24", { n: snapshot.ordersLast24Hours })}
        </Figure>
        <Figure
          label={t("operationsPage.checkoutLatencyP95")}
          value={
            snapshot.checkoutP95Millis === null
              ? t("operationsPage.noDataYet")
              : t("operationsPage.millis", { n: Math.round(snapshot.checkoutP95Millis) })
          }
        >
          {snapshot.checkoutSamples === 0
            ? t("operationsPage.noCheckoutRequestsSince")
            : t("operationsPage.samples", { n: snapshot.checkoutSamples })}
        </Figure>
        <Figure label={t("operationsPage.serverErrorRate")} value={percent(snapshot.errorRate)}>
          {snapshot.requests === 0
            ? t("operationsPage.noRequestsSinceStart")
            : t("operationsPage.errors5xx", {
                errors: snapshot.serverErrors,
                requests: snapshot.requests,
              })}
        </Figure>
      </div>
      <div className="overflow-x-auto rounded-sm border-[1.5px] border-ink bg-surface">
        <table className="w-full min-w-[22rem] border-collapse text-left">
          <caption className="sr-only">{t("operationsPage.serviceHealth")}</caption>
          <thead>
            <tr className="border-b-[1.5px] border-ink font-mono text-[0.75rem] uppercase tracking-[0.08em]">
              <th scope="col" className="px-4 py-3">
                {t("operationsPage.service")}
              </th>
              <th scope="col" className="px-4 py-3">
                {t("operationsPage.status")}
              </th>
              <th scope="col" className="px-4 py-3 text-right">
                {t("operationsPage.latency")}
              </th>
            </tr>
          </thead>
          <tbody>
            {snapshot.services.map((service) => (
              <tr key={service.name} className="border-b border-border last:border-b-0">
                <td className="px-4 py-3 font-bold">{service.name}</td>
                <td className="px-4 py-3">
                  <span
                    className={`inline-block rounded-full border-[1.5px] px-2.5 py-0.5 font-mono text-[0.75rem] font-semibold uppercase tracking-[0.06em] ${
                      service.healthy
                        ? "border-success-border bg-success-surface text-success"
                        : "border-danger bg-surface text-danger"
                    }`}
                  >
                    {service.healthy ? t("operationsPage.healthy") : t("operationsPage.down")}
                  </span>
                </td>
                <td className="px-4 py-3 text-right font-mono">
                  {t("operationsPage.millis", { n: service.latencyMillis })}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </>
  );
}

function Figure({ label, value, children }: { label: string; value: string; children: ReactNode }) {
  return (
    <div className="grid content-start gap-1 rounded-sm border-[1.5px] border-ink bg-surface p-4">
      <p className="font-mono text-[0.7rem] font-semibold uppercase tracking-[0.1em] text-muted">
        {label}
      </p>
      <p className="text-3xl font-black">{value}</p>
      <p className="text-sm text-muted">{children}</p>
    </div>
  );
}
