import { apiFetch } from "../http";

export const maxCsvBytes = 1_048_576;

export type ImportResult = "NEW" | "UPDATE" | "UNCHANGED" | "ERROR";

/** One row of the preview, as the server read it; every cell is the text of the file. */
export interface PreviewRow {
  line: number;
  number: string;
  name: string;
  category: string;
  price: string;
  stock: string;
  result: ImportResult;
  message: string;
}

export interface ImportPreview {
  rows: PreviewRow[];
  created: number;
  updated: number;
  unchanged: number;
  errors: number;
}

export interface ImportApplied {
  created: number;
  updated: number;
  unchanged: number;
}

export type CsvErrorKind = "invalid-file" | "has-errors" | "forbidden" | "network" | "server";

export class CsvError extends Error {
  readonly kind: CsvErrorKind;
  /** The server's explanation of an unreadable file. */
  readonly detail: string | null;

  constructor(kind: CsvErrorKind, detail: string | null = null) {
    super(kind);
    this.kind = kind;
    this.detail = detail;
  }
}

const results: readonly string[] = ["NEW", "UPDATE", "UNCHANGED", "ERROR"];

/** The catalog as CSV text. */
export async function exportCatalog(): Promise<string> {
  const response = await request("/api/admin/catalog/export");

  return response.text();
}

export async function previewImport(csv: string): Promise<ImportPreview> {
  const payload = await post("/api/admin/catalog/import/preview", csv);

  if (!isPreview(payload)) {
    throw new CsvError("server");
  }

  return payload;
}

export async function applyImport(csv: string): Promise<ImportApplied> {
  const payload = await post("/api/admin/catalog/import", csv);

  if (!isApplied(payload)) {
    throw new CsvError("server");
  }

  return payload;
}

async function post(path: string, csv: string): Promise<unknown> {
  const response = await request(path, {
    method: "POST",
    headers: { "Content-Type": "text/csv" },
    body: csv,
  });

  return response.json().catch(() => null);
}

async function request(path: string, init?: RequestInit): Promise<Response> {
  let response: Response;

  try {
    response = await apiFetch(path, init);
  } catch {
    throw new CsvError("network");
  }

  if (response.ok) {
    return response;
  }

  const body: unknown = await response.json().catch(() => null);
  const record = typeof body === "object" && body !== null ? (body as Record<string, unknown>) : {};

  if (response.status === 403) {
    throw new CsvError("forbidden");
  }

  if (response.status === 400 && record.code === "invalid-file") {
    throw new CsvError("invalid-file", typeof record.message === "string" ? record.message : null);
  }

  if (response.status === 409 && record.code === "has-errors") {
    throw new CsvError("has-errors");
  }

  throw new CsvError("server");
}

function isPreview(value: unknown): value is ImportPreview {
  if (typeof value !== "object" || value === null) {
    return false;
  }

  const preview = value as Record<string, unknown>;

  return (
    Array.isArray(preview.rows) &&
    preview.rows.every(isRow) &&
    Number.isInteger(preview.created) &&
    Number.isInteger(preview.updated) &&
    Number.isInteger(preview.unchanged) &&
    Number.isInteger(preview.errors)
  );
}

function isApplied(value: unknown): value is ImportApplied {
  if (typeof value !== "object" || value === null) {
    return false;
  }

  const applied = value as Record<string, unknown>;

  return (
    Number.isInteger(applied.created) &&
    Number.isInteger(applied.updated) &&
    Number.isInteger(applied.unchanged)
  );
}

function isRow(value: unknown): value is PreviewRow {
  if (typeof value !== "object" || value === null) {
    return false;
  }

  const row = value as Record<string, unknown>;

  return (
    Number.isInteger(row.line) &&
    typeof row.number === "string" &&
    typeof row.name === "string" &&
    typeof row.category === "string" &&
    typeof row.price === "string" &&
    typeof row.stock === "string" &&
    typeof row.result === "string" &&
    results.includes(row.result) &&
    typeof row.message === "string"
  );
}
