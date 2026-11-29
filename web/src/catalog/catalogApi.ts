import { apiFetch } from "../http";
import { t } from "../i18n/i18n";
import { isPage, listQuery, type Page } from "../paging";
/** The fixed set of Product categories; a Product has at most one. */
export const productCategories = ["Bags", "Kitchen", "Home", "Workshop"] as const;
export type ProductCategory = (typeof productCategories)[number];

/** The words for a category; the stored value stays the English name, only the label is translated. */
export function productCategoryLabel(category: ProductCategory): string {
  return t(`catalog.category.${category}`);
}

export function isProductCategory(value: unknown): value is ProductCategory {
  return productCategories.some((category) => category === value);
}

/** How the server orders a page of Products; "name" is the default. */
export const productSorts = ["name", "price_asc", "price_desc", "newest"] as const;
export type ProductSort = (typeof productSorts)[number];

/** Getters, so each label follows the current language when it is read. */
export const productSortLabels: Record<ProductSort, string> = {
  get name() {
    return t("catalog.sort.name");
  },
  get price_asc() {
    return t("catalog.sort.priceAsc");
  },
  get price_desc() {
    return t("catalog.sort.priceDesc");
  },
  get newest() {
    return t("catalog.sort.newest");
  },
};

export function isProductSort(value: unknown): value is ProductSort {
  return productSorts.some((sort) => sort === value);
}

/** One size and colour of a Product (SS-135). {@code price} already includes the {@code priceDelta}. */
export interface VariantResponse {
  id: string;
  size: string;
  colour: string;
  priceDelta: number;
  price: number;
  stock: number;
  lowStock: boolean;
}

/** A variant as the Product form submits it: no {@code id} for a new one; the stock is its units on hand. */
export interface VariantRequest {
  id?: string;
  size: string;
  colour: string;
  priceDelta: number;
  stock: number;
}

export interface CreateProductRequest {
  name: string;
  description: string;
  price: number;
  mediaKey: string | null;
  stock?: number;
  category?: ProductCategory | null;
  /** Omitted leaves the variants as they are; a list (even an empty one) replaces them all. */
  variants?: VariantRequest[];
}

export interface ProductResponse {
  id: string;
  name: string;
  description: string;
  price: number;
  mediaKey: string | null;
  uploadedMediaId: string | null;
  /** Every uploaded image in display order; the first is the primary (SS-133). Absent from older servers. */
  imageIds?: string[];
  /** Units a customer can still buy; absent in responses from older servers. */
  stock?: number;
  /** The Product's category; absent in responses from older servers. */
  category?: ProductCategory | null;
  /** True when few units are left (above zero, within the store's low-stock threshold); SS-132. */
  lowStock?: boolean;
  /** The variants to choose from, empty for a Product without any (SS-135). Absent from older servers. */
  variants?: VariantResponse[];
}

export type CatalogApiErrorKind =
  | "bad-request"
  | "not-found"
  | "conflict"
  | "too-large"
  | "storage-full"
  | "unsupported-media"
  | "network"
  | "server"
  | "invalid-response";

export class CatalogApiError extends Error {
  readonly kind: CatalogApiErrorKind;

  constructor(kind: CatalogApiErrorKind) {
    super(kind);
    this.kind = kind;
  }
}

export async function createProduct(request: CreateProductRequest): Promise<ProductResponse> {
  return requestProduct("/api/products", 201, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(request),
  });
}

export async function updateProduct(
  id: string,
  request: CreateProductRequest,
): Promise<ProductResponse> {
  return requestProduct(`/api/products/${encodeURIComponent(id)}`, 200, {
    method: "PUT",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(request),
  });
}

export async function deleteProduct(id: string): Promise<void> {
  return requestWithoutBody(`/api/products/${encodeURIComponent(id)}`, "DELETE");
}

export async function getProduct(id: string): Promise<ProductResponse> {
  return requestProduct(`/api/products/${encodeURIComponent(id)}`, 200);
}

export async function uploadProductMedia(id: string, file: File): Promise<ProductResponse> {
  const body = new FormData();
  body.append("file", file);

  return requestProduct(`/api/products/${encodeURIComponent(id)}/media`, 200, {
    method: "PUT",
    body,
  });
}

/** The most images one Product may have; the server enforces it too. */
export const maxProductImages = 6;

/** Adds an image after the existing ones; the first image of a Product becomes its primary. */
export async function addProductImage(id: string, file: File): Promise<ProductResponse> {
  const body = new FormData();
  body.append("file", file);

  return requestProduct(`/api/products/${encodeURIComponent(id)}/images`, 201, {
    method: "POST",
    body,
  });
}

/** Sets the order of the images; the first becomes the primary. */
export async function reorderProductImages(
  id: string,
  imageIds: string[],
): Promise<ProductResponse> {
  return requestProduct(`/api/products/${encodeURIComponent(id)}/images/order`, 200, {
    method: "PUT",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ imageIds }),
  });
}

/** Removes one image; when it was the primary, the next one takes its place. */
export async function removeProductImage(id: string, imageId: string): Promise<ProductResponse> {
  return requestProduct(
    `/api/products/${encodeURIComponent(id)}/images/${encodeURIComponent(imageId)}`,
    200,
    { method: "DELETE" },
  );
}

export async function removeProductMedia(id: string): Promise<void> {
  return requestWithoutBody(`/api/products/${encodeURIComponent(id)}/media`, "DELETE");
}

export interface ListProductsOptions {
  page?: number;
  size?: number;
  /** Case-insensitive part of a Product name, matched by the server. */
  q?: string;
  category?: ProductCategory;
  sort?: ProductSort;
}

