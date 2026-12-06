import { lazy, Suspense, useEffect, type ReactNode } from "react";
import Catalog from "./catalog/Catalog";
import { useAuth, type AuthState } from "./auth/AuthContext";
import Button from "./ui/Button";
import StatusMessage from "./ui/StatusMessage";
import HeaderMenu from "./ui/HeaderMenu";
import ThemeToggle from "./theme/ThemeToggle";
import LanguageToggle from "./i18n/LanguageToggle";
import { pageTitle } from "./pageTitle";
import NotFound from "./NotFound";
import {
  accountPath,
  adminAuditLogPath,
  adminCatalogCsvPath,
  adminDiscountCodesPath,
  adminOrdersPath,
  adminSecurityPath,
  adminStockPath,
  caseStudyPath,
  checkoutPath,
  marketPath,
  operationsPath,
  ordersPath,
  usePath,
} from "./journey/routes";
import { t } from "./i18n/i18n";
import { useLanguage } from "./i18n/useLanguage";

// Everything but the Market loads on demand, so the first visit downloads only what it shows.
// While a screen's code arrives, the footer stays hidden (see index.css). Otherwise the short loading line lets the
// footer sit high on the page and fall when the page replaces it, which Lighthouse counted as a layout shift of up
// to 1.0 on the case study (SS-165). A hidden element does not count as a shift when it appears.
function PageFallback() {
  return (
    <div data-page-fallback="">
      <StatusMessage tone="pending">{t("app.loading")}</StatusMessage>
    </div>
  );
}

const AccountPage = lazy(() => import("./auth/AccountPage"));
const CaseStudyPage = lazy(() => import("./casestudy/CaseStudyPage"));
const AdminAuditLog = lazy(() => import("./admin/AdminAuditLog"));
const AdminCatalogCsv = lazy(() => import("./admin/AdminCatalogCsv"));
const AdminDiscountCodes = lazy(() => import("./admin/AdminDiscountCodes"));
const AdminOrders = lazy(() => import("./admin/AdminOrders"));
const AdminProductCreate = lazy(() => import("./admin/AdminProductCreate"));
const AdminProductEdit = lazy(() => import("./admin/AdminProductEdit"));
const AdminProducts = lazy(() => import("./admin/AdminProducts"));
const AdminSecurity = lazy(() => import("./admin/AdminSecurity"));
const AdminStock = lazy(() => import("./admin/AdminStock"));
const OperationsPage = lazy(() => import("./operations/OperationsPage"));
const OrdersPage = lazy(() => import("./orders/OrdersPage"));
const TrackingPage = lazy(() => import("./orders/TrackingPage"));

const adminProductsPath = "/admin/products";
const adminProductNewPath = "/admin/products/new";
const orderTrackingPattern = /^\/orders\/([^/]+)$/;
const adminProductEditPattern = /^\/admin\/products\/([^/]+)\/edit$/;

