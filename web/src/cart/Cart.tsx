import type { Ref } from "react";
import { lineKey, type CartResponse } from "./cartApi";
import CartItemRow from "./CartItemRow";
import DiscountCodeField from "./DiscountCodeField";
import CartTotals from "./CartTotals";
import Button from "../ui/Button";
import StatusMessage from "../ui/StatusMessage";
import EmptyState, { EmptyNote, EmptyTitle } from "../ui/EmptyState";
import { t } from "../i18n/i18n";
import { useLanguage } from "../i18n/useLanguage";

export default function CartPanel({
  cart,
  isPending,
  error,
  onRetry,
  onUpdateQuantity,
  onRemoveItem,
  onApplyDiscount,
  onRemoveDiscount,
  headingRef,
  onClose,
  onCheckout,
}: {
  cart: CartResponse | null;
  isPending: boolean;
  error: string | null;
  onRetry: () => void;
  onUpdateQuantity: (productId: string, quantity: number, variantId?: string) => Promise<void>;
  onRemoveItem: (productId: string, variantId?: string) => Promise<void>;
  onApplyDiscount?: (code: string) => Promise<string | null>;
  onRemoveDiscount?: () => Promise<void>;
  headingRef?: Ref<HTMLHeadingElement>;
  onClose?: () => void;
  onCheckout?: () => void;
}) {
  useLanguage();
  const itemCount = cart?.items.reduce((total, item) => total + item.quantity, 0) ?? 0;

  return (
    <section id="cart" className="grid gap-4" aria-labelledby="cart-heading" aria-busy={isPending}>
      <div className="flex items-center justify-between gap-4 border-b border-border pb-4">
        <h2
          id="cart-heading"
          ref={headingRef}
          tabIndex={-1}
          className="text-xl font-extrabold tracking-[-0.02em] text-ink"
        >
          {t("cart.yourCart")}
        </h2>
        <div className="flex items-center gap-2">
          {cart !== null ? (
            <span className="rounded-[3px] border-[1.5px] border-ink bg-count-surface px-2.5 py-0.5 font-mono text-xs font-semibold text-ink">
              {itemCount} {itemCount === 1 ? "item" : "items"}
            </span>
          ) : null}
          {onClose === undefined ? null : (
            <button
              type="button"
              className="grid h-9 w-9 place-items-center rounded-full border-[1.5px] border-ink bg-surface text-lg font-extrabold text-ink hover:bg-surface-muted"
              onClick={onClose}
              aria-label={t("cart.closeCart")}
            >
              &times;
            </button>
          )}
        </div>
      </div>
      {isPending && cart === null ? (
        <StatusMessage tone="neutral">{t("cart.loadingCart")}</StatusMessage>
      ) : null}
      {isPending && cart !== null ? (
        <StatusMessage tone="pending">{t("cart.updatingCart")}</StatusMessage>
      ) : null}
      {error !== null ? (
        <div className="grid gap-3">
          <StatusMessage tone="error">{error}</StatusMessage>
          <Button onClick={onRetry} disabled={isPending}>
            {t("cart.reloadCart")}
          </Button>
        </div>
      ) : null}
      {cart !== null && cart.items.length === 0 ? (
        <EmptyState>
          <EmptyTitle>{t("cart.yourCartIsEmpty")}</EmptyTitle>
          <EmptyNote>{t("cart.productsYouAddFrom")}</EmptyNote>
        </EmptyState>
      ) : null}
      {cart !== null && cart.items.length > 0 ? (
        <>
          <ul className="grid list-none gap-3 p-0 m-0" aria-label={t("cart.cartItems")}>
            {cart.items.map((item) => (
              <CartItemRow
                key={lineKey(item)}
                item={item}
                isPending={isPending}
                onUpdateQuantity={onUpdateQuantity}
                onRemoveItem={onRemoveItem}
              />
            ))}
          </ul>
          {onApplyDiscount === undefined || onRemoveDiscount === undefined ? null : (
            <DiscountCodeField
              idPrefix="cart"
              cart={cart}
              disabled={isPending}
              onApply={onApplyDiscount}
              onRemove={onRemoveDiscount}
            />
          )}
          <CartTotals cart={cart} />
          {onCheckout === undefined ? null : (
            <Button className="w-full" onClick={onCheckout} disabled={isPending}>
              {t("cart.checkout")}
            </Button>
          )}
        </>
      ) : null}
    </section>
  );
}
