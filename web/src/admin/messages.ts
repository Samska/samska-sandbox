import { CatalogApiError } from "../catalog/catalogApi";
import { t } from "../i18n/i18n";

export function isNetworkError(error: unknown): boolean {
  return error instanceof CatalogApiError && error.kind === "network";
}

export function adminLoadErrorMessage(error: unknown): string {
  if (error instanceof CatalogApiError && error.kind === "network") {
    return t("messages.theProductServiceCould");
  }

  if (error instanceof CatalogApiError && error.kind === "invalid-response") {
    return t("messages.theProductServiceReturned");
  }

  return t("messages.theProductServiceFailed");
}

export function adminRefreshErrorMessage(): string {
  return t("messages.theChangeWasSaved");
}

export function adminSaveErrorMessage(error: unknown): string {
  if (error instanceof CatalogApiError) {
    if (error.kind === "bad-request") {
      return t("messages.checkTheProductName");
    }

    if (error.kind === "not-found") {
      return t("messages.thisProductNoLonger");
    }

    if (error.kind === "network") {
      return t("messages.theProductServiceCould");
    }

    if (error.kind === "invalid-response") {
      return t("messages.theProductServiceReturned");
    }
  }

  return t("messages.theProductServiceFailed");
}

export function adminMediaErrorMessage(error: unknown): string {
  if (error instanceof CatalogApiError) {
    if (error.kind === "storage-full") {
      return t("messages.productImageStorageIs");
    }

    if (error.kind === "too-large") {
      return t("messages.theImageWasRejected");
    }

    if (error.kind === "unsupported-media") {
      return t("messages.onlyJPEGImagesAre");
    }

    if (error.kind === "bad-request") {
      return t("messages.theImageCouldNot");
    }

    if (error.kind === "not-found") {
      return t("messages.thisProductNoLonger");
    }

    if (error.kind === "network") {
      return t("messages.theProductServiceCould2");
    }

    if (error.kind === "invalid-response") {
      return t("messages.theProductServiceReturned");
    }
  }

  return t("messages.theProductServiceFailed");
}

export function adminDeleteErrorMessage(error: unknown): string {
  if (error instanceof CatalogApiError) {
    if (error.kind === "conflict") {
      return t("messages.thisProductIsIn");
    }

    if (error.kind === "not-found") {
      return t("messages.thisProductNoLonger");
    }

    if (error.kind === "network") {
      return t("messages.theProductServiceCould");
    }

    if (error.kind === "invalid-response") {
      return t("messages.theProductServiceReturned");
    }
  }

  return t("messages.theProductServiceFailed");
}