/** The largest page the server returns. */
const maxPageSize = 50;

export async function listProducts(
  options: ListProductsOptions = {},
): Promise<Page<ProductResponse>> {
  let response: Response;

  try {
    response = await apiFetch(
      `/api/products${listQuery({
        page: options.page,
        size: options.size,
        q: options.q?.trim(),
        category: options.category,
        sort: options.sort === "name" ? undefined : options.sort,
      })}`,
    );
  } catch {
    throw new CatalogApiError("network");
  }

  if (response.status !== 200) {
    throw new CatalogApiError(errorKindFor(response.status));
  }

  let payload: unknown;

  try {
    payload = await response.json();
  } catch {
    throw new CatalogApiError("invalid-response");
  }

  if (!isPage(payload, isProductResponse)) {
    throw new CatalogApiError("invalid-response");
  }

  return payload;
}

/** Every Product, read page by page; for the Admin list, which filters and sorts the whole catalog. */
export async function listAllProducts(): Promise<ProductResponse[]> {
  const products: ProductResponse[] = [];

  for (let page = 1; ; page += 1) {
    const result = await listProducts({ page, size: maxPageSize });
    products.push(...result.items);

    if (result.items.length === 0 || products.length >= result.total) {
      return products;
    }
  }
}

async function requestWithoutBody(path: string, method: string): Promise<void> {
  let response: Response;

  try {
    response = await apiFetch(path, { method });
  } catch {
    throw new CatalogApiError("network");
  }

  if (response.status !== 204) {
    throw new CatalogApiError(errorKindFor(response.status));
  }
}

async function requestProduct(
  path: string,
  expectedStatus: number,
  options?: RequestInit,
): Promise<ProductResponse> {
  let response: Response;

  try {
    response = await apiFetch(path, options);
  } catch {
    throw new CatalogApiError("network");
  }

  if (response.status !== expectedStatus) {
    throw new CatalogApiError(await errorKindForResponse(response));
  }

  let payload: unknown;

  try {
    payload = await response.json();
  } catch {
    throw new CatalogApiError("invalid-response");
  }

  if (!isProductResponse(payload)) {
    throw new CatalogApiError("invalid-response");
  }

  return payload;
}

async function errorKindForResponse(response: Response): Promise<CatalogApiErrorKind> {
  if (response.status === 413 && (await errorCodeFor(response)) === "storage-capacity-exceeded") {
    return "storage-full";
  }

  return errorKindFor(response.status);
}

async function errorCodeFor(response: Response): Promise<string | null> {
  try {
    const payload: unknown = await response.json();

    if (typeof payload === "object" && payload !== null && !Array.isArray(payload)) {
      const code = (payload as Record<string, unknown>).code;
      return typeof code === "string" ? code : null;
    }
  } catch {
    return null;
  }

  return null;
}

function errorKindFor(status: number): CatalogApiErrorKind {
  if (status === 400) {
    return "bad-request";
  }

  if (status === 404) {
    return "not-found";
  }

  if (status === 409) {
    return "conflict";
  }

  if (status === 413) {
    return "too-large";
  }

  if (status === 415) {
    return "unsupported-media";
  }

  return "server";
}

function isVariantResponse(value: unknown): value is VariantResponse {
  if (typeof value !== "object" || value === null || Array.isArray(value)) {
    return false;
  }

  const variant = value as Record<string, unknown>;

  return (
    Object.keys(variant).length === 7 &&
    typeof variant.lowStock === "boolean" &&
    typeof variant.id === "string" &&
    typeof variant.size === "string" &&
    typeof variant.colour === "string" &&
    typeof variant.priceDelta === "number" &&
    typeof variant.price === "number" &&
    Number.isFinite(variant.price) &&
    Number.isInteger(variant.stock) &&
    (variant.stock as number) >= 0
  );
}

function isProductResponse(value: unknown): value is ProductResponse {
  if (typeof value !== "object" || value === null || Array.isArray(value)) {
    return false;
  }

  const product = value as Record<string, unknown>;
  const keys = Object.keys(product);

  const hasStock = keys.includes("stock");
  const hasCategory = keys.includes("category");
  const hasLowStock = keys.includes("lowStock");
  const hasImages = keys.includes("imageIds");
  const hasVariants = keys.includes("variants");

  return (
    keys.length ===
      6 +
        (hasStock ? 1 : 0) +
        (hasCategory ? 1 : 0) +
        (hasLowStock ? 1 : 0) +
        (hasImages ? 1 : 0) +
        (hasVariants ? 1 : 0) &&
    (!hasVariants ||
      (Array.isArray(product.variants) && product.variants.every(isVariantResponse))) &&
    (!hasImages ||
      (Array.isArray(product.imageIds) &&
        product.imageIds.every((imageId) => typeof imageId === "string"))) &&
    (!hasLowStock || typeof product.lowStock === "boolean") &&
    (!hasStock || (Number.isInteger(product.stock) && (product.stock as number) >= 0)) &&
    (!hasCategory || product.category === null || isProductCategory(product.category)) &&
    keys.includes("id") &&
    keys.includes("name") &&
    keys.includes("description") &&
    keys.includes("price") &&
    keys.includes("mediaKey") &&
    keys.includes("uploadedMediaId") &&
    typeof product.id === "string" &&
    typeof product.name === "string" &&
    typeof product.description === "string" &&
    typeof product.price === "number" &&
    Number.isFinite(product.price) &&
    (product.mediaKey === null || typeof product.mediaKey === "string") &&
    (product.uploadedMediaId === null || typeof product.uploadedMediaId === "string")
  );
}
