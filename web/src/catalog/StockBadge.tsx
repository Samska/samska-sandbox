import type { ProductResponse } from "./catalogApi";
import { useLanguage } from "../i18n/useLanguage";
import { t } from "../i18n/i18n";

export const lowStockThreshold = 5;

export function isSoldOut(product: ProductResponse): boolean {
  return product.stock === 0;
}

/**
 * In stock, "N left" when the server says it is running low (its threshold is an Admin setting), or Sold out.
 * Servers that do not send {@code lowStock} fall back to five or fewer. Nothing is shown without stock.
 */
export default function StockBadge({ product }: { product: ProductResponse }) {
  useLanguage();
  const stock = product.stock;

  if (stock === undefined) {
    return null;
  }

  const [label, className] =
    stock === 0
      ? [t("stockBadge.soldOut"), "bg-ink text-canvas"]
      : (product.lowStock ?? stock <= lowStockThreshold)
        ? [t("stockBadge.left", { count: stock }), "bg-pending-surface text-ink"]
        : [t("stockBadge.inStock"), "bg-surface text-ink"];

  return (
    <span
      className={`inline-block rounded-[3px] border-[1.5px] border-ink px-1.5 py-0.5 font-mono text-[0.7rem] font-semibold uppercase tracking-[0.06em] ${className}`}
    >
      {label}
    </span>
  );
}
