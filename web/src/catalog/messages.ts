import { CatalogApiError } from "./catalogApi";
import { CartApiError } from "../cart/cartApi";
import { discountProblemMessage } from "../cart/discountMessages";

export function catalogBrowseErrorMessage(error: unknown): string {
  if (error instanceof CatalogApiError && error.kind === "network") {
    return "The Product service could not be reached. Try again.";
  }

  return generalErrorMessage(error);
}

export function discountErrorMessage(error: unknown): string {
  if (error instanceof CartApiError) {
    if (error.kind === "bad-request") {
      return "Add an item to your Cart before using a code.";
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
      return "The Cart request was invalid. Check the quantity and try again.";
    }

    if (error.kind === "not-found") {
      return "The Product or Cart item was not found.";
    }

    if (error.kind === "out-of-stock") {
      return error.available === 0 || error.available === null
        ? "That Product is sold out."
        : `Only ${error.available} left in stock. Lower the quantity.`;
    }

    if (error.kind === "network") {
      return "The Cart service could not be reached. Try again.";
    }

    if (error.kind === "invalid-response") {
      return "The Cart service returned an unexpected response. Try again.";
    }
  }

  return "The Cart service failed. Try again.";
}

function generalErrorMessage(error: unknown): string {
  if (error instanceof CatalogApiError && error.kind === "network") {
    return "The Product service could not be reached. Try again.";
  }

  if (error instanceof CatalogApiError && error.kind === "invalid-response") {
    return "The Product service returned an unexpected response. Try again.";
  }

  return "The Product service failed. Try again.";
}
