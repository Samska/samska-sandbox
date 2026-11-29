import { useEffect, useRef, useState, type FormEvent, type KeyboardEvent } from "react";
import { listAllProducts, type ProductResponse } from "../catalog/catalogApi";
import { formatWhen } from "../orders/shipmentText";
import Button from "../ui/Button";
import FormField from "../ui/FormField";
import Pager from "../ui/Pager";
import StatusMessage from "../ui/StatusMessage";
import {
  adjustStock,
  getLowStockThreshold,
  listStockHistory,
  maxThreshold,
  reasonMaxLength,
  setLowStockThreshold,
  stockAfter,
  StockError,
  type StockAction,
  type StockMovement,
} from "./stockApi";
import { t } from "../i18n/i18n";
import { tRich } from "../i18n/rich";
import { useLanguage } from "../i18n/useLanguage";

type Load =
  | { state: "loading" }
  | { state: "error" }
  | { state: "ready"; products: ProductResponse[]; threshold: number };
type History =
  | { state: "loading" }
  | { state: "error" }
  | { state: "ready"; items: StockMovement[]; page: number; size: number; total: number };
type Notice = { tone: "success" | "error"; text: string } | null;

const actionLabels: Record<StockAction, string> = {
  get ADD() {
    return t("adminStock.addUnits");
  },
  get REMOVE() {
    return t("adminStock.removeUnits");
  },
  get SET() {
    return t("adminStock.setToExactNumber");
  },
};

