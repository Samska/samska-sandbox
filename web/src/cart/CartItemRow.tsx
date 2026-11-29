import { useEffect, useState, type KeyboardEvent } from "react";
import { lineKey, type CartItemResponse } from "./cartApi";
import { formatAmount } from "../formatAmount";
import Button from "../ui/Button";
import { t } from "../i18n/i18n";
import { useLanguage } from "../i18n/useLanguage";

export default function CartItemRow({
  item,
  isPending,
  onUpdateQuantity,
  onRemoveItem,
}: {
  item: CartItemResponse;
  isPending: boolean;
  onUpdateQuantity: (productId: string, quantity: number, variantId?: string) => Promise<void>;
  onRemoveItem: (productId: string, variantId?: string) => Promise<void>;
}) {
  useLanguage();
  const [quantity, setQuantity] = useState(String(item.quantity));
  const [validationError, setValidationError] = useState<string | null>(null);
  const quantityInputId = `cart-quantity-${lineKey(item)}`;
  const quantityErrorId = `${quantityInputId}-error`;

  useEffect(() => {
    setQuantity(String(item.quantity));
  }, [item.quantity]);

  function commitQuantity(nextQuantity: number) {
    if (!Number.isInteger(nextQuantity) || nextQuantity < 1) {
      setValidationError(t("cartItemRow.quantityMin"));
      return;
    }

    setValidationError(null);

    if (nextQuantity === item.quantity) {
      setQuantity(String(item.quantity));
      return;
    }

    void (!item.variantId
      ? onUpdateQuantity(item.productId, nextQuantity)
      : onUpdateQuantity(item.productId, nextQuantity, item.variantId));
  }

  function handleQuantityKeyDown(event: KeyboardEvent<HTMLInputElement>) {
    if (event.key === "Enter") {
      event.preventDefault();
      commitQuantity(Number(quantity));
    }

    if (event.key === "Escape") {
      setValidationError(null);
      setQuantity(String(item.quantity));
    }
  }

  return (
    <li
      data-cart-item={lineKey(item)}
      tabIndex={-1}
      className="grid gap-3 rounded-sm border-[1.5px] border-ink bg-surface p-3.5"
    >
      <div className="flex items-start justify-between gap-3">
        <div className="grid gap-0.5">
          <h3 className="font-bold leading-snug text-ink">{item.name}</h3>
          {item.variant ? <p className="text-sm text-muted">{item.variant}</p> : null}
          <p className="text-sm text-muted">
            {t("cartItemRow.each", { price: formatAmount(item.unitPrice) })}
          </p>
        </div>
        <Button
          variant="danger"
          size="sm"
          onClick={() =>
            void (!item.variantId
              ? onRemoveItem(item.productId)
              : onRemoveItem(item.productId, item.variantId))
          }
          disabled={isPending}
          aria-label={
            item.variant
              ? t("cartItemRow.removeVariant", { name: item.name, variant: item.variant })
              : t("cartItemRow.removeName", { name: item.name })
          }
        >
          {t("cartItemRow.remove")}
        </Button>
      </div>
      <div className="flex items-center justify-between gap-3">
        <div className="grid gap-1">
          <label className="sr-only" htmlFor={quantityInputId}>
            {t("cartItemRow.quantityFor", { name: item.name })}
            {item.variant ? `, ${item.variant}` : ""}
          </label>
          <div className="inline-flex items-center overflow-hidden rounded-sm border-[1.5px] border-ink">
            <button
              type="button"
              className="grid h-10 w-10 place-items-center text-lg font-bold text-ink hover:bg-count-surface"
              onClick={() => commitQuantity(item.quantity - 1)}
              disabled={isPending || item.quantity <= 1}
              aria-label={t("cartItemRow.decrease", { name: item.name })}
            >
              &#8722;
            </button>
            <input
              id={quantityInputId}
              type="number"
              min="1"
              step="1"
              inputMode="numeric"
              className="h-10 w-12 border-x-[1.5px] border-ink font-mono bg-surface text-center font-bold"
              value={quantity}
              onChange={(event) => setQuantity(event.target.value)}
              onBlur={() => commitQuantity(Number(quantity))}
              onKeyDown={handleQuantityKeyDown}
              disabled={isPending}
              aria-invalid={validationError !== null}
              aria-describedby={validationError !== null ? quantityErrorId : undefined}
            />
            <button
              type="button"
              className="grid h-10 w-10 place-items-center text-lg font-bold text-ink hover:bg-count-surface"
              onClick={() => commitQuantity(item.quantity + 1)}
              disabled={isPending}
              aria-label={t("cartItemRow.increase", { name: item.name })}
            >
              +
            </button>
          </div>
        </div>
        <div className="grid justify-items-end gap-0.5">
          <span className="font-mono text-[0.6875rem] font-medium uppercase tracking-[0.12em] text-muted">
            {t("cartItemRow.subtotal")}
          </span>
          <span className="text-base font-extrabold text-ink">
            {formatAmount(item.lineSubtotal)}
          </span>
        </div>
      </div>
      {validationError !== null ? (
        <p id={quantityErrorId} className="font-bold">
          {validationError}
        </p>
      ) : null}
    </li>
  );
}
