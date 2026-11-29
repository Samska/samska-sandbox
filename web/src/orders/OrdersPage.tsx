import { useEffect, useRef, useState } from "react";
import { formatAmount } from "../formatAmount";
import StatusMessage from "../ui/StatusMessage";
import Button from "../ui/Button";
import FormField from "../ui/FormField";
import Pager from "../ui/Pager";
import useDebounced from "../useDebounced";
import {
  listOrders,
  OrdersApiError,
  shipmentStatuses,
  type OrderHistoryEntry,
  type ShipmentStatus,
} from "./ordersApi";
import { formatWhen, statusLabel } from "./shipmentText";
import StatusPill from "./StatusPill";
import { ordersPath } from "../journey/routes";
import { t } from "../i18n/i18n";
import { useLanguage } from "../i18n/useLanguage";

type Load =
  | { state: "loading" }
  | { state: "error"; badQuery: boolean }
  | { state: "ready"; orders: OrderHistoryEntry[]; page: number; size: number; total: number };
type Filter = ShipmentStatus | "ALL";

export default function OrdersPage() {
  useLanguage();
  const [load, setLoad] = useState<Load>({ state: "loading" });
  const [filter, setFilter] = useState<Filter>("ALL");
  const [page, setPage] = useState(1);
  const [searchTerm, setSearchTerm] = useState("");
  const query = useDebounced(searchTerm.trim());
  const headingRef = useRef<HTMLHeadingElement>(null);

  useEffect(() => {
    let active = true;
    setLoad((current) => (current.state === "ready" ? current : { state: "loading" }));

    listOrders({ page, status: filter === "ALL" ? undefined : filter, q: query }).then(
      (result) => {
        if (active) {
          setLoad({
            state: "ready",
            orders: result.items,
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
            badQuery: error instanceof OrdersApiError && error.kind === "bad-request",
          });
        }
      },
    );

    return () => {
      active = false;
    };
  }, [page, filter, query]);

  useEffect(() => {
    headingRef.current?.focus();
  }, []);

  const filtering = filter !== "ALL" || query !== "";

  return (
    <section className="grid gap-5">
      <div>
        <p className="font-mono text-[0.75rem] font-semibold uppercase tracking-[0.12em] text-muted">
          {t("ordersPage.account")}
        </p>
        <h1
          ref={headingRef}
          tabIndex={-1}
          className="text-[clamp(2rem,5vw,3.25rem)] font-black uppercase leading-none"
        >
          {t("ordersPage.yourOrders")}
        </h1>
      </div>
      <div className="max-w-sm">
        <FormField id="order-search" label={t("ordersPage.searchByOrderNumber")} error={null}>
          {(control) => (
            <input
              {...control}
              type="search"
              placeholder={t("ordersPage.sk000128")}
              value={searchTerm}
              onChange={(event) => {
                setSearchTerm(event.target.value);
                setPage(1);
              }}
            />
          )}
        </FormField>
      </div>
      <div
        role="group"
        aria-label={t("ordersPage.filterByStatus")}
        className="flex flex-wrap gap-2"
      >
        {(["ALL", ...shipmentStatuses] as Filter[]).map((value) => (
          <button
            key={value}
            type="button"
            aria-pressed={filter === value}
            onClick={() => {
              setFilter(value);
              setPage(1);
            }}
            className="min-h-10 rounded-full border-[1.5px] border-ink px-3 font-mono text-[0.72rem] uppercase tracking-[0.06em] aria-pressed:bg-ink aria-pressed:text-canvas"
          >
            {value === "ALL" ? t("ordersPage.all") : statusLabel[value]}
          </button>
        ))}
      </div>
      {load.state === "loading" ? (
        <StatusMessage tone="pending">{t("ordersPage.loadingYourOrders")}</StatusMessage>
      ) : null}
      {load.state === "error" ? (
        <StatusMessage tone="error">
          {load.badQuery ? t("ordersPage.badQuery") : t("ordersPage.loadFailed")}
        </StatusMessage>
      ) : null}
      {load.state === "ready" && load.orders.length === 0 ? (
        <div className="grid justify-items-start gap-3 rounded-sm border-[1.5px] border-dashed border-ink px-5 py-8">
          <h2 className="text-2xl font-black uppercase">
            {filtering ? t("ordersPage.noMatch") : t("ordersPage.noneYet")}
          </h2>
          {filtering ? (
            <Button
              onClick={() => {
                setFilter("ALL");
                setSearchTerm("");
                setPage(1);
              }}
            >
              {t("ordersPage.clearFilters")}
            </Button>
          ) : (
            <>
              <p className="text-muted">{t("ordersPage.ordersYouPlaceAppear")}</p>
              <a className="font-bold underline" href="/">
                {t("ordersPage.browseCatalog")}
              </a>
            </>
          )}
        </div>
      ) : null}
      {load.state === "ready" && load.orders.length > 0 ? (
        <>
          <div
            aria-hidden="true"
            className="hidden grid-cols-[minmax(9rem,1.1fr)_1.4fr_11rem_7rem_5.5rem] gap-3 px-4 font-mono text-[0.7rem] uppercase tracking-[0.1em] text-muted min-[48rem]:grid"
          >
            <span>{t("ordersPage.order")}</span>
            <span>{t("ordersPage.placed")}</span>
            <span>{t("ordersPage.status")}</span>
            <span className="text-right">{t("ordersPage.total")}</span>
            <span />
          </div>
          <ul
            aria-label={t("ordersPage.yourOrdersNewestFirst")}
            className="m-0 grid list-none gap-2.5 p-0"
          >
            {load.orders.map((order) => (
              <li
                key={order.orderId}
                className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-x-3 gap-y-1.5 rounded-sm border-[1.5px] border-ink bg-surface p-3.5 min-[48rem]:grid-cols-[minmax(9rem,1.1fr)_1.4fr_11rem_7rem_5.5rem] min-[48rem]:gap-3 min-[48rem]:py-2.5"
              >
                <span className="font-mono text-[1.05rem] font-semibold">{order.orderNumber}</span>
                <span className="text-right font-mono text-[1.05rem] font-semibold min-[48rem]:order-4">
                  {formatAmount(order.total)}
                </span>
                <span className="font-mono text-[0.75rem] text-muted min-[48rem]:order-2">
                  {formatWhen(order.createdAt)} · {order.itemCount}{" "}
                  {order.itemCount === 1 ? "item" : "items"}
                </span>
                <span className="col-span-2 flex items-center justify-between gap-3 border-t-[1.5px] border-dashed border-border pt-2.5 min-[48rem]:contents">
                  <span className="min-[48rem]:order-3">
                    <StatusPill status={order.status} />
                  </span>
                  <a
                    className="inline-flex min-h-10 items-center justify-center rounded-sm border-[1.5px] border-ink bg-surface px-3 font-mono text-[0.75rem] font-semibold uppercase tracking-[0.06em] no-underline hover:bg-ink hover:text-canvas min-[48rem]:order-5"
                    href={`${ordersPath}/${encodeURIComponent(order.orderId)}`}
                    aria-label={t("ordersPage.trackOrder", { number: order.orderNumber })}
                  >
                    {t("ordersPage.track")}
                  </a>
                </span>
              </li>
            ))}
          </ul>
        </>
      ) : null}
      {load.state === "ready" ? (
        <Pager
          page={load.page}
          size={load.size}
          total={load.total}
          onPageChange={setPage}
          label={t("ordersPage.ordersPagination")}
        />
      ) : null}
    </section>
  );
}
