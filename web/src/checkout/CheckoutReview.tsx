import { useEffect, useRef, useState, type FormEvent } from "react";
import { lineKey, type CartResponse } from "../cart/cartApi";
import CartItemRow from "../cart/CartItemRow";
import CartTotals from "../cart/CartTotals";
import DiscountCodeField from "../cart/DiscountCodeField";
import Button from "../ui/Button";
import StatusMessage from "../ui/StatusMessage";
import ShippingForm from "./ShippingForm";
import { getLastAddress } from "../order/orderApi";
import {
  emptyAddress,
  trimmedAddress,
  validateAddress,
  type AddressErrors,
  type ShippingAddress,
} from "../order/address";
import EmptyState, { EmptyNote, EmptyTitle, emptyActionClassName } from "../ui/EmptyState";
import { t } from "../i18n/i18n";
import { useLanguage } from "../i18n/useLanguage";

type MutationIntent = {
  kind: "quantity" | "remove";
  productId: string;
  order: string[];
  control: HTMLElement | null;
  seenPending: boolean;
};

export default function CheckoutReview({
  cart,
  onBack,
  onUpdateQuantity,
  onRemoveItem,
  onApplyDiscount,
  onRemoveDiscount,
  isPending,
  error,
  onRetry,
  orderPending,
  orderError,
  onPlaceOrder,
}: {
  cart: CartResponse;
  onBack: () => void;
  onUpdateQuantity: (productId: string, quantity: number, variantId?: string) => Promise<void>;
  onRemoveItem: (productId: string, variantId?: string) => Promise<void>;
  onApplyDiscount?: (code: string) => Promise<string | null>;
  onRemoveDiscount?: () => Promise<void>;
  isPending: boolean;
  error: string | null;
  onRetry: () => void;
  orderPending: boolean;
  orderError: string | null;
  onPlaceOrder: (address: ShippingAddress, note: string) => Promise<void>;
}) {
  useLanguage();
  const headingRef = useRef<HTMLHeadingElement>(null);
  const sectionRef = useRef<HTMLElement>(null);
  const listRef = useRef<HTMLUListElement>(null);
  const emptyStateRef = useRef<HTMLHeadingElement>(null);
  const mutationIntentRef = useRef<MutationIntent | null>(null);
  const controlsDisabled = isPending || orderPending;
  const [address, setAddress] = useState<ShippingAddress>(emptyAddress);
  const [note, setNote] = useState("");
  const [errors, setErrors] = useState<AddressErrors>({});
  const [remembered, setRemembered] = useState(false);
  const touchedRef = useRef(false);

  // The owner is the only buyer, so the last address is offered again; typing first wins over the reply.
  useEffect(() => {
    let active = true;
    void getLastAddress().then((last) => {
      if (active && last !== null && !touchedRef.current) {
        setAddress(last);
        setRemembered(true);
      }
    });

    return () => {
      active = false;
    };
  }, []);

  function handleAddressChange(next: ShippingAddress) {
    touchedRef.current = true;
    setRemembered(false);
    setAddress(next);
  }

  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const found = validateAddress(address, note);
    setErrors(found);
    const first = (["fullName", "line", "city", "postalCode", "country", "note"] as const).find(
      (field) => found[field] !== undefined,
    );

    if (first !== undefined) {
      document.getElementById(`checkout-${first}`)?.focus();
      return;
    }

    void onPlaceOrder(trimmedAddress(address), note);
  }

  useEffect(() => {
    headingRef.current?.focus();
  }, []);

  useEffect(() => {
    const intent = mutationIntentRef.current;

    if (intent === null) {
      return;
    }

    if (isPending) {
      intent.seenPending = true;

      if (intent.control !== null && !sectionRef.current?.contains(document.activeElement)) {
        focusItemRow(listRef.current, intent.productId);
      }

      return;
    }

    if (!intent.seenPending) {
      return;
    }

    mutationIntentRef.current = null;

    const itemStillExists = cart.items.some((item) => lineKey(item) === intent.productId);

    if (intent.kind === "remove" && !itemStillExists) {
      if (cart.items.length === 0) {
        emptyStateRef.current?.focus();
      } else {
        focusAdjacentItem(listRef.current, intent.order, intent.productId);
      }

      return;
    }

    if (intent.control !== null) {
      if (intent.control.isConnected && !isDisabledControl(intent.control)) {
        intent.control.focus();
      } else {
        focusItemQuantity(listRef.current, intent.productId);
      }
    }
  }, [cart, isPending]);

  function captureIntent(kind: MutationIntent["kind"], productId: string): MutationIntent {
    const activeElement = document.activeElement;

    return {
      kind,
      productId,
      order: cart.items.map((item) => lineKey(item)),
      control:
        activeElement instanceof HTMLElement && sectionRef.current?.contains(activeElement)
          ? activeElement
          : null,
      seenPending: false,
    };
  }

  // The intent tracks a line by its key, which is the variant's ID when the line has one.
  function handleUpdateQuantity(productId: string, quantity: number, variantId?: string) {
    mutationIntentRef.current = captureIntent("quantity", variantId ?? productId);

    return variantId === undefined
      ? onUpdateQuantity(productId, quantity)
      : onUpdateQuantity(productId, quantity, variantId);
  }

  function handleRemoveItem(productId: string, variantId?: string) {
    mutationIntentRef.current = captureIntent("remove", variantId ?? productId);

    return variantId === undefined ? onRemoveItem(productId) : onRemoveItem(productId, variantId);
  }

  return (
    <section
      id="checkout"
      ref={sectionRef}
      className="grid min-w-0 gap-5 overflow-hidden rounded-sm border-[1.5px] border-ink bg-surface shadow-card"
      aria-labelledby="checkout-heading"
      aria-busy={controlsDisabled}
    >
      <div className="flex items-center justify-between gap-4 border-b border-border px-5 py-3">
        <Button variant="quiet" size="sm" onClick={onBack}>
          <span aria-hidden="true">&#8592;</span> {t("checkoutReview.backToMarket")}
        </Button>
      </div>
      <div className="grid gap-5 px-5 pb-6">
        <div className="grid gap-1.5">
          <p className="font-mono text-[0.75rem] font-medium uppercase tracking-[0.14em] text-muted">
            {t("checkoutReview.checkout")}
          </p>
          <h1
            id="checkout-heading"
            ref={headingRef}
            tabIndex={-1}
            className="text-[clamp(1.5rem,3vw,2.125rem)] leading-[1.15] tracking-[-0.025em] text-ink"
          >
            {t("checkoutReview.checkout")}
          </h1>
          <p className="max-w-prose text-muted">{t("checkoutReview.reviewAndEditYour")}</p>
        </div>
        {isPending ? (
          <StatusMessage tone="pending">{t("checkoutReview.updatingCart")}</StatusMessage>
        ) : null}
        {error !== null ? (
          <div className="grid gap-3">
            <StatusMessage tone="error">{error}</StatusMessage>
            <Button onClick={onRetry} disabled={isPending}>
              {t("checkoutReview.reloadCart")}
            </Button>
          </div>
        ) : null}
        {orderError !== null ? <StatusMessage tone="error">{orderError}</StatusMessage> : null}
        {cart.items.length === 0 ? (
          <EmptyState>
            <EmptyTitle as="h2" id="checkout-empty-heading" ref={emptyStateRef} tabIndex={-1}>
              {t("checkoutReview.yourCartIsEmpty")}
            </EmptyTitle>
            <EmptyNote>{t("checkoutReview.addAProductFrom")}</EmptyNote>
            <a className={emptyActionClassName} href="/">
              {t("checkoutReview.browseTheMarket")}
            </a>
          </EmptyState>
        ) : (
          <>
            <h2 id="checkout-items-heading" className="text-lg leading-[1.15] text-ink">
              {t("checkoutReview.items")}
            </h2>
            <ul
              ref={listRef}
              className="grid list-none gap-3 p-0 m-0"
              aria-labelledby="checkout-items-heading"
            >
              {cart.items.map((item) => (
                <CartItemRow
                  key={lineKey(item)}
                  item={item}
                  isPending={controlsDisabled}
                  onUpdateQuantity={handleUpdateQuantity}
                  onRemoveItem={handleRemoveItem}
                />
              ))}
            </ul>
            {onApplyDiscount === undefined || onRemoveDiscount === undefined ? null : (
              <DiscountCodeField
                idPrefix="checkout"
                cart={cart}
                disabled={controlsDisabled}
                onApply={onApplyDiscount}
                onRemove={onRemoveDiscount}
              />
            )}
            <CartTotals cart={cart} />
            <form noValidate className="grid gap-5" onSubmit={handleSubmit}>
              <ShippingForm
                address={address}
                note={note}
                errors={errors}
                remembered={remembered}
                disabled={orderPending}
                onAddressChange={handleAddressChange}
                onNoteChange={(value) => {
                  touchedRef.current = true;
                  setNote(value);
                }}
              />
              {orderPending ? (
                <StatusMessage tone="pending">{t("checkoutReview.placingYourOrder")}</StatusMessage>
              ) : null}
              <Button type="submit" disabled={controlsDisabled || error !== null}>
                {t("checkoutReview.placeOrder")}
              </Button>
            </form>
          </>
        )}
      </div>
    </section>
  );
}

function focusItemRow(list: HTMLUListElement | null, productId: string) {
  list?.querySelector<HTMLElement>(`[data-cart-item="${productId}"]`)?.focus();
}

function focusItemQuantity(list: HTMLUListElement | null, productId: string) {
  list
    ?.querySelector<HTMLElement>(`[data-cart-item="${productId}"]`)
    ?.querySelector<HTMLInputElement>('input[type="number"]')
    ?.focus();
}

function focusAdjacentItem(
  list: HTMLUListElement | null,
  order: string[],
  removedProductId: string,
) {
  const index = order.indexOf(removedProductId);
  const adjacentProductId = order[index + 1] ?? order[index - 1];

  if (adjacentProductId !== undefined) {
    focusItemQuantity(list, adjacentProductId);
  }
}

function isDisabledControl(element: HTMLElement): boolean {
  return (
    (element instanceof HTMLButtonElement ||
      element instanceof HTMLInputElement ||
      element instanceof HTMLSelectElement ||
      element instanceof HTMLTextAreaElement) &&
    element.disabled
  );
}