export default function AdminStock() {
  useLanguage();
  const [load, setLoad] = useState<Load>({ state: "loading" });
  const [notice, setNotice] = useState<Notice>(null);
  const [adjusting, setAdjusting] = useState<ProductResponse | null>(null);
  const [historyOf, setHistoryOf] = useState<ProductResponse | null>(null);
  const [historyPage, setHistoryPage] = useState(1);
  const [history, setHistory] = useState<History>({ state: "loading" });
  const [reloadHistory, setReloadHistory] = useState(0);
  const headingRef = useRef<HTMLHeadingElement>(null);
  const historyHeadingRef = useRef<HTMLHeadingElement>(null);

  useEffect(() => {
    headingRef.current?.focus();
  }, []);

  useEffect(() => {
    let active = true;

    Promise.all([listAllProducts(), getLowStockThreshold()]).then(
      ([products, threshold]) => {
        if (active) {
          setLoad({ state: "ready", products: products.flatMap(stockItems), threshold });
        }
      },
      () => {
        if (active) {
          setLoad({ state: "error" });
        }
      },
    );

    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    if (historyOf === null) {
      return;
    }
    let active = true;
    setHistory((current) => (current.state === "ready" ? current : { state: "loading" }));

    listStockHistory(historyOf.id, historyPage).then(
      (result) => {
        if (active) {
          setHistory({
            state: "ready",
            items: result.items,
            page: result.page,
            size: result.size,
            total: result.total,
          });
        }
      },
      () => {
        if (active) {
          setHistory({ state: "error" });
        }
      },
    );

    return () => {
      active = false;
    };
  }, [historyOf, historyPage, reloadHistory]);

  function showHistory(product: ProductResponse) {
    setHistoryOf(product);
    setHistoryPage(1);
    setHistory({ state: "loading" });
    setReloadHistory((count) => count + 1);
    window.setTimeout(() => historyHeadingRef.current?.focus(), 0);
  }

  function saved(product: ProductResponse, movement: StockMovement) {
    setLoad((current) =>
      current.state === "ready"
        ? {
            ...current,
            products: current.products.map((candidate) =>
              candidate.id === product.id
                ? withStock(candidate, movement.stockAfter, current.threshold)
                : candidate,
            ),
          }
        : current,
    );
    const sign = movement.delta > 0 ? "+" : "−";
    setNotice({
      tone: "success",
      text: t("adminStock.stockSaved", {
        name: product.name,
        sign,
        amount: Math.abs(movement.delta),
        reason: movement.reason,
        after: movement.stockAfter,
      }),
    });
    setAdjusting(null);
    if (historyOf?.id === product.id) {
      setHistoryPage(1);
      setReloadHistory((count) => count + 1);
    }
  }

  function thresholdSaved(threshold: number) {
    setLoad((current) =>
      current.state === "ready"
        ? {
            ...current,
            threshold,
            products: current.products.map((product) =>
              withStock(product, product.stock ?? 0, threshold),
            ),
          }
        : current,
    );
    setNotice({
      tone: "success",
      text: t("adminStock.thresholdSaved", { threshold }),
    });
  }

  const sorted =
    load.state === "ready"
      ? [...load.products].sort(
          (a, b) => (a.stock ?? 0) - (b.stock ?? 0) || a.name.localeCompare(b.name),
        )
      : [];

  return (
    <section className="grid gap-5">
      <div>
        <p className="font-mono text-[0.75rem] font-semibold uppercase tracking-[0.12em] text-muted">
          {t("adminStock.admin")}
        </p>
        <h1
          ref={headingRef}
          tabIndex={-1}
          className="text-[clamp(2rem,5vw,3.25rem)] font-black uppercase leading-none"
        >
          {t("adminStock.stock")}
        </h1>
        <p className="mt-2 max-w-xl text-sm text-muted">{t("adminStock.productsThatAreRunning")}</p>
      </div>
      {notice !== null ? <StatusMessage tone={notice.tone}>{notice.text}</StatusMessage> : null}
      {load.state === "loading" ? (
        <StatusMessage tone="pending">{t("adminStock.loadingStock")}</StatusMessage>
      ) : null}
      {load.state === "error" ? (
        <StatusMessage tone="error">{t("adminStock.couldNotLoadThe")}</StatusMessage>
      ) : null}
      {load.state === "ready" ? (
        <>
          <ThresholdForm
            key={load.threshold}
            threshold={load.threshold}
            onSaved={thresholdSaved}
            onError={(text) => setNotice({ tone: "error", text })}
          />
          <ul className="m-0 grid list-none gap-3 p-0" aria-label={t("adminStock.productsByStock")}>
            {sorted.map((product) => (
              <StockRow
                key={product.id}
                product={product}
                onAdjust={() => {
                  setNotice(null);
                  setAdjusting(product);
                }}
                onHistory={() => showHistory(product)}
              />
            ))}
          </ul>
          {historyOf !== null ? (
            <section
              aria-labelledby="stock-history-heading"
              className="grid gap-3 rounded-sm border-[1.5px] border-ink bg-surface p-4 shadow-card"
            >
              <h2
                id="stock-history-heading"
                ref={historyHeadingRef}
                tabIndex={-1}
                className="text-lg font-bold"
              >
                {t("adminStock.historyTitle", { name: historyOf.name })}
              </h2>
              {history.state === "loading" ? (
                <StatusMessage tone="pending">{t("adminStock.loadingHistory")}</StatusMessage>
              ) : null}
              {history.state === "error" ? (
                <StatusMessage tone="error">{t("adminStock.couldNotLoadThe2")}</StatusMessage>
              ) : null}
              {history.state === "ready" ? (
                <>
                  <ul className="m-0 grid list-none gap-2 p-0">
                    {history.items.map((movement) => (
                      <li
                        key={movement.id}
                        className="grid grid-cols-[auto_auto_1fr_auto] items-baseline gap-x-3 gap-y-0.5 border-b border-border pb-2 max-[39.99rem]:grid-cols-[auto_auto_1fr]"
                      >
                        <span className="font-mono text-sm text-muted">
                          {formatWhen(movement.createdAt)}
                        </span>
                        <b className="font-mono">
                          {movement.delta > 0 ? "+" : "−"}
                          {Math.abs(movement.delta)}
                        </b>
                        <span>
                          {movement.reason}{" "}
                          <span className="text-sm text-muted">· {movement.actor}</span>
                        </span>
                        <span className="font-mono text-sm text-muted">
                          → {movement.stockAfter}
                        </span>
                      </li>
                    ))}
                  </ul>
                  <Pager
                    page={history.page}
                    size={history.size}
                    total={history.total}
                    label={t("adminStock.historyPages")}
                    onPageChange={setHistoryPage}
                  />
                  <p className="text-sm text-muted">
                    {t("adminStock.appendOnlyOrdersCancellations")}
                  </p>
                </>
              ) : null}
            </section>
          ) : null}
        </>
      ) : null}
      {adjusting !== null ? (
        <AdjustDialog
          product={adjusting}
          onClose={() => setAdjusting(null)}
          onSaved={(movement) => saved(adjusting, movement)}
        />
      ) : null}
    </section>
  );
}

/**
 * A Product with variants keeps no stock of its own: each variant is listed (and adjusted, and has its history)
 * as its own row, under the variant's ID. A Product without variants is one row.
 */
function stockItems(product: ProductResponse): ProductResponse[] {
  const variants = product.variants ?? [];

  if (variants.length === 0) {
    return [product];
  }

  return variants.map((variant) => ({
    ...product,
    id: variant.id,
    name: `${product.name} · ${variant.size} / ${variant.colour}`,
    stock: variant.stock,
    lowStock: variant.lowStock,
    variants: [],
  }));
}

function withStock(product: ProductResponse, stock: number, threshold: number): ProductResponse {
  return { ...product, stock, lowStock: stock > 0 && stock <= threshold };
}

