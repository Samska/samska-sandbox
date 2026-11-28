import { apiFetch } from "../http";

export interface TwoStepStatus {
  available: boolean;
  enabled: boolean;
  enabledAt: string | null;
  recoveryCodesLeft: number;
}

export interface TwoStepSetup {
  secret: string;
  otpauthUri: string;
  setupToken: string;
}

export type TwoStepErrorKind = "invalid-code" | "locked" | "unavailable" | "network" | "server";

export class TwoStepApiError extends Error {
  readonly kind: TwoStepErrorKind;

  constructor(kind: TwoStepErrorKind) {
    super(kind);
    this.kind = kind;
  }
}

const base = "/api/admin/two-step";

export async function readStatus(): Promise<TwoStepStatus> {
  return read(await call(base), isStatus);
}

export async function beginSetup(): Promise<TwoStepSetup> {
  return read(await call(`${base}/setup`, {}), isSetup);
}

/** Turns two-step on; the recovery codes in the answer are shown once. */
export async function enableTwoStep(setupToken: string, code: string): Promise<string[]> {
  const answer = await read(await call(`${base}/enable`, { setupToken, code }), isRecoveryCodes);
  return answer.recoveryCodes;
}

export async function newRecoveryCodes(code: string): Promise<string[]> {
  const answer = await read(await call(`${base}/recovery-codes`, { code }), isRecoveryCodes);
  return answer.recoveryCodes;
}

export async function disableTwoStep(code: string): Promise<TwoStepStatus> {
  return read(await call(`${base}/disable`, { code }), isStatus);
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
    throw new TwoStepApiError("network");
  }
}

async function read<T>(response: Response, check: (value: unknown) => value is T): Promise<T> {
  if (response.status === 422) throw new TwoStepApiError("invalid-code");
  if (response.status === 429) throw new TwoStepApiError("locked");
  if (response.status === 409) throw new TwoStepApiError("unavailable");

  if (response.status !== 200) {
    throw new TwoStepApiError("server");
  }

  const payload: unknown = await response.json().catch(() => null);

  if (!check(payload)) {
    throw new TwoStepApiError("server");
  }

  return payload;
}

function record(value: unknown): Record<string, unknown> | null {
  return typeof value === "object" && value !== null ? (value as Record<string, unknown>) : null;
}

function isStatus(value: unknown): value is TwoStepStatus {
  const candidate = record(value);

  return (
    candidate !== null &&
    typeof candidate.available === "boolean" &&
    typeof candidate.enabled === "boolean" &&
    (candidate.enabledAt === null || typeof candidate.enabledAt === "string") &&
    typeof candidate.recoveryCodesLeft === "number"
  );
}

function isSetup(value: unknown): value is TwoStepSetup {
  const candidate = record(value);

  return (
    candidate !== null &&
    typeof candidate.secret === "string" &&
    typeof candidate.otpauthUri === "string" &&
    typeof candidate.setupToken === "string"
  );
}

function isRecoveryCodes(value: unknown): value is { recoveryCodes: string[] } {
  const candidate = record(value);

  return (
    candidate !== null &&
    Array.isArray(candidate.recoveryCodes) &&
    candidate.recoveryCodes.every((code) => typeof code === "string")
  );
}