export default function App() {
  useLanguage();
  const path = usePath();
  const auth = useAuth();

  useEffect(() => {
    document.title = pageTitle(path);
  }, [path]);

  const canAdminister =
    auth.state.status === "local" ||
    (auth.state.status === "signed-in" && auth.state.account.role === "ADMIN");
  const isMarket = path === marketPath;
  const isStorefront = isMarket || path === checkoutPath;
  const isOrders = path === ordersPath || path.startsWith(`${ordersPath}/`);
  const isAdmin = path === adminProductsPath || path.startsWith(`${adminProductsPath}/`);
  const isOperations = path === operationsPath;
  const inAdminArea = isAdmin || isOperations || path.startsWith("/admin/");

  if (inAdminArea && canAdminister) {
    return (
      <AdminShell path={path} auth={auth.state} onSignOut={auth.signOut}>
        <Suspense fallback={<PageFallback />}>{renderSurface(path, auth.state)}</Suspense>
      </AdminShell>
    );
  }

  return (
    <div className="flex min-h-screen flex-col">
      <a
        className="absolute left-3 top-3 z-[2] -translate-y-[200%] rounded-sm bg-ink px-3.5 py-2.5 text-canvas focus:translate-y-0"
        href="#main-content"
      >
        {t("app.skipToMainContent")}
      </a>
      <header className="sticky top-0 z-20 border-b-2 border-ink bg-canvas/95 backdrop-blur-sm print:hidden">
        <div className="mx-auto flex min-h-[3.75rem] w-[min(100%-2.5rem,76rem)] flex-wrap items-center justify-between gap-x-3 gap-y-1 py-1 sm:gap-x-6">
          <a
            className="inline-flex items-center gap-2.5 text-ink no-underline"
            href="/"
            aria-label={t("app.samskaStoreHome")}
          >
            <svg aria-hidden="true" viewBox="0 0 34 34" className="h-8 w-8 flex-none">
              <circle cx="17" cy="17" r="15" fill="none" stroke="currentColor" strokeWidth="2.5" />
              <circle
                cx="17"
                cy="17"
                r="7"
                className="fill-brand"
                stroke="currentColor"
                strokeWidth="2"
              />
              <path d="M17 0v6M17 28v6M0 17h6M28 17h6" stroke="currentColor" strokeWidth="2" />
            </svg>
            <span className="text-[1.3rem] font-black uppercase tracking-[0.02em] [font-stretch:125%]">
              {t("app.samska")}
            </span>{" "}
            <span
              aria-hidden="true"
              className="self-start rounded-[3px] border-[1.5px] border-ink px-1.5 font-mono text-[0.6rem] font-medium tracking-[0.14em] max-[34rem]:hidden"
            >
              {t("app.store")}
            </span>
          </a>
          <HeaderMenu label={t("app.primary")}>
            <a
              className={navLinkClassName(isStorefront)}
              href="/"
              aria-current={isStorefront ? "page" : undefined}
            >
              {t("app.market")}
            </a>
            {canAdminister ? (
              <a
                className={navLinkClassName(isAdmin)}
                href="/admin/products"
                aria-current={isAdmin ? "page" : undefined}
              >
                {t("app.admin")}
              </a>
            ) : null}
            {auth.state.status === "signed-in" ? (
              <a
                className={navLinkClassName(isOrders)}
                href={ordersPath}
                aria-current={isOrders ? "page" : undefined}
              >
                {t("app.orders")}
              </a>
            ) : null}
            <AccountControls
              state={auth.state}
              onSignOut={auth.signOut}
              isCurrent={path === accountPath}
            />
            <span className="mt-2 min-[40rem]:ml-2 min-[40rem]:mt-0">
              <LanguageToggle />
            </span>
            <span className="mt-2 min-[40rem]:ml-2 min-[40rem]:mt-0">
              <ThemeToggle />
            </span>
          </HeaderMenu>
        </div>
      </header>
      <main
        className="mx-auto w-[min(100%-2.5rem,76rem)] flex-1 py-[clamp(1.25rem,3vw,2.25rem)]"
        id="main-content"
        tabIndex={-1}
      >
        <Suspense fallback={<PageFallback />}>{renderSurface(path, auth.state)}</Suspense>
      </main>
      <footer className="border-t-2 border-ink bg-surface print:hidden">
        <div className="mx-auto flex w-[min(100%-2.5rem,76rem)] flex-wrap items-center justify-between gap-2 py-6 text-sm text-muted">
          <p className="font-mono text-xs font-semibold uppercase tracking-[0.12em] text-ink">
            {t("app.samskaStore")}
          </p>
          <p className="flex flex-wrap items-center gap-x-4 gap-y-1">
            <a className="text-ink underline" href={caseStudyPath}>
              {t("app.caseStudy")}
            </a>
            <span>{t("app.2026SamskaStore")}</span>
          </p>
        </div>
      </footer>
    </div>
  );
}

