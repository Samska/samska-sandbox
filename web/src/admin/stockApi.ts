import { apiFetch } from "../http";
import { isPage, listQuery, type Page } from "../paging";

export type StockAction = "ADD" | "REMOVE" | "SET";

export const reasonMaxLength = 200;
export const maxOnHand = 100_000;
export const maxThreshold = 1_000;

/** One line of a Product's stock history. */
export interface StockMovement {
  id: number;
  delta: number;
  stockAfter: number;
  reason: string;
  actor: string;
  createdAt: string;
}

export type StockErrorKind = "bad-request" | "forbidden" | "not-found" | "network" | "server";

export class StockError extends Error {
  readonly kind: StockErrorKind;

  constructor(kind: StockErrorKind) {
    super(kind);
    this.kind = kind;
  }
}

/** The stock a Product would have after the change, or null when the change is not allowed. */
export function stockAfter(current: number, action: StockAction, quantity: number): number | null {
  if (!Number.isInteger(quantity) || quantity < 0) {
    return null;
  }
  const after =
    action === "ADD" ? current + quantity : action === "REMOVE" ? current - quantity : quantity;

  return after >= 0 && after <= maxOnHand && after !== current ? after : null;
}

export async function getLowStockThreshold(): Promise<number> {
  const payload = await send("/api/admin/stock/settings");

  return thresholdOf(payload);
}

export async function setLowStockThreshold(threshold: number): Promise<number> {
  const payload = await send("/api/admin/stock/settings", {
    method: "PUT",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ lowStockThreshold: threshold }),
  });

  return thresholdOf(payload);
}

export async function adjustStock(
  productId: string,
  action: StockAction,
  quantity: number,
  reason: string,
): Promise<StockMovement> {
  const payload = await send(`/api/admin/stock/${encodeURIComponent(productId)}/adjustments`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ action, quantity, reason }),
  });

  if (!isMovement(payload)) {
    throw new StockError("server");
  }

  return payload;
}

export async function listStockHistory(productId: string, page = 1): Promise<Page<StockMovement>> {
  const payload = await send(
    `/api/admin/stock/${encodeURIComponent(productId)}/history${listQuery({ page })}`,
  );

  if (!isPage(payload, isMovement)) {
    throw new StockError("server");
  }

  return payload;
}

function thresholdOf(payload: unknown): number {
  const value = (payload as { lowStockThreshold?: unknown } | null)?.lowStockThreshold;

  if (typeof value !== "number" || !Number.isInteger(value)) {
    throw new StockError("server");
  }

  return value;
}

async function send(path: string, init?: RequestInit): Promise<unknown> {
  let response: Response;

  try {
    response = await apiFetch(path, init);
  } catch {
    throw new StockError("network");
  }

  if (response.status === 400) throw new StockError("bad-request");
  if (response.status === 403) throw new StockError("forbidden");
  if (response.status === 404) throw new StockError("not-found");
  if (response.status !== 200) throw new StockError("server");

  try {
    return await response.json();
  } catch {
    throw new StockError("server");
  }
}

function isMovement(value: unknown): value is StockMovement {
  if (typeof value !== "object" || value === null) return false;
  const movement = value as Record<string, unknown>;

  return (
    typeof movement.id === "number" &&
    typeof movement.delta === "number" &&
    typeof movement.stockAfter === "number" &&
    typeof movement.reason === "string" &&
    typeof movement.actor === "string" &&
    typeof movement.createdAt === "string"
  );
}
