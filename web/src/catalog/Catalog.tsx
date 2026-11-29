import { lazy, Suspense, useEffect, useRef, useState } from "react";
import { useAuth } from "../auth/AuthContext";
import {
  isProductCategory,
  isProductSort,
  listProducts,
  type ProductCategory,
  type ProductResponse,
  type ProductSort,
} from "./catalogApi";
import { listQuery } from "../paging";
import useDebounced from "../useDebounced";
import {
  addCartItem,
  applyDiscountCode,
  getCart,
  removeDiscountCode,
  removeCartItem,
  updateCartItem,
  type CartResponse,
} from "../cart/cartApi";
import CartDrawer from "../cart/CartDrawer";
import CartTrigger from "../cart/CartTrigger";
import { createOrder, type OrderResponse } from "../order/orderApi";
import type { ShippingAddress } from "../order/address";
import { isUnconfirmedOrderError, orderErrorMessage } from "../order/messages";
import ProductBrowse from "./ProductBrowse";
import ProductDetail from "./ProductDetail";
import StatusMessage from "../ui/StatusMessage";
import Button from "../ui/Button";
import { catalogBrowseErrorMessage, cartErrorMessage, discountErrorMessage } from "./messages";
import { checkoutPath, marketPath, navigateTo, usePath } from "../journey/routes";
import { t } from "../i18n/i18n";
import { useLanguage } from "../i18n/useLanguage";

// Checkout and the order receipt are only needed after the visitor leaves the Market.
const CheckoutReview = lazy(() => import("../checkout/CheckoutReview"));
const OrderResult = lazy(() => import("../order/OrderResult"));

/** The server returns eight Products a page unless asked otherwise; used until the first reply. */
const defaultPageSize = 8;

/** The Market view a visitor has chosen: search, category, sort and page. It lives in the URL query. */
interface ProductView {
  query: string;
  page: number;
  category: ProductCategory | "";
  sort: ProductSort;
}

const defaultView: ProductView = { query: "", page: 1, category: "", sort: "name" };

/** Reads the view from the URL query; anything unknown or out of range falls back to the default. */
function viewFromLocation(): ProductView {
  const params = new URLSearchParams(window.location.search);
  const page = Number(params.get("page"));
  const category = params.get("category");
  const sort = params.get("sort");

  return {
    query: (params.get("q") ?? "").trim().slice(0, 100),
    page: Number.isInteger(page) && page >= 1 && page <= 100000 ? page : 1,
    category: isProductCategory(category) ? category : "",
    sort: isProductSort(sort) ? sort : "name",
  };
}