/** The manageable area: its own header and navigation, with no storefront or Cart links. */
function AdminShell({
  path,
  auth,
  onSignOut,
  children,
}: {
  path: string;
  auth: AuthState;
  onSignOut: () => Promise<void>;
  children: ReactNode;
}) {
  useLanguage();
  const inOperations = path === operationsPath;
  const inOrders = path === adminOrdersPath;
  const inSecurity = path === adminSecurityPath;
  const inStock = path === adminStockPath;
  const inCodes = path === adminDiscountCodesPath;
  const inAudit = path === adminAuditLogPath;
  const inCsv = path === adminCatalogCsvPath;
  const inProducts =
    !inOperations && !inOrders && !inSecurity && !inStock && !inCodes && !inAudit && !inCsv;

  return (
    <div className="flex min-h-screen flex-col">
      <a
        className="absolute left-3 top-3 z-[2] -translate-y-[200%] rounded-sm bg-ink px-3.5 py-2.5 text-canvas focus:translate-y-0"
        href="#main-content"
      >
        {t("app.skipToMainContent")}
      </a>
      <header className="sticky top-0 z-20 border-b-2 border-ink bg-ink text-canvas print:hidden">
        <div className="mx-auto flex min-h-[3.75rem] w-[min(100%-2.5rem,76rem)] flex-wrap items-center justify-between gap-x-3 gap-y-1 py-1 sm:gap-x-6">
          <a
            className="inline-flex items-center gap-2.5 text-canvas no-underline"
            href={adminProductsPath}
            aria-label={t("app.samskaAdminHome")}
          >
            <span className="text-[1.3rem] font-black uppercase tracking-[0.02em] [font-stretch:125%]">
              {t("app.samska")}
            </span>{" "}
            <span className="self-start rounded-[3px] border-[1.5px] border-canvas px-1.5 font-mono text-[0.6rem] font-medium tracking-[0.14em]">
              {t("app.admin2")}
            </span>
          </a>
          <HeaderMenu label={t("app.admin")} inverted>
            <a
              className={adminNavClassName(inProducts)}
              href={adminProductsPath}
              aria-current={inProducts ? "page" : undefined}
            >
              {t("app.products")}
            </a>
            <a
              className={adminNavClassName(inOrders)}
              href={adminOrdersPath}
              aria-current={inOrders ? "page" : undefined}
            >
              {t("app.orders")}
            </a>
            <a
              className={adminNavClassName(inStock)}
              href={adminStockPath}
              aria-current={inStock ? "page" : undefined}
            >
              {t("app.stock")}
            </a>
            <a
              className={adminNavClassName(inCodes)}
              href={adminDiscountCodesPath}
              aria-current={inCodes ? "page" : undefined}
            >
              {t("app.codes")}
            </a>
            <a
              className={adminNavClassName(inCsv)}
              href={adminCatalogCsvPath}
              aria-current={inCsv ? "page" : undefined}
            >
              {t("app.csv")}
            </a>
            <a
              className={adminNavClassName(inAudit)}
              href={adminAuditLogPath}
              aria-current={inAudit ? "page" : undefined}
            >
              {t("app.audit")}
            </a>
            <a
              className={adminNavClassName(inOperations)}
              href={operationsPath}
              aria-current={inOperations ? "page" : undefined}
            >
              {t("app.operations")}
            </a>
            <a
              className={adminNavClassName(inSecurity)}
              href={adminSecurityPath}
              aria-current={inSecurity ? "page" : undefined}
            >
              {t("app.security")}
            </a>
            <a className={adminNavClassName(false)} href="/">
              {t("app.viewStore")}
            </a>
            {auth.status === "signed-in" ? (
              <Button
                className="max-[39.99rem]:order-last max-[39.99rem]:mt-2 max-[39.99rem]:min-h-12 max-[39.99rem]:w-full"
                variant="secondary"
                size="sm"
                onClick={() => void onSignOut().then(() => window.location.assign("/"))}
              >
                {t("app.signOut")}
              </Button>
            ) : null}
            <span className="mt-2 min-[40rem]:ml-2 min-[40rem]:mt-0">
              <LanguageToggle inverted />
            </span>
            <span className="mt-2 min-[40rem]:ml-2 min-[40rem]:mt-0">
              <ThemeToggle inverted />
            </span>
          </HeaderMenu>
        </div>
      </header>
      <main
        className="mx-auto w-[min(100%-2.5rem,76rem)] flex-1 py-[clamp(1.25rem,3vw,2.25rem)]"
        id="main-content"
        tabIndex={-1}
      >
        {children}
      </main>
    </div>
  );
}

function adminNavClassName(isCurrent: boolean): string {
  return `flex min-h-12 items-center rounded-sm border-[1.5px] px-3 font-mono text-[0.8rem] font-medium uppercase tracking-[0.06em] no-underline min-[40rem]:inline-flex min-[40rem]:min-h-0 min-[40rem]:py-2.5 ${
    isCurrent
      ? "border-canvas bg-canvas text-ink"
      : "border-transparent text-canvas hover:border-canvas"
  }`;
}