function StockRow({
  product,
  onAdjust,
  onHistory,
}: {
  product: ProductResponse;
  onAdjust: () => void;
  onHistory: () => void;
}) {
  useLanguage();
  const stock = product.stock ?? 0;
  const [label, tone] =
    stock === 0
      ? [t("adminStock.soldOut"), "bg-ink text-canvas"]
      : product.lowStock === true
        ? [t("adminStock.low"), "bg-pending-surface text-ink"]
        : ["OK", "bg-success-surface text-success"];

  return (
    <li className="grid items-center gap-3 rounded-sm border-[1.5px] border-ink bg-surface p-3 min-[40rem]:grid-cols-[1fr_auto]">
      <div className="grid gap-1">
        <h2 className="text-base font-bold leading-tight">{product.name}</h2>
        <div className="flex flex-wrap items-center gap-2">
          <span className="font-mono">{t("adminStock.units", { count: stock })}</span>
          <span
            className={`rounded-[3px] border-[1.5px] border-ink px-1.5 font-mono text-[0.7rem] font-semibold uppercase ${tone}`}
          >
            {label}
          </span>
        </div>
      </div>
      <div className="flex flex-wrap items-center gap-2">
        <div
          role="img"
          aria-label={t("adminStock.units", { count: stock })}
          className="h-2.5 w-24 overflow-hidden rounded-full border-[1.5px] border-ink bg-surface-muted"
        >
          <div
            className={`h-full ${stock === 0 ? "bg-danger" : product.lowStock === true ? "bg-brand" : "bg-success"}`}
            style={{ width: `${Math.min(100, stock * 5)}%` }}
          />
        </div>
        <Button
          size="sm"
          onClick={onAdjust}
          aria-label={t("adminStock.adjustFor", { name: product.name })}
        >
          {t("adminStock.adjust")}
        </Button>
        <Button
          size="sm"
          variant="secondary"
          onClick={onHistory}
          aria-label={t("adminStock.historyFor", { name: product.name })}
        >
          {t("adminStock.history")}
        </Button>
      </div>
    </li>
  );
}

function ThresholdForm({
  threshold,
  onSaved,
  onError,
}: {
  threshold: number;
  onSaved: (threshold: number) => void;
  onError: (text: string) => void;
}) {
  useLanguage();
  const [value, setValue] = useState(String(threshold));
  const [pending, setPending] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function submit(event: FormEvent) {
    event.preventDefault();
    const number = Number(value);

    if (value.trim() === "" || !Number.isInteger(number) || number < 0 || number > maxThreshold) {
      setError(t("adminStock.thresholdRange", { max: maxThreshold }));
      return;
    }
    setError(null);
    setPending(true);

    try {
      onSaved(await setLowStockThreshold(number));
    } catch {
      onError(t("adminStock.couldNotSaveThe"));
    } finally {
      setPending(false);
    }
  }

  return (
    <form
      noValidate
      onSubmit={(event) => void submit(event)}
      className="flex flex-wrap items-end gap-3 rounded-sm border-[1.5px] border-ink bg-surface p-4"
    >
      <div className="max-w-[14rem]">
        <FormField id="stock-threshold" label={t("adminStock.lowStockThreshold")} error={error}>
          {(control) => (
            <input
              {...control}
              type="number"
              inputMode="numeric"
              min={0}
              max={maxThreshold}
              value={value}
              onChange={(event) => setValue(event.target.value)}
              aria-describedby={[control["aria-describedby"], "stock-threshold-hint"]
                .filter(Boolean)
                .join(" ")}
            />
          )}
        </FormField>
        <span id="stock-threshold-hint" className="text-sm text-muted">
          {t("adminStock.productsAtOrBelow")}
        </span>
      </div>
      <Button type="submit" size="sm" disabled={pending}>
        {t("adminStock.saveThreshold")}
      </Button>
    </form>
  );
}

