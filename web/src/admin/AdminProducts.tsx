import { useEffect, useRef, useState } from "react";
import {
  CatalogApiError,
  deleteProduct,
  listAllProducts,
  type ProductResponse,
} from "../catalog/catalogApi";
import ProductMedia from "../catalog/ProductMedia";
import StockBadge from "../catalog/StockBadge";
import { hasCuratedMedia } from "../catalog/mediaCatalog";
import { formatAmount } from "../formatAmount";
import Button from "../ui/Button";
import FormField from "../ui/FormField";
import StatusMessage from "../ui/StatusMessage";
import {
  adminDeleteErrorMessage,
  adminLoadErrorMessage,
  adminRefreshErrorMessage,
} from "./messages";
import EmptyState, { EmptyNote, EmptyTitle, emptyActionClassName } from "../ui/EmptyState";
import { t } from "../i18n/i18n";
import { useLanguage } from "../i18n/useLanguage";

type FocusTarget =
  | { kind: "delete-button"; productId: string }
  | { kind: "confirm-cancel"; productId: string }
  | { kind: "products-heading" };

const PRODUCTS_HEADING_ID = "admin-products-heading";

export default function AdminProducts() {
  useLanguage();
  const [products, setProducts] = useState<ProductResponse[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [searchTerm, setSearchTerm] = useState("");
  const [notice, setNotice] = useState<string | null>(null);
  const [confirmingDeleteId, setConfirmingDeleteId] = useState<string | null>(null);
  const [isDeleting, setIsDeleting] = useState(false);
  const [deleteError, setDeleteError] = useState<string | null>(null);
  const [deleteIsConflict, setDeleteIsConflict] = useState(false);
  const pendingFocusRef = useRef<FocusTarget | null>(null);
  const isBusy = isLoading || isDeleting;

  useEffect(() => {
    void refreshProducts();
  }, []);

  useEffect(() => {
    if (isBusy) {
      return;
    }

    const target = pendingFocusRef.current;

    if (target === null) {
      return;
    }

    pendingFocusRef.current = null;
    focusTarget(target);
  });

  async function refreshProducts() {
    setIsLoading(true);
    setLoadError(null);

    try {
      setProducts(await listAllProducts());
    } catch (caughtError) {
      setLoadError(adminLoadErrorMessage(caughtError));
    } finally {
      setIsLoading(false);
    }
  }

  async function refreshProductsAfterMutation() {
    try {
      setProducts(await listAllProducts());
    } catch {
      setLoadError(adminRefreshErrorMessage());
    }
  }

  function requestDeletion(productId: string) {
    setConfirmingDeleteId(productId);
    setDeleteError(null);
    setDeleteIsConflict(false);
    setNotice(null);
  }

  function cancelDeletion(productId: string) {
    setConfirmingDeleteId(null);
    setDeleteError(null);
    setDeleteIsConflict(false);
    pendingFocusRef.current = { kind: "delete-button", productId };
  }

  async function confirmDeletion(productId: string) {
    const displayOrder = visibleProducts.map((product) => product.id);
    const removedName =
      products.find((product) => product.id === productId)?.name ?? t("adminProducts.product");

    setIsDeleting(true);
    setDeleteError(null);
    setDeleteIsConflict(false);
    setNotice(null);

    try {
      await deleteProduct(productId);
      setNotice(t("adminProducts.deleted", { name: removedName }));
      setConfirmingDeleteId(null);
      pendingFocusRef.current = adjacentDeleteTarget(displayOrder, productId);
      await refreshProductsAfterMutation();
    } catch (caughtError) {
      setDeleteError(adminDeleteErrorMessage(caughtError));
      setDeleteIsConflict(
        caughtError instanceof CatalogApiError && caughtError.kind === "conflict",
      );
      pendingFocusRef.current = { kind: "confirm-cancel", productId };
    } finally {
      setIsDeleting(false);
    }
  }

  const normalizedSearch = searchTerm.trim().toLowerCase();
  const visibleProducts =
    normalizedSearch.length === 0
      ? products
      : products.filter((product) => product.name.toLowerCase().includes(normalizedSearch));

  return (
    <div className="grid gap-6">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div className="grid gap-1.5">
          <p className="font-mono text-[0.75rem] font-medium uppercase tracking-[0.14em] text-muted">
            {t("adminProducts.admin")}
          </p>
          <h1
            id="admin-heading"
            className="text-[clamp(1.75rem,3.5vw,2.5rem)] leading-[1.1] tracking-[-0.03em] text-ink"
          >
            {t("adminProducts.productManagement")}
          </h1>
          <p className="max-w-prose text-muted">{t("adminProducts.findEditAndDelete")}</p>
        </div>
        <a
          className="inline-flex min-h-11 items-center justify-center rounded-sm border-[1.5px] border-ink bg-brand px-4 py-2.5 font-mono text-[0.8rem] font-semibold uppercase tracking-[0.06em] text-on-brand no-underline shadow-[0_3px_0_var(--color-ink)] hover:bg-ink hover:text-canvas"
          href="/admin/products/new"
        >
          {t("adminProducts.createProduct")}
        </a>
      </div>
      <section className="grid gap-4" aria-labelledby={PRODUCTS_HEADING_ID} aria-busy={isBusy}>
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h2 id={PRODUCTS_HEADING_ID} tabIndex={-1} className="text-lg leading-[1.15] text-ink">
            {t("adminProducts.products")}
          </h2>
          {!isLoading && loadError === null && products.length > 0 ? (
            <p className="rounded-full border-[1.5px] border-ink bg-surface px-3.5 py-1.5 text-sm font-bold text-muted">
              {normalizedSearch.length === 0
                ? `${products.length} ${products.length === 1 ? "product" : "products"}`
                : t("adminProducts.match", {
                    shown: visibleProducts.length,
                    total: products.length,
                  })}
            </p>
          ) : null}
        </div>
        <div className="grid gap-3 min-[36rem]:grid-cols-[minmax(0,24rem)_auto] min-[36rem]:items-end">
          <FormField id="admin-search" label={t("adminProducts.searchProductsByName")} error={null}>
            {(control) => (
              <input
                {...control}
                type="search"
                placeholder={t("adminProducts.searchByName")}
                value={searchTerm}
                onChange={(event) => setSearchTerm(event.target.value)}
                disabled={isBusy}
              />
            )}
          </FormField>
          {searchTerm.length > 0 ? (
            <Button
              variant="secondary"
              className="justify-self-start"
              onClick={() => setSearchTerm("")}
              disabled={isBusy}
            >
              {t("adminProducts.clearSearch")}
            </Button>
          ) : null}
        </div>
        {notice !== null ? <StatusMessage tone="success">{notice}</StatusMessage> : null}
        {isLoading ? (
          <StatusMessage tone="neutral">{t("adminProducts.loadingProducts")}</StatusMessage>
        ) : null}
        {loadError !== null ? (
          <div className="grid gap-3">
            <StatusMessage tone="error">{loadError}</StatusMessage>
            <Button onClick={() => void refreshProducts()} disabled={isLoading}>
              {t("adminProducts.retryProducts")}
            </Button>
          </div>
        ) : null}
        {!isLoading && loadError === null && products.length === 0 ? (
          <EmptyState>
            <EmptyTitle>{t("adminProducts.noProductsExistYet")}</EmptyTitle>
            <EmptyNote>{t("adminProducts.useCreateProductTo")}</EmptyNote>
            <a className={emptyActionClassName} href="/admin/products/new">
              {t("adminProducts.createTheFirstProduct")}
            </a>
          </EmptyState>
        ) : null}
        {!isLoading && loadError === null && products.length > 0 && visibleProducts.length === 0 ? (
          <EmptyState>
            <EmptyTitle>{t("adminProducts.noMatch", { term: searchTerm.trim() })}</EmptyTitle>
            <EmptyNote>{t("adminProducts.clearTheSearchTo")}</EmptyNote>
          </EmptyState>
        ) : null}
        {!isLoading && loadError === null && visibleProducts.length > 0 ? (
          <ul className="grid list-none gap-2 p-0 m-0">
            {visibleProducts.map((product) => (
              <li key={product.id} className="rounded-sm border-[1.5px] border-ink bg-surface">
                <div className="grid grid-cols-[3rem_minmax(0,1fr)] items-start gap-x-3 gap-y-1.5 p-3 min-[40rem]:min-h-16 min-[40rem]:grid-cols-[auto_minmax(0,1fr)_auto_auto] min-[40rem]:items-center min-[40rem]:gap-4">
                  <div className="row-span-3 min-[40rem]:row-span-1">
                    <ProductMedia product={product} variant="thumbnail" />
                  </div>
                  <div className="grid min-w-0 gap-0.5">
                    <h3 className="truncate text-base font-extrabold leading-snug tracking-[-0.01em] text-ink">
                      {product.name}
                    </h3>
                    <p className="text-sm text-muted">{imageStateLabel(product)}</p>
                  </div>
                  <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1">
                    <p className="font-mono text-[0.95rem] font-semibold text-ink">
                      {formatAmount(product.price)}
                    </p>
                    <StockBadge product={product} />
                  </div>
                  <div className="col-start-2 flex flex-wrap items-center gap-2 min-[40rem]:col-start-auto">
                    <a
                      id={`admin-edit-${product.id}`}
                      className="inline-flex min-h-10 items-center justify-center rounded-sm border-[1.5px] border-ink bg-surface px-3 font-mono text-[0.75rem] font-semibold uppercase tracking-[0.06em] text-ink no-underline hover:bg-ink hover:text-canvas"
                      href={`/admin/products/${encodeURIComponent(product.id)}/edit`}
                      aria-label={t("adminProducts.edit", { name: product.name })}
                    >
                      {t("adminProducts.editShort")}
                    </a>
                    <Button
                      id={`admin-delete-${product.id}`}
                      variant="danger"
                      size="sm"
                      onClick={() => requestDeletion(product.id)}
                      disabled={isBusy}
                      aria-label={t("adminProducts.delete", { name: product.name })}
                    >
                      {t("adminProducts.deleteShort")}
                    </Button>
                  </div>
                </div>
                {confirmingDeleteId === product.id ? (
                  <div className="border-t border-border p-3">
                    <DeleteConfirmation
                      product={product}
                      isPending={isDeleting}
                      error={deleteError}
                      isConflict={deleteIsConflict}
                      onCancel={() => cancelDeletion(product.id)}
                      onConfirm={() => void confirmDeletion(product.id)}
                    />
                  </div>
                ) : null}
              </li>
            ))}
          </ul>
        ) : null}
      </section>
    </div>
  );
}

function imageStateLabel(product: ProductResponse): string {
  if (product.uploadedMediaId !== null) {
    return t("adminProducts.uploadedImage");
  }

  if (product.mediaKey === null) {
    return t("adminProducts.noImage");
  }

  return hasCuratedMedia(product.mediaKey)
    ? t("adminProducts.catalogImage")
    : t("adminProducts.placeholderImageFileNot");
}

function DeleteConfirmation({
  product,
  isPending,
  error,
  isConflict,
  onCancel,
  onConfirm,
}: {
  product: ProductResponse;
  isPending: boolean;
  error: string | null;
  isConflict: boolean;
  onCancel: () => void;
  onConfirm: () => void;
}) {
  useLanguage();
  const headingRef = useRef<HTMLHeadingElement>(null);
  const headingId = `admin-confirm-heading-${product.id}`;

  useEffect(() => {
    headingRef.current?.focus();
  }, []);

  return (
    <div
      className="grid gap-3 rounded-sm border border-danger bg-surface-muted p-3"
      role="group"
      aria-labelledby={headingId}
    >
      <h4 id={headingId} ref={headingRef} tabIndex={-1} className="font-bold text-ink">
        {t("adminProducts.deleteThisProduct")}
      </h4>
      <p className="text-sm text-muted">
        {t("adminProducts.deleteWarning", { name: product.name })}
      </p>
      <div className="flex flex-wrap gap-2">
        <Button
          id={`admin-confirm-cancel-${product.id}`}
          variant="secondary"
          size="sm"
          onClick={onCancel}
          disabled={isPending}
        >
          {t("adminProducts.cancel")}
        </Button>
        <Button
          id={`admin-confirm-delete-${product.id}`}
          variant="danger"
          size="sm"
          onClick={onConfirm}
          disabled={isPending}
        >
          {isPending ? t("adminProducts.deletingProduct") : t("adminProducts.deleteProduct")}
        </Button>
      </div>
      {error !== null ? (
        <StatusMessage tone="error">
          {error}
          {isConflict ? (
            <>
              {" "}
              <a
                className="text-brand-dark underline decoration-brand decoration-2 underline-offset-4"
                href="/"
              >
                {t("adminProducts.goToMarket")}
              </a>
            </>
          ) : null}
        </StatusMessage>
      ) : null}
    </div>
  );
}

function adjacentDeleteTarget(displayOrder: string[], removedProductId: string): FocusTarget {
  const index = displayOrder.indexOf(removedProductId);
  const adjacentProductId = displayOrder[index + 1] ?? displayOrder[index - 1];

  return adjacentProductId === undefined
    ? { kind: "products-heading" }
    : { kind: "delete-button", productId: adjacentProductId };
}

function focusTarget(target: FocusTarget) {
  const elementId =
    target.kind === "delete-button"
      ? `admin-delete-${target.productId}`
      : target.kind === "confirm-cancel"
        ? `admin-confirm-cancel-${target.productId}`
        : PRODUCTS_HEADING_ID;
  const element = document.getElementById(elementId);

  if (element !== null) {
    element.focus();
    return;
  }

  document.getElementById(PRODUCTS_HEADING_ID)?.focus();
}
