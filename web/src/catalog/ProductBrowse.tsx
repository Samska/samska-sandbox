import { useRef, type ReactNode } from "react";
import StockBadge, { isSoldOut } from "./StockBadge";
import {
  productCategories,
  productCategoryLabel,
  productSortLabels,
  productSorts,
  type ProductCategory,
  type ProductResponse,
  type ProductSort,
} from "./catalogApi";
import ProductMedia from "./ProductMedia";
import Button from "../ui/Button";
import StatusMessage from "../ui/StatusMessage";
import FormField from "../ui/FormField";
import { formatAmount } from "../formatAmount";
import Pager from "../ui/Pager";
import { t } from "../i18n/i18n";
import { useLanguage } from "../i18n/useLanguage";

export default function ProductBrowse({
  products,
  total,
  page,
  pageSize,
  onPageChange,
  searchable,
  category,
  onCategoryChange,
  sort,
  onSortChange,
  onClearFilters,
  isPending,
  error,
  isCartPending,
  onRetry,
  onAdd,
  onSelect,
  onViewDetailsRef,
  cartTrigger,
  searchTerm,
  onSearchTermChange,
  onSearchInputRef,
}: {
  /** The Products of the current page; the server has already applied the search. */
  products: ProductResponse[];
  /** Every Product that matches the search, over all pages. */
  total: number;
  page: number;
  pageSize: number;
  onPageChange: (page: number) => void;
  /** True once any Product has been seen, so the search field stays when a search finds nothing. */
  searchable: boolean;
  /** The chosen category, or "" for every category. */
  category: ProductCategory | "";
  onCategoryChange: (category: ProductCategory | "") => void;
  sort: ProductSort;
  onSortChange: (sort: ProductSort) => void;
  /** Clears the search, the category and the sort at once. */
  onClearFilters: () => void;
  isPending: boolean;
  error: string | null;
  isCartPending: boolean;
  onRetry: () => void;
  onAdd: (product: ProductResponse, variantId?: string) => Promise<void>;
  onSelect: (product: ProductResponse) => void;
  onViewDetailsRef: (productId: string, node: HTMLButtonElement | null) => void;
  cartTrigger: ReactNode;
  searchTerm: string;
  onSearchTermChange: (value: string) => void;
  onSearchInputRef: (node: HTMLInputElement | null) => void;
}) {
  useLanguage();
  const trimmedTerm = searchTerm.trim();
  const searching = trimmedTerm.length > 0;
  const filtering = searching || category !== "";
  const showSearch = error === null && (searchable || total > 0 || filtering);
  const searchInputNodeRef = useRef<HTMLInputElement | null>(null);
  const registerSearchInput = (node: HTMLInputElement | null) => {
    searchInputNodeRef.current = node;
    onSearchInputRef(node);
  };

  function handleClearSearch() {
    onSearchTermChange("");
    searchInputNodeRef.current?.focus();
  }

  const countBadge =
    !isPending && error === null && total > 0 ? (
      <p
        aria-live="polite"
        className="font-mono text-xs font-medium uppercase tracking-[0.12em] text-muted"
      >
        {`${total} ${total === 1 ? "product" : "products"}${filtering ? " found" : ""}`}
      </p>
    ) : (
      <span aria-hidden="true" />
    );

  return (
    <section
      id="products"
      className="grid min-w-0 gap-6"
      aria-labelledby="product-browse-heading"
      aria-busy={isPending}
    >
      <div className="grid gap-1.5">
        <p className="font-mono text-[0.75rem] font-medium uppercase tracking-[0.14em] text-muted">
          {t("productBrowse.catalog")}
        </p>
        <h1 id="product-browse-heading" className="text-[clamp(2.5rem,7vw,5rem)] text-ink">
          {t("productBrowse.products")}
        </h1>
        <p className="text-muted">{t("productBrowse.browseAvailableProductsFor")}</p>
      </div>
      {showSearch ? (
        <div className="grid gap-3 min-[36rem]:grid-cols-[minmax(0,24rem)_auto] min-[36rem]:items-end">
          <FormField
            id="market-search"
            label={t("productBrowse.searchProductsByName")}
            error={null}
          >
            {(control) => (
              <input
                {...control}
                type="search"
                placeholder={t("productBrowse.searchByName")}
                value={searchTerm}
                onChange={(event) => onSearchTermChange(event.target.value)}
                ref={registerSearchInput}
              />
            )}
          </FormField>
          {searchTerm.length > 0 ? (
            <Button variant="secondary" className="justify-self-start" onClick={handleClearSearch}>
              {t("productBrowse.clearSearch")}
            </Button>
          ) : null}
        </div>
      ) : null}
      {showSearch ? (
        <div className="grid gap-3">
          <div
            role="group"
            aria-label={t("productBrowse.filterByCategory")}
            className="flex flex-wrap gap-2"
          >
            {(["", ...productCategories] as const).map((value) => (
              <button
                key={value || "all"}
                type="button"
                aria-pressed={category === value}
                onClick={() => onCategoryChange(value)}
                className="min-h-11 rounded-full border-[1.5px] border-ink px-4 font-mono text-[0.72rem] uppercase tracking-[0.06em] aria-pressed:bg-ink aria-pressed:text-canvas"
              >
                {value === "" ? t("catalog.category.all") : productCategoryLabel(value)}
              </button>
            ))}
          </div>
          <div className="max-w-[16rem]">
            <FormField id="market-sort" label={t("productBrowse.sortBy")} error={null}>
              {(control) => (
                <select
                  {...control}
                  value={sort}
                  onChange={(event) => onSortChange(event.target.value as ProductSort)}
                >
                  {productSorts.map((value) => (
                    <option key={value} value={value}>
                      {productSortLabels[value]}
                    </option>
                  ))}
                </select>
              )}
            </FormField>
          </div>
        </div>
      ) : null}
      <div className="flex flex-wrap items-center justify-between gap-3">
        {countBadge}
        {cartTrigger}
      </div>
      {isPending ? (
        <StatusMessage tone="neutral">{t("productBrowse.loadingProducts")}</StatusMessage>
      ) : null}
      {error !== null ? (
        <div className="grid gap-3">
          <StatusMessage tone="error">{error}</StatusMessage>
          <Button onClick={onRetry} disabled={isPending}>
            {t("productBrowse.retryProducts")}
          </Button>
        </div>
      ) : null}
      {!isPending && error === null && total === 0 && !filtering && !searchable ? (
        <div className="grid gap-2 rounded-sm border-[1.5px] border-dashed border-ink bg-surface p-6">
          <p className="font-bold text-ink">{t("productBrowse.noProductsAreAvailable")}</p>
          <p className="text-muted">{t("productBrowse.createASyntheticProduct")}</p>
          <a
            className="w-fit font-bold text-brand-dark underline decoration-brand decoration-2 underline-offset-4"
            href="/admin/products/new"
          >
            {t("productBrowse.createASyntheticProduct2")}
          </a>
        </div>
      ) : null}
      {!isPending && error === null && total === 0 && (filtering || searchable) ? (
        <div className="grid justify-items-start gap-2 rounded-sm border-[1.5px] border-dashed border-ink bg-surface p-6">
          <p className="font-bold text-ink">
            {searching
              ? t("productBrowse.noMatchTerm", { term: trimmedTerm })
              : t("productBrowse.noMatchFilters")}
          </p>
          <p className="text-muted">{t("productBrowse.tryAnotherSearchOr")}</p>
          <Button variant="secondary" onClick={onClearFilters}>
            {t("productBrowse.clearFilters")}
          </Button>
        </div>
      ) : null}
      {!isPending && error === null && products.length > 0 ? (
        <ul className="grid list-none gap-6 p-0 m-0 min-[32rem]:grid-cols-2 min-[47rem]:grid-cols-3 min-[62rem]:grid-cols-4">
          {products.map((product) => (
            <li key={product.id} className="grid grid-rows-[auto_minmax(0,1fr)_auto] gap-3">
              <div className="relative">
                <ProductMedia product={product} variant="card" />
                <span className="absolute right-3 top-3">
                  <StockBadge product={product} />
                </span>
                <p className="absolute bottom-3 left-3 inline-flex items-center gap-2 rounded-full border-[1.5px] border-ink bg-surface px-3 py-1 font-mono text-sm font-semibold text-ink">
                  <span
                    aria-hidden="true"
                    className="h-2.5 w-2.5 rounded-full border-[1.5px] border-ink"
                  />
                  {formatAmount(product.price)}
                </p>
              </div>
              <div className="grid min-w-0 content-start gap-1">
                <h3 className="text-xl text-ink">{product.name}</h3>
                <p className="line-clamp-2 text-sm leading-relaxed text-muted">
                  {product.description}
                </p>
              </div>
              <div className="flex items-center gap-2">
                <Button
                  variant="secondary"
                  size="sm"
                  onClick={() => onSelect(product)}
                  aria-label={t("productBrowse.viewDetailsFor", { name: product.name })}
                  ref={(node) => onViewDetailsRef(product.id, node)}
                >
                  {t("productBrowse.details")}
                </Button>
                <Button
                  size="sm"
                  className="flex-1"
                  onClick={() =>
                    (product.variants?.length ?? 0) > 0 ? onSelect(product) : void onAdd(product)
                  }
                  disabled={isCartPending || isSoldOut(product)}
                  aria-label={t("productBrowse.actionFor", {
                    action: addActionLabel(product),
                    name: product.name,
                  })}
                >
                  {addActionLabel(product)}
                </Button>
              </div>
            </li>
          ))}
        </ul>
      ) : null}
      {error === null ? (
        <Pager
          page={page}
          size={pageSize}
          total={total}
          onPageChange={onPageChange}
          label={t("productBrowse.productsPagination")}
        />
      ) : null}
    </section>
  );
}

function addActionLabel(product: ProductResponse): string {
  if (isSoldOut(product)) return t("productBrowse.soldOut");
  return (product.variants?.length ?? 0) > 0
    ? t("productBrowse.chooseOptions")
    : t("productBrowse.addToCart");
}
