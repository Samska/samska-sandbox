import { t } from "./i18n/i18n";

/** The browser tab title for a path, so tabs and history entries say which screen they are. */
export function pageTitle(path: string): string {
  const name = screenName(path);
  const site = t("pageTitle.site");
  return name === null ? site : `${name} · ${site}`;
}

function screenName(path: string): string | null {
  if (path === "/case-study") return t("pageTitle.caseStudy");
  if (path === "/checkout") return t("pageTitle.checkout");
  if (path === "/account") return t("pageTitle.signIn");
  if (path === "/orders") return t("pageTitle.yourOrders");
  if (/^\/orders\/[^/]+$/.test(path)) return t("pageTitle.orderTracking");
  if (path === "/admin/products") return t("pageTitle.adminProducts");
  if (path === "/admin/products/new") return t("pageTitle.newProduct");
  if (/^\/admin\/products\/[^/]+\/edit$/.test(path)) return t("pageTitle.editProduct");
  if (path === "/admin/orders") return t("pageTitle.adminOrders");
  if (path === "/admin/stock") return t("pageTitle.adminStock");
  if (path === "/admin/discount-codes") return t("pageTitle.discountCodes");
  if (path === "/admin/catalog-csv") return t("pageTitle.catalogCsv");
  if (path === "/admin/audit-log") return t("pageTitle.auditLog");
  if (path === "/admin/operations") return t("pageTitle.operations");
  return null;
}
