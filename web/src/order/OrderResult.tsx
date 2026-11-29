import { useEffect, useRef, useState } from "react";
import { formatAmount } from "../formatAmount";
import Button from "../ui/Button";
import { formatWhen } from "../orders/shipmentText";
import ShipTo from "./ShipTo";
import type { OrderResponse } from "./orderApi";
import { t } from "../i18n/i18n";
import { useLanguage } from "../i18n/useLanguage";

export default function OrderResult({
  order,
  onBackToMarket,
  onBackToCheckout,
}: {
  order: OrderResponse;
  onBackToMarket: () => void;
  onBackToCheckout: () => void;
}) {
  useLanguage();
  const headingRef = useRef<HTMLHeadingElement>(null);
  // The Order was placed a moment ago, so the receipt is dated when this screen first shows.
  const [placedAt] = useState(() => new Date().toISOString());
  useEffect(() => {
    headingRef.current?.focus();
  }, []);

  return (
    <section
      aria-labelledby="order-result-heading"
      className="mx-auto w-full max-w-[40rem] overflow-hidden rounded-sm border-[1.5px] border-ink bg-surface shadow-card print:border-0 print:shadow-none"
    >
      <div className="grid gap-2 px-5 pb-4 pt-5">
        <span className="-rotate-2 justify-self-start rounded-[4px] border-[2.5px] border-success px-2.5 py-0.5 font-black uppercase tracking-[0.08em] text-success [font-stretch:90%]">
          {t("orderResult.orderPlaced")}
        </span>
        <h1
          id="order-result-heading"
          ref={headingRef}
          tabIndex={-1}
          className="w-fit font-mono text-[0.75rem] font-medium uppercase tracking-[0.12em] text-muted"
        >
          {t("orderResult.orderCreated")}
        </h1>
        <div className="flex flex-wrap items-center gap-3">
          <p
            className="font-mono text-[clamp(1.7rem,7vw,2.4rem)] font-semibold"
            aria-label={t("orderResult.orderNumberLabel", { number: order.orderNumber })}
          >
            {order.orderNumber}
          </p>
          <span className="print:hidden">
            <CopyButton value={order.orderNumber} />
          </span>
        </div>
        <p className="font-mono text-[0.78rem] text-muted">{formatWhen(placedAt)}</p>
      </div>
      <hr className="m-0 border-0 border-t-2 border-dashed border-ink" />
      <div className="grid gap-3 px-5 pb-5 pt-4">
        <h2 className="sr-only">{t("orderResult.orderedItems")}</h2>
        <ul className="m-0 grid list-none gap-2 p-0">
          {order.items.map((item) => (
            <li
              key={`${item.productId}-${item.variant ?? ""}`}
              className="flex min-w-0 flex-wrap justify-between gap-x-4"
            >
              <span>
                {item.name}
                {item.variant ? <span className="text-muted"> ({item.variant})</span> : null}{" "}
                <span className="font-mono text-sm text-muted">
                  {t("orderResult.lineDetail", {
                    quantity: item.quantity,
                    price: formatAmount(item.unitPrice),
                  })}
                </span>
              </span>
              <strong>{formatAmount(item.lineSubtotal)}</strong>
            </li>
          ))}
        </ul>
        {order.discountCode != null && (order.discount ?? 0) > 0 ? (
          <dl className="m-0 grid gap-1 border-t-[1.5px] border-ink pt-2.5 text-sm">
            <div className="flex justify-between gap-4">
              <dt>{t("orderResult.subtotal")}</dt>
              <dd className="m-0">{formatAmount(order.subtotal ?? order.total)}</dd>
            </div>
            <div className="flex justify-between gap-4">
              <dt>{t("orderResult.discountCode", { code: order.discountCode ?? "" })}</dt>
              <dd className="m-0">&minus;{formatAmount(order.discount ?? 0)}</dd>
            </div>
          </dl>
        ) : null}
        <p className="flex justify-between gap-4 border-t-[1.5px] border-ink pt-2.5 text-lg font-bold">
          {t("orderResult.orderTotal", { total: formatAmount(order.total) })}
        </p>
        <ShipTo address={order.shippingAddress} note={order.note} />
        <p className="text-sm text-muted">{t("orderResult.thisIsADemo")}</p>
        <div className="flex flex-wrap items-center gap-3 print:hidden">
          <Button onClick={() => window.print()}>{t("orderResult.printReceipt")}</Button>
          <a
            className="inline-flex min-h-11 items-center justify-center rounded-sm border-[1.5px] border-ink bg-brand px-4 font-mono text-[0.8rem] font-semibold uppercase tracking-[0.06em] text-on-brand no-underline shadow-[0_3px_0_var(--color-ink)]"
            href={`/orders/${encodeURIComponent(order.orderId)}`}
          >
            {t("orderResult.trackThisOrder")}
          </a>
          <Button variant="secondary" onClick={onBackToMarket}>
            {t("orderResult.backToMarket")}
          </Button>
          <Button variant="quiet" onClick={onBackToCheckout}>
            {t("orderResult.backToCheckout")}
          </Button>
        </div>
      </div>
    </section>
  );
}

function CopyButton({ value }: { value: string }) {
  useLanguage();
  const [state, setState] = useState<"idle" | "copied" | "failed">("idle");
  return (
    <Button
      variant="secondary"
      size="sm"
      onClick={() => {
        navigator.clipboard.writeText(value).then(
          () => setState("copied"),
          () => setState("failed"),
        );
      }}
    >
      {state === "copied"
        ? t("orderResult.copied")
        : state === "failed"
          ? t("orderResult.copyFailed")
          : t("orderResult.copy")}
    </Button>
  );
}
