import { t } from "../i18n/i18n";
import { OrderApiError } from "./orderApi";

/** Read at use time, so it follows the language. */
export function unconfirmedOrderMessage(): string {
  return t("orderMessages.unconfirmed");
}

export function orderErrorMessage(error: unknown): string {
  if (!(error instanceof OrderApiError)) return unconfirmedOrderMessage();
  switch (error.kind) {
    case "cart-changed":
      return t("orderMessages.cartChanged");
    case "out-of-stock":
      return t("orderMessages.outOfStock");
    case "discount-rejected":
      return t("orderMessages.discountRejected");
    case "bad-request":
      return t("orderMessages.badRequest");
    default:
      return unconfirmedOrderMessage();
  }
}

/** Whether the server may still have placed the Order, so the same request ID must be kept. */
export function isUnconfirmedOrderError(error: unknown): boolean {
  return (
    !(error instanceof OrderApiError) ||
    ["network", "server", "invalid-response"].includes(error.kind)
  );
}
