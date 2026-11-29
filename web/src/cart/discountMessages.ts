import { t } from "../i18n/i18n";

/** The words for a code the server refused or stopped honouring; null when the kind is not about a code. */
export function discountProblemMessage(kind: string): string | null {
  switch (kind) {
    case "discount-unknown":
      return t("discount.unknown");
    case "discount-inactive":
      return t("discount.inactive");
    case "discount-expired":
      return t("discount.expired");
    case "discount-used-up":
      return t("discount.usedUp");
    default:
      return null;
  }
}