export default function Catalog() {
  useLanguage();
  const auth = useAuth();
  const anonymous = auth.state.status === "anonymous";
  const path = usePath();
  const isCheckoutPath = path === checkoutPath;

  const [products, setProducts] = useState<ProductResponse[]>([]);
  const [productTotal, setProductTotal] = useState(0);
  const [productPageSize, setProductPageSize] = useState(defaultPageSize);
  const [initialView] = useState(viewFromLocation);
  const [productView, setProductView] = useState<ProductView>(initialView);
  const [productsReload, setProductsReload] = useState(0);
  const [productsPending, setProductsPending] = useState(true);
  const [productsError, setProductsError] = useState<string | null>(null);
  const [searchTerm, setSearchTerm] = useState(initialView.query);
  const trimmedTerm = searchTerm.trim();
  const debouncedTerm = useDebounced(trimmedTerm);
  // Clearing the search applies at once; typing waits for a pause.
  const query = trimmedTerm === "" ? "" : debouncedTerm;
  // Once any Product has been seen the search field stays, even when a search finds nothing.
  const [catalogHasProducts, setCatalogHasProducts] = useState(false);
  const [selectedProduct, setSelectedProduct] = useState<ProductResponse | null>(null);
  const [cart, setCart] = useState<CartResponse | null>(null);
  const [cartPending, setCartPending] = useState(true);
  const [cartError, setCartError] = useState<string | null>(null);
  const [cartNotice, setCartNotice] = useState<string | null>(null);
  const [isCartOpen, setIsCartOpen] = useState(false);
  const [orderPending, setOrderPending] = useState(false);
  const [orderError, setOrderError] = useState<string | null>(null);
  const [placedOrder, setPlacedOrder] = useState<OrderResponse | null>(null);
  const pendingFocusProductId = useRef<string | null>(null);
  const pendingCartTriggerFocus = useRef(false);
  const viewDetailsButtons = useRef(new Map<string, HTMLButtonElement>());
  const searchInputRef = useRef<HTMLInputElement | null>(null);
  const cartTriggerRef = useRef<HTMLButtonElement>(null);
  const orderRequestRef = useRef<{ requestId: string; cartRevision: number } | null>(null);
  const orderInFlightRef = useRef(false);
  const cartSeqRef = useRef(0);
  const previousPathRef = useRef(path);

  // A new search starts again from the first page.
  useEffect(() => {
    setProductView((current) =>
      current.query === query ? current : { ...current, query, page: 1 },
    );
  }, [query]);

  // The chosen view is kept in the URL, so a reload or a shared link shows the same list.
  useEffect(() => {
    if (path !== marketPath) {
      return;
    }
    const next = `${window.location.pathname}${listQuery({
      q: productView.query,
      category: productView.category,
      sort: productView.sort === "name" ? undefined : productView.sort,
      page: productView.page,
    })}`;

    if (next !== `${window.location.pathname}${window.location.search}`) {
      window.history.replaceState(window.history.state, "", next);
    }
  }, [productView, path]);

  useEffect(() => {
    let active = true;
    setProductsPending(true);
    setProductsError(null);

    listProducts({
      page: productView.page,
      q: productView.query,
      category: productView.category === "" ? undefined : productView.category,
      sort: productView.sort,
    }).then(
      (result) => {
        if (active) {
          setProducts(result.items);
          setProductTotal(result.total);
          setProductPageSize(result.size);
          setCatalogHasProducts((seen) => seen || result.total > 0);
          setProductsPending(false);
        }
      },
      (caughtError: unknown) => {
        if (active) {
          setProductsError(catalogBrowseErrorMessage(caughtError));
          setProductsPending(false);
        }
      },
    );

    return () => {
      active = false;
    };
  }, [productView, productsReload]);

  function handleCategoryChange(category: ProductCategory | "") {
    setProductView((current) => ({ ...current, category, page: 1 }));
  }

  function handleSortChange(sort: ProductSort) {
    setProductView((current) => ({ ...current, sort, page: 1 }));
  }

  function handleClearFilters() {
    setSearchTerm("");
    setProductView(defaultView);
  }

  function handleProductPageChange(page: number) {
    setProductView((current) => ({ ...current, page }));
    document.getElementById("products")?.scrollIntoView?.({ block: "start" });
  }

  async function refreshCart() {
    const sequence = ++cartSeqRef.current;

    if (anonymous) {
      // A visitor has no Cart until signing in; the Market stays browsable.
      setCart({ items: [], total: 0, revision: 0 });
      setCartError(null);
      setCartPending(false);
      return;
    }

    setCartPending(true);
    setCartError(null);

    try {
      const nextCart = await getCart();

      if (cartSeqRef.current === sequence) {
        setCart(nextCart);
      }
    } catch (caughtError) {
      if (cartSeqRef.current === sequence) {
        setCartError(cartErrorMessage(caughtError));
      }
    } finally {
      if (cartSeqRef.current === sequence) {
        setCartPending(false);
      }
    }
  }

  useEffect(() => {
    if (auth.state.status !== "loading") {
      void refreshCart();
    }
  }, [auth.state.status]);

  useEffect(() => {
    const previousPath = previousPathRef.current;
    previousPathRef.current = path;

    if (path === checkoutPath && previousPath !== checkoutPath) {
      void refreshCart();
    }
  }, [path]);

  useEffect(() => {
    if (path === marketPath && pendingCartTriggerFocus.current) {
      pendingCartTriggerFocus.current = false;
      cartTriggerRef.current?.focus();
    }
  }, [path]);

  useEffect(() => {
    if (path !== marketPath) {
      setSelectedProduct(null);
    }
  }, [path]);

  useEffect(() => {
    if (selectedProduct === null && pendingFocusProductId.current !== null) {
      const productId = pendingFocusProductId.current;
      pendingFocusProductId.current = null;
      const viewDetailsButton = viewDetailsButtons.current.get(productId);
      if (viewDetailsButton !== undefined) {
        viewDetailsButton.focus();
      } else {
        searchInputRef.current?.focus();
      }
    }
  }, [selectedProduct]);

  function handleSelectProduct(product: ProductResponse) {
    setSelectedProduct(product);
  }

  function handleBackToProducts() {
    pendingFocusProductId.current = selectedProduct?.id ?? null;
    setSelectedProduct(null);
  }

  function registerViewDetailsButton(productId: string, node: HTMLButtonElement | null) {
    if (node === null) {
      viewDetailsButtons.current.delete(productId);
      return;
    }

    viewDetailsButtons.current.set(productId, node);
  }

  function registerSearchInput(node: HTMLInputElement | null) {
    searchInputRef.current = node;
  }

  function openCart() {
    if (anonymous) {
      navigateTo("/account");
      return;
    }

    setIsCartOpen(true);
  }

  function closeCart() {
    setIsCartOpen(false);
    cartTriggerRef.current?.focus();
  }

  function handleOpenCheckout() {
    setSelectedProduct(null);
    setCartNotice(null);
    setOrderError(null);
    setIsCartOpen(false);
    navigateTo(checkoutPath);
  }

  function handleBackToMarket() {
    pendingCartTriggerFocus.current = true;
    setPlacedOrder(null);
    navigateTo(marketPath);
  }

  function handleBackToCheckout() {
    setPlacedOrder(null);
    navigateTo(checkoutPath);
  }

  async function handleAddToCart(product: ProductResponse, variantId?: string) {
    if (anonymous) {
      navigateTo("/account");
      return;
    }

    cartSeqRef.current += 1;
    setCartPending(true);
    setCartError(null);
    setCartNotice(null);
    setOrderError(null);

    try {
      setCart(await addCartItem(product.id, 1, variantId));
      setCartNotice(t("catalog.addedToCart", { name: product.name }));
    } catch (caughtError) {
      setCartError(cartErrorMessage(caughtError));
    } finally {
      setCartPending(false);
    }
  }

  async function handleUpdateQuantity(productId: string, quantity: number, variantId?: string) {
    cartSeqRef.current += 1;
    setCartPending(true);
    setCartError(null);
    setCartNotice(null);
    setOrderError(null);

    try {
      setCart(await updateCartItem(productId, quantity, variantId));
      setCartNotice(t("catalog.cartUpdated"));
    } catch (caughtError) {
      setCartError(cartErrorMessage(caughtError));
    } finally {
      setCartPending(false);
    }
  }

  async function handleRemoveItem(productId: string, variantId?: string) {
    cartSeqRef.current += 1;
    setCartPending(true);
    setCartError(null);
    setCartNotice(null);
    setOrderError(null);

    try {
      setCart(await removeCartItem(productId, variantId));
      setCartNotice(t("catalog.itemRemoved"));
    } catch (caughtError) {
      setCartError(cartErrorMessage(caughtError));
    } finally {
      setCartPending(false);
    }
  }

  /** Resolves to a message when the server refuses the code, or null once it is applied. */
  async function handleApplyDiscount(code: string): Promise<string | null> {
    cartSeqRef.current += 1;
    setCartPending(true);
    setCartError(null);
    setCartNotice(null);
    setOrderError(null);

    try {
      setCart(await applyDiscountCode(code));
      return null;
    } catch (caughtError) {
      return discountErrorMessage(caughtError);
    } finally {
      setCartPending(false);
    }
  }

  async function handleRemoveDiscount() {
    cartSeqRef.current += 1;
    setCartPending(true);
    setCartError(null);
    setCartNotice(null);
    setOrderError(null);

    try {
      setCart(await removeDiscountCode());
      setCartNotice(t("catalog.discountRemoved"));
    } catch (caughtError) {
      setCartError(cartErrorMessage(caughtError));
    } finally {
      setCartPending(false);
    }
  }

  async function handlePlaceOrder(address: ShippingAddress, note: string) {
    if (
      cart === null ||
      cart.items.length === 0 ||
      cartPending ||
      orderPending ||
      cartError !== null ||
      orderInFlightRef.current
    ) {
      return;
    }

    // A retry after an unconfirmed result reuses the request ID, so the server never places two Orders.
    const previous = orderRequestRef.current;
    const request =
      previous !== null && previous.cartRevision === cart.revision
        ? previous
        : { requestId: crypto.randomUUID(), cartRevision: cart.revision };
    orderRequestRef.current = request;
    orderInFlightRef.current = true;
    setOrderPending(true);
    setOrderError(null);
    setCartNotice(null);

    try {
      const created = await createOrder(request.requestId, request.cartRevision, address, note);

      orderRequestRef.current = null;
      setPlacedOrder(created);
      // The backend emptied the Cart when it stored the Order.
      void refreshCart();
    } catch (caughtError) {
      if (!isUnconfirmedOrderError(caughtError)) {
        orderRequestRef.current = null;
        void refreshCart();
      }

      setOrderError(orderErrorMessage(caughtError));
    } finally {
      orderInFlightRef.current = false;
      setOrderPending(false);
    }
  }

  const cartItemCount = cart?.items.reduce((total, item) => total + item.quantity, 0) ?? 0;

  const cartTrigger = (
    <CartTrigger
      buttonRef={cartTriggerRef}
      isOpen={isCartOpen}
      itemCount={cartItemCount}
      total={cart === null ? null : cart.total}
      onClick={openCart}
    />
  );

  if (isCheckoutPath) {
    return (
      <div className="grid gap-6">
        <Suspense
          fallback={<StatusMessage tone="pending">{t("catalog.loadingCheckout")}</StatusMessage>}
        >
          {placedOrder !== null ? (
            <OrderResult
              order={placedOrder}
              onBackToMarket={handleBackToMarket}
              onBackToCheckout={handleBackToCheckout}
            />
          ) : cart !== null ? (
            <CheckoutReview
              cart={cart}
              onBack={handleBackToMarket}
              onUpdateQuantity={handleUpdateQuantity}
              onRemoveItem={handleRemoveItem}
              onApplyDiscount={handleApplyDiscount}
              onRemoveDiscount={handleRemoveDiscount}
              isPending={cartPending}
              error={cartError}
              onRetry={() => void refreshCart()}
              orderPending={orderPending}
              orderError={orderError}
              onPlaceOrder={handlePlaceOrder}
            />
          ) : (
            <CheckoutLoadingCard
              isPending={cartPending}
              error={cartError}
              onRetry={() => void refreshCart()}
              onBackToMarket={handleBackToMarket}
            />
          )}
        </Suspense>
        <CartNoticeRegion notice={cartNotice} />
        <CartDrawer
          isOpen={isCartOpen}
          onClose={closeCart}
          cart={cart}
          isPending={cartPending}
          error={cartError}
          onRetry={() => void refreshCart()}
          onUpdateQuantity={handleUpdateQuantity}
          onRemoveItem={handleRemoveItem}
          onApplyDiscount={handleApplyDiscount}
          onRemoveDiscount={handleRemoveDiscount}
          onCheckout={handleOpenCheckout}
        />
      </div>
    );
  }

  return (
    <div className="grid gap-6">
      {selectedProduct !== null ? (
        <ProductDetail
          product={selectedProduct}
          isCartPending={cartPending}
          onBack={handleBackToProducts}
          onAdd={handleAddToCart}
          cartTrigger={cartTrigger}
        />
      ) : (
        <ProductBrowse
          products={products}
          total={productTotal}
          page={productView.page}
          pageSize={productPageSize}
          onPageChange={handleProductPageChange}
          searchable={catalogHasProducts}
          category={productView.category}
          onCategoryChange={handleCategoryChange}
          sort={productView.sort}
          onSortChange={handleSortChange}
          onClearFilters={handleClearFilters}
          isPending={productsPending || productView.query !== query}
          error={productsError}
          isCartPending={cartPending}
          onRetry={() => setProductsReload((count) => count + 1)}
          onAdd={handleAddToCart}
          onSelect={handleSelectProduct}
          onViewDetailsRef={registerViewDetailsButton}
          cartTrigger={cartTrigger}
          searchTerm={searchTerm}
          onSearchTermChange={setSearchTerm}
          onSearchInputRef={registerSearchInput}
        />
      )}
      <CartNoticeRegion notice={cartNotice} />
      <CartDrawer
        isOpen={isCartOpen}
        onClose={closeCart}
        cart={cart}
        isPending={cartPending}
        error={cartError}
        onRetry={() => void refreshCart()}
        onUpdateQuantity={handleUpdateQuantity}
        onRemoveItem={handleRemoveItem}
        onApplyDiscount={handleApplyDiscount}
        onRemoveDiscount={handleRemoveDiscount}
        onCheckout={handleOpenCheckout}
      />
    </div>
  );
}