function AdjustDialog({
  product,
  onClose,
  onSaved,
}: {
  product: ProductResponse;
  onClose: () => void;
  onSaved: (movement: StockMovement) => void;
}) {
  useLanguage();
  const current = product.stock ?? 0;
  const [action, setAction] = useState<StockAction>("ADD");
  const [quantity, setQuantity] = useState("1");
  const [reason, setReason] = useState("");
  const [errors, setErrors] = useState<{ quantity?: string; reason?: string }>({});
  const [failure, setFailure] = useState<string | null>(null);
  const [pending, setPending] = useState(false);
  const dialogRef = useRef<HTMLDivElement>(null);
  const openerRef = useRef<Element | null>(document.activeElement);

  useEffect(() => {
    const opener = openerRef.current;
    dialogRef.current?.querySelector<HTMLElement>("select, input")?.focus();

    return () => {
      if (opener instanceof HTMLElement && opener.isConnected) {
        opener.focus();
      }
    };
  }, []);

  const number = Number(quantity);
  const after = quantity.trim() === "" ? null : stockAfter(current, action, number);

  function onKeyDown(event: KeyboardEvent<HTMLDivElement>) {
    if (event.key === "Escape") {
      event.stopPropagation();
      onClose();
      return;
    }
    if (event.key !== "Tab") {
      return;
    }
    const focusable = [
      ...(dialogRef.current?.querySelectorAll<HTMLElement>(
        "select, input, button:not([disabled])",
      ) ?? []),
    ];
    const first = focusable[0];
    const last = focusable[focusable.length - 1];

    if (event.shiftKey && document.activeElement === first) {
      event.preventDefault();
      last?.focus();
    } else if (!event.shiftKey && document.activeElement === last) {
      event.preventDefault();
      first?.focus();
    }
  }

  async function submit(event: FormEvent) {
    event.preventDefault();
    const found: { quantity?: string; reason?: string } = {};

    if (quantity.trim() === "" || stockAfter(current, action, number) === null) {
      found.quantity =
        action === "SET" ? t("adminStock.enterAWholeNumber") : t("adminStock.enterAWholeNumber2");
    }
    if (reason.trim() === "") {
      found.reason = t("adminStock.reasonRequired");
    } else if (reason.trim().length > reasonMaxLength) {
      found.reason = t("adminStock.reasonMax", { max: reasonMaxLength });
    }
    setErrors(found);
    setFailure(null);

    if (found.quantity !== undefined || found.reason !== undefined) {
      document
        .getElementById(found.quantity !== undefined ? "adjust-quantity" : "adjust-reason")
        ?.focus();
      return;
    }
    setPending(true);

    try {
      onSaved(await adjustStock(product.id, action, number, reason.trim()));
    } catch (error) {
      setFailure(
        error instanceof StockError && error.kind === "bad-request"
          ? t("adminStock.theStockCannotChange")
          : t("adminStock.couldNotSaveThe2"),
      );
      setPending(false);
    }
  }

  return (
    <div className="fixed inset-0 z-40 grid place-items-center bg-ink/60 p-4" onMouseDown={onClose}>
      <div
        ref={dialogRef}
        role="dialog"
        aria-modal="true"
        aria-labelledby="adjust-heading"
        onKeyDown={onKeyDown}
        onMouseDown={(event) => event.stopPropagation()}
        className="w-full max-w-md"
      >
        <form
          noValidate
          onSubmit={(event) => void submit(event)}
          className="grid gap-4 rounded-sm border-[1.5px] border-ink bg-surface p-5 shadow-card"
        >
          <h2 id="adjust-heading" className="text-xl font-bold">
            {t("adminStock.adjustTitle", { name: product.name })}
          </h2>
          <p className="text-muted">
            {tRich("adminStock.currentStock", {
              value: <b className="font-mono text-ink">{current}</b>,
            })}
          </p>
          <FormField id="adjust-action" label={t("adminStock.action")} error={null}>
            {(control) => (
              <select
                {...control}
                value={action}
                onChange={(event) => setAction(event.target.value as StockAction)}
              >
                {(Object.keys(actionLabels) as StockAction[]).map((value) => (
                  <option key={value} value={value}>
                    {actionLabels[value]}
                  </option>
                ))}
              </select>
            )}
          </FormField>
          <FormField
            id="adjust-quantity"
            label={t("adminStock.quantity")}
            error={errors.quantity ?? null}
          >
            {(control) => (
              <input
                {...control}
                type="number"
                inputMode="numeric"
                min={0}
                value={quantity}
                onChange={(event) => setQuantity(event.target.value)}
              />
            )}
          </FormField>
          <FormField
            id="adjust-reason"
            label={t("adminStock.reasonLabel")}
            error={errors.reason ?? null}
          >
            {(control) => (
              <input
                {...control}
                type="text"
                maxLength={reasonMaxLength + 1}
                value={reason}
                onChange={(event) => setReason(event.target.value)}
              />
            )}
          </FormField>
          <p>
            {tRich("adminStock.newStock", {
              value: (
                <b className="font-mono" data-testid="new-stock">
                  {after ?? "—"}
                </b>
              ),
            })}
          </p>
          {failure !== null ? <StatusMessage tone="error">{failure}</StatusMessage> : null}
          <div className="flex flex-wrap gap-3">
            <Button type="submit" disabled={pending}>
              {t("adminStock.saveAdjustment")}
            </Button>
            <Button variant="quiet" onClick={onClose} disabled={pending}>
              {t("adminStock.cancel")}
            </Button>
          </div>
        </form>
      </div>
    </div>
  );
}
