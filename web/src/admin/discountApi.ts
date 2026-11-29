import { apiFetch } from "../http";

export type DiscountKind = "PERCENT" | "FIXED";

export interface DiscountCode {
  code: string;
  kind: DiscountKind;
  value: number;
  /** The last day the code works (ISO date), or null for no expiry. */
  expiresOn: string | null;
  usageLimit: number | null;
  used: number;
  active: boolean;
}

export interface DiscountCodeInput {
  code: string;
  kind: DiscountKind;
  value: number;
  expiresOn: string | null;
  usageLimit: number | null;
  active: boolean;
}

export class DiscountApiError extends Error {
  readonly kind: "exists" | "invalid" | "network" | "server";
  /** The server's explanation for an invalid definition. */
  readonly detail: string | null;

  constructor(kind: DiscountApiError["kind"], detail: string | null = null) {
    super(kind);
    this.kind = kind;
    this.detail = detail;
  }
}

export async function listDiscountCodes(): Promise<DiscountCode[]> {
  const payload = await send("/api/admin/discount-codes", 200);

  if (!Array.isArray(payload) || !payload.every(isDiscountCode)) {
    throw new DiscountApiError("server");
  }

  return payload;
}

export async function createDiscountCode(input: DiscountCodeInput): Promise<DiscountCode> {
  return one(await send("/api/admin/discount-codes", 201, "POST", input));
}

export async function updateDiscountCode(input: DiscountCodeInput): Promise<DiscountCode> {
  return one(
    await send(`/api/admin/discount-codes/${encodeURIComponent(input.code)}`, 200, "PUT", input),
  );
}

function one(payload: unknown): DiscountCode {
  if (!isDiscountCode(payload)) {
    throw new DiscountApiError("server");
  }

  return payload;
}

async function send(
  path: string,
  expected: number,
  method = "GET",
  body?: DiscountCodeInput,
): Promise<unknown> {
  let response: Response;

  try {
    response = await apiFetch(
      path,
      body === undefined
        ? undefined
        : { method, headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) },
    );
  } catch {
    throw new DiscountApiError("network");
  }

  const payload: unknown = await response.json().catch(() => null);

  if (response.status === expected) {
    return payload;
  }

  const code =
    typeof payload === "object" && payload !== null ? (payload as Record<string, unknown>) : {};

  if (response.status === 409 && code.code === "code-exists") {
    throw new DiscountApiError("exists");
  }

  if (response.status === 400 && code.code === "invalid") {
    throw new DiscountApiError("invalid", typeof code.message === "string" ? code.message : null);
  }

  throw new DiscountApiError("server");
}

function isDiscountCode(value: unknown): value is DiscountCode {
  if (typeof value !== "object" || value === null || Array.isArray(value)) {
    return false;
  }

  const item = value as Record<string, unknown>;

  return (
    typeof item.code === "string" &&
    (item.kind === "PERCENT" || item.kind === "FIXED") &&
    typeof item.value === "number" &&
    (item.expiresOn === null || typeof item.expiresOn === "string") &&
    (item.usageLimit === null || Number.isInteger(item.usageLimit)) &&
    Number.isInteger(item.used) &&
    typeof item.active === "boolean"
  );
}
