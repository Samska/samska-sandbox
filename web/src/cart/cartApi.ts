import { apiFetch } from "../http";
export interface CartItemResponse {
  productId: string;
  name: string;
  quantity: number;
  unitPrice: number;
  lineSubtotal: number;
  /** The chosen variant (SS-135), or null for a Product without variants. */
  variantId?: string | null;
  variant?: string | null;
}

/** A Cart line's identity: a variant ID is unique, so it stands for the line when there is one. */
export function lineKey(item: Pick<CartItemResponse, "productId" | "variantId">): string {
  return item.variantId ?? item.productId;
}

export interface CartResponse {
  items: CartItemResponse[];
  /** What the server charges: the subtotal less the discount (SS-134). */
  total: number;
  revision: number;
  subtotal?: number;
  /** The applied discount code, or null/absent when none is. */
  discountCode?: string | null;
  discount?: number;
  /** Why an applied code no longer works (it expired or ran out); the discount is then 0. */
  discountProblem?: DiscountProblem | null;
}

export type DiscountProblem =
  "discount-unknown" | "discount-inactive" | "discount-expired" | "discount-used-up";

const discountProblems: readonly string[] = [
  "discount-unknown",
  "discount-inactive",
  "discount-expired",
  "discount-used-up",
];

export type CartApiErrorKind =
  | "bad-request"
  | "not-found"
  | "out-of-stock"
  | "network"
  | "server"
  | "invalid-response"
  | DiscountProblem;

export class CartApiError extends Error {
  readonly kind: CartApiErrorKind;
  readonly available: number | null;

  constructor(kind: CartApiErrorKind, available: number | null = null) {
    super(kind);
    this.kind = kind;
    this.available = available;
  }
}

/** Applies a discount code to the Cart; the server rejects an unknown, inactive, expired or used-up code. */
export async function applyDiscountCode(code: string): Promise<CartResponse> {
  return requestCart("/api/cart/discount", 200, {
    method: "PUT",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ code }),
  });
}

export async function removeDiscountCode(): Promise<CartResponse> {
  return requestCart("/api/cart/discount", 200, { method: "DELETE" });
}

export async function getCart(): Promise<CartResponse> {
  return requestCart("/api/cart", 200);
}

export async function addCartItem(
  productId: string,
  quantity: number,
  variantId?: string,
): Promise<CartResponse> {
  return requestCart("/api/cart/items", 200, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(
      variantId === undefined ? { productId, quantity } : { productId, quantity, variantId },
    ),
  });
}

function itemPath(productId: string, variantId: string | null | undefined): string {
  const path = `/api/cart/items/${encodeURIComponent(productId)}`;

  return variantId ? `${path}?variantId=${encodeURIComponent(variantId)}` : path;
}

export async function updateCartItem(
  productId: string,
  quantity: number,
  variantId?: string | null,
): Promise<CartResponse> {
  return requestCart(itemPath(productId, variantId), 200, {
    method: "PATCH",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ quantity }),
  });
}

export async function removeCartItem(
  productId: string,
  variantId?: string | null,
): Promise<CartResponse> {
  return requestCart(itemPath(productId, variantId), 200, {
    method: "DELETE",
  });
}

async function requestCart(
  path: string,
  expectedStatus: number,
  options?: RequestInit,
): Promise<CartResponse> {
  let response: Response;

  try {
    response = await apiFetch(path, options);
  } catch {
    throw new CartApiError("network");
  }

  if (response.status !== expectedStatus) {
    throw await errorFor(response);
  }

  let payload: unknown;

  try {
    payload = await response.json();
  } catch {
    throw new CartApiError("invalid-response");
  }

  if (!isCartResponse(payload)) {
    throw new CartApiError("invalid-response");
  }

  return payload;
}

async function errorFor(response: Response): Promise<CartApiError> {
  if (response.status === 409) {
    const body: unknown = await response.json().catch(() => null);

    if (
      typeof body === "object" &&
      body !== null &&
      (body as Record<string, unknown>).code === "out-of-stock" &&
      isInteger((body as Record<string, unknown>).available)
    ) {
      return new CartApiError("out-of-stock", (body as { available: number }).available);
    }
  }

  if (response.status === 400) {
    const body: unknown = await response.json().catch(() => null);
    const code =
      typeof body === "object" && body !== null ? (body as { code?: unknown }).code : null;

    if (typeof code === "string" && discountProblems.includes(code)) {
      return new CartApiError(code as DiscountProblem);
    }
  }

  return new CartApiError(errorKindFor(response.status));
}

function errorKindFor(status: number): CartApiErrorKind {
  if (status === 400) {
    return "bad-request";
  }

  if (status === 404) {
    return "not-found";
  }

  return "server";
}

function isCartResponse(value: unknown): value is CartResponse {
  if (typeof value !== "object" || value === null || Array.isArray(value)) {
    return false;
  }

  const cart = value as Record<string, unknown>;
  const keys = Object.keys(cart);
  const extra = ["subtotal", "discountCode", "discount", "discountProblem"];

  return (
    keys.length === 3 + extra.filter((key) => keys.includes(key)).length &&
    keys.includes("items") &&
    keys.includes("total") &&
    keys.includes("revision") &&
    Array.isArray(cart.items) &&
    cart.items.every(isCartItemResponse) &&
    isFiniteNumber(cart.total) &&
    isInteger(cart.revision) &&
    cart.revision >= 0 &&
    (cart.subtotal === undefined || isFiniteNumber(cart.subtotal)) &&
    (cart.discount === undefined || isFiniteNumber(cart.discount)) &&
    (cart.discountCode === undefined ||
      cart.discountCode === null ||
      typeof cart.discountCode === "string") &&
    (cart.discountProblem === undefined ||
      cart.discountProblem === null ||
      (typeof cart.discountProblem === "string" && discountProblems.includes(cart.discountProblem)))
  );
}

function isCartItemResponse(value: unknown): value is CartItemResponse {
  if (typeof value !== "object" || value === null || Array.isArray(value)) {
    return false;
  }

  const item = value as Record<string, unknown>;
  const keys = Object.keys(item);

  return (
    keys.length === 5 + (keys.includes("variantId") ? 1 : 0) + (keys.includes("variant") ? 1 : 0) &&
    keys.includes("productId") &&
    keys.includes("name") &&
    keys.includes("quantity") &&
    keys.includes("unitPrice") &&
    keys.includes("lineSubtotal") &&
    typeof item.productId === "string" &&
    (item.variantId === undefined ||
      item.variantId === null ||
      typeof item.variantId === "string") &&
    (item.variant === undefined || item.variant === null || typeof item.variant === "string") &&
    typeof item.name === "string" &&
    isInteger(item.quantity) &&
    item.quantity >= 1 &&
    isFiniteNumber(item.unitPrice) &&
    item.unitPrice >= 0 &&
    isFiniteNumber(item.lineSubtotal) &&
    item.lineSubtotal >= 0
  );
}

function isFiniteNumber(value: unknown): value is number {
  return typeof value === "number" && Number.isFinite(value);
}

function isInteger(value: unknown): value is number {
  return typeof value === "number" && Number.isInteger(value);
}
