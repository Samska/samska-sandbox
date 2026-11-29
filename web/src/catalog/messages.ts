import { t } from "../i18n/i18n";
import { CatalogApiError } from "./catalogApi";
import { CartApiError } from "../cart/cartApi";
import { discountProblemMessage } from "../cart/discountMessages";

export function catalogBrowseErrorMessage(error: unknown): string {
  if (error instanceof CatalogApiError && error.kind === "network") {
    return t("catalogMessages.productUnreachable");
  }

  return generalErrorMessage(error);
}

export function discountErrorMessage(error: unknown): string {
  if (error instanceof CartApiError) {
    if (error.kind === "bad-request") {
      return t("catalogMessages.addItemFirst");
    }

    const problem = discountProblemMessage(error.kind);

    if (problem !== null) {
      return problem;
    }
  }

  return cartErrorMessage(error);
}

export function cartErrorMessage(error: unknown): string {
  if (error instanceof CartApiError) {
    if (error.kind === "bad-request") {
      return t("catalogMessages.cartBadRequest");
    }

    if (error.kind === "not-found") {
      return t("catalogMessages.notFound");
    }

    if (error.kind === "out-of-stock") {
      return error.available === 0 || error.available === null
        ? t("catalogMessages.soldOut")
        : t("catalogMessages.onlyLeft", { available: error.available });
    }

    if (error.kind === "network") {
      return t("catalogMessages.cartUnreachable");
    }

    if (error.kind === "invalid-response") {
      return t("catalogMessages.cartUnexpected");
    }
  }

  return t("catalogMessages.cartFailed");
}

function generalErrorMessage(error: unknown): string {
  if (error instanceof CatalogApiError && error.kind === "network") {
    return t("catalogMessages.productUnreachable");
  }

  if (error instanceof CatalogApiError && error.kind === "invalid-response") {
    return t("catalogMessages.productUnexpected");
  }

  return t("catalogMessages.productFailed");
}
