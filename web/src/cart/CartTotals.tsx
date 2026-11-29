import { formatAmount } from "../formatAmount";
import type { CartResponse } from "./cartApi";
import { t } from "../i18n/i18n";
import { useLanguage } from "../i18n/useLanguage";

/** Subtotal, discount and total as the server computed them; a Cart without a discount shows only the total. */
export default function CartTotals({ cart }: { cart: CartResponse }) {
  useLanguage();
  const discount = cart.discount ?? 0;
  const showDiscount =
    discount > 0 && cart.discountCode !== undefined && cart.discountCode !== null;

  return (
    <dl className="grid gap-1.5 rounded-sm bg-surface-muted px-4 py-3.5">
      {showDiscount ? (
        <>
          <div className="flex items-baseline justify-between gap-4">
            <dt className="text-sm text-muted">{t("cartTotals.subtotal")}</dt>
            <dd className="m-0">{formatAmount(cart.subtotal ?? cart.total + discount)}</dd>
          </div>
          <div className="flex items-baseline justify-between gap-4">
            <dt className="text-sm text-muted">
              {t("cartTotals.discountCode", { code: cart.discountCode ?? "" })}
            </dt>
            <dd className="m-0">&minus;{formatAmount(discount)}</dd>
          </div>
        </>
      ) : null}
      <div className="flex items-baseline justify-between gap-4">
        <dt className="text-sm font-bold uppercase tracking-[0.12em] text-muted">
          {t("cartTotals.total")}
        </dt>
        <dd className="m-0 text-2xl font-extrabold tracking-[-0.02em] text-ink">
          {formatAmount(cart.total)}
        </dd>
      </div>
    </dl>
  );
}
