import { apiFetch } from "../http";

export interface Account {
  id: string;
  email: string;
  displayName: string;
  role: "CUSTOMER" | "ADMIN";
}

export type AuthErrorKind =
  | "invalid"
  | "credentials"
  | "two-step-required"
  | "invalid-code"
  | "locked"
  | "network"
  | "server";

/** The second step of sign-in: a code from the authenticator app, or one recovery code. */
export interface SecondStep {
  code?: string;
  recoveryCode?: string;
}

export class AuthApiError extends Error {
  readonly kind: AuthErrorKind;
  /** How long to wait before trying again, when the server said so (kind "locked"). */
  readonly retryAfterSeconds: number | null;

  constructor(kind: AuthErrorKind, retryAfterSeconds: number | null = null) {
    super(kind);
    this.kind = kind;
    this.retryAfterSeconds = retryAfterSeconds;
  }
}

export async function currentAccount(): Promise<Account | null> {
  const response = await call("/api/auth/me");

  if (response.status === 204) {
    return null;
  }

  return readAccount(response, 200);
}

export async function signIn(
  email: string,
  password: string,
  secondStep: SecondStep = {},
): Promise<Account> {
  const response = await call("/api/auth/login", { email, password, ...secondStep });

  if (response.status === 401) {
    const payload: unknown = await response
      .clone()
      .json()
      .catch(() => null);

    if (isErrorCode(payload, "two-step-required")) {
      throw new AuthApiError("two-step-required");
    }
  }

  if (response.status === 429) {
    const seconds = Number.parseInt(response.headers.get("Retry-After") ?? "", 10);

    throw new AuthApiError("locked", Number.isFinite(seconds) && seconds > 0 ? seconds : null);
  }

  return readAccount(response, 200);
}

function isErrorCode(payload: unknown, code: string): boolean {
  return (
    typeof payload === "object" &&
    payload !== null &&
    (payload as Record<string, unknown>).code === code
  );
}

export async function signOut(): Promise<void> {
  const response = await call("/api/auth/logout", {});

  if (response.status !== 204) {
    throw new AuthApiError("server");
  }
}

async function call(path: string, body?: unknown): Promise<Response> {
  try {
    return await apiFetch(
      path,
      body === undefined
        ? undefined
        : {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify(body),
          },
    );
  } catch {
    throw new AuthApiError("network");
  }
}

async function readAccount(response: Response, expected: number): Promise<Account> {
  if (response.status !== expected) {
    throw new AuthApiError(kindFor(response.status));
  }

  const payload: unknown = await response.json().catch(() => null);

  if (!isAccount(payload)) {
    throw new AuthApiError("server");
  }

  return payload;
}

function kindFor(status: number): AuthErrorKind {
  if (status === 400) return "invalid";
  if (status === 401) return "credentials";
  if (status === 422) return "invalid-code";
  if (status === 429) return "locked";
  return "server";
}

function isAccount(value: unknown): value is Account {
  if (typeof value !== "object" || value === null) {
    return false;
  }

  const candidate = value as Record<string, unknown>;

  return (
    typeof candidate.id === "string" &&
    typeof candidate.email === "string" &&
    typeof candidate.displayName === "string" &&
    (candidate.role === "CUSTOMER" || candidate.role === "ADMIN")
  );
}