function AccountControls({
  state,
  onSignOut,
  isCurrent,
}: {
  state: AuthState;
  onSignOut: () => Promise<void>;
  isCurrent: boolean;
}) {
  useLanguage();
  if (state.status === "signed-in") {
    return (
      <>
        <span className="max-w-[10rem] truncate px-2 font-mono text-[0.75rem] text-muted max-[40rem]:hidden">
          {state.account.displayName}
        </span>
        <Button
          className="max-[39.99rem]:order-last max-[39.99rem]:mt-2 max-[39.99rem]:min-h-12 max-[39.99rem]:w-full"
          variant="secondary"
          size="sm"
          onClick={() => void onSignOut().then(() => window.location.assign("/"))}
        >
          {t("app.signOut")}
        </Button>
      </>
    );
  }

  if (state.status === "anonymous") {
    return (
      <a
        className={navLinkClassName(isCurrent)}
        href={accountPath}
        aria-current={isCurrent ? "page" : undefined}
      >
        {t("app.signIn")}
      </a>
    );
  }

  return null;
}

function renderSurface(path: string, auth: AuthState) {
  if (path === accountPath) {
    return <AccountPage />;
  }

  if (path === caseStudyPath) {
    return <CaseStudyPage />;
  }

  const isCheckout = path === checkoutPath;
  const orderMatch = orderTrackingPattern.exec(path);
  const isOrdersPath = path === ordersPath || orderMatch !== null;
  const isOperationsPath = path === operationsPath;
  const isAdminPath =
    path === adminProductsPath ||
    path.startsWith(`${adminProductsPath}/`) ||
    isOperationsPath ||
    path === adminSecurityPath ||
    path === adminStockPath ||
    path === adminDiscountCodesPath ||
    path === adminAuditLogPath ||
    path === adminCatalogCsvPath ||
    path === adminOrdersPath;

  if ((isCheckout || isAdminPath || isOrdersPath) && auth.status === "loading") {
    return <StatusMessage tone="pending">{t("app.checkingYourSession")}</StatusMessage>;
  }

  if ((isCheckout || isAdminPath || isOrdersPath) && auth.status === "anonymous") {
    return (
      <AccountPage
        notice={
          isAdminPath
            ? t("app.signInAdmin")
            : isOrdersPath
              ? t("app.signInOrders")
              : t("app.signInCheckout")
        }
      />
    );
  }

  if (path === ordersPath) {
    return <OrdersPage />;
  }

  if (orderMatch !== null) {
    const orderId = decodePathSegment(orderMatch[1]);

    if (orderId !== null) {
      return <TrackingPage orderId={orderId} />;
    }
  }

  if (isAdminPath && auth.status === "signed-in" && auth.account.role !== "ADMIN") {
    return (
      <section className="grid gap-3">
        <h1 className="text-4xl font-black uppercase">{t("app.notAllowed")}</h1>
        <p>{t("app.yourAccountCannotManage")}</p>
        <p>
          <a className="font-bold underline" href="/">
            {t("app.backToTheMarket")}
          </a>
        </p>
      </section>
    );
  }

  if (path === marketPath || path === checkoutPath) {
    return <Catalog />;
  }

  if (isOperationsPath) {
    return <OperationsPage />;
  }

  if (path === adminSecurityPath) {
    return <AdminSecurity />;
  }

  if (path === adminOrdersPath) {
    return <AdminOrders />;
  }

  if (path === adminStockPath) {
    return <AdminStock />;
  }

  if (path === adminCatalogCsvPath) {
    return <AdminCatalogCsv />;
  }

  if (path === adminAuditLogPath) {
    return <AdminAuditLog />;
  }

  if (path === adminDiscountCodesPath) {
    return <AdminDiscountCodes />;
  }

  if (path === adminProductsPath) {
    return <AdminProducts />;
  }

  if (path === adminProductNewPath) {
    return <AdminProductCreate />;
  }

  const editMatch = adminProductEditPattern.exec(path);

  if (editMatch !== null) {
    const productId = decodePathSegment(editMatch[1]);

    if (productId !== null) {
      return <AdminProductEdit productId={productId} />;
    }
  }

  return <NotFound />;
}

function decodePathSegment(segment: string): string | null {
  try {
    return decodeURIComponent(segment);
  } catch {
    return null;
  }
}

function navLinkClassName(isCurrent: boolean): string {
  return `flex min-h-12 items-center rounded-sm border-[1.5px] px-3 font-mono text-[0.8rem] font-medium uppercase tracking-[0.06em] no-underline min-[40rem]:inline-flex min-[40rem]:min-h-0 min-[40rem]:py-2.5 ${
    isCurrent ? "border-ink bg-ink text-canvas" : "border-transparent text-ink hover:border-ink"
  }`;
}