function CheckoutLoadingCard({
  isPending,
  error,
  onRetry,
  onBackToMarket,
}: {
  isPending: boolean;
  error: string | null;
  onRetry: () => void;
  onBackToMarket: () => void;
}) {
  useLanguage();
  const headingRef = useRef<HTMLHeadingElement>(null);

  useEffect(() => {
    headingRef.current?.focus();
  }, []);

  return (
    <section
      className="grid min-w-0 gap-4 rounded-sm border-[1.5px] border-ink bg-surface px-5 py-6 shadow-card"
      aria-labelledby="checkout-loading-heading"
      aria-busy={isPending}
    >
      <h1
        id="checkout-loading-heading"
        ref={headingRef}
        tabIndex={-1}
        className="text-[clamp(1.5rem,3vw,2.125rem)] leading-[1.15] tracking-[-0.025em] text-ink"
      >
        {t("catalog.checkout")}
      </h1>
      {error !== null ? (
        <div className="grid gap-3">
          <StatusMessage tone="error">{error}</StatusMessage>
          <Button onClick={onRetry} disabled={isPending}>
            {t("catalog.reloadCart")}
          </Button>
        </div>
      ) : (
        <StatusMessage tone="pending">{t("catalog.loadingYourCart")}</StatusMessage>
      )}
      <Button variant="quiet" onClick={onBackToMarket}>
        {t("catalog.backToMarket")}
      </Button>
    </section>
  );
}

// The live region is always in the page, so a screen reader is already watching it when a notice appears;
// a region that is created together with its text is announced unreliably.
function CartNoticeRegion({ notice }: { notice: string | null }) {
  return (
    <div role="status" aria-live="polite">
      {notice !== null ? (
        <StatusMessage tone="success" announce={false}>
          {notice}
        </StatusMessage>
      ) : null}
    </div>
  );
}
