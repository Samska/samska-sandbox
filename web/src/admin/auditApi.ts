import { apiFetch } from "../http";
import { isPage, listQuery, type Page } from "../paging";

export const auditKinds = ["ORDER", "PRODUCT", "STOCK", "CODE", "CATALOG"] as const;
export type AuditKind = (typeof auditKinds)[number];

export const auditKindLabel: Record<AuditKind, string> = {
  ORDER: "Orders",
  PRODUCT: "Products",
  STOCK: "Stock",
  CODE: "Codes",
  CATALOG: "Catalog",
};

/** One record of the administrator audit log (SS-146). The log is read-only. */
export interface AuditEntry {
  id: number;
  occurredAt: string;
  kind: AuditKind;
  target: string;
  summary: string;
  actor: string;
}

export class AuditApiError extends Error {
  readonly kind: "forbidden" | "other";

  constructor(kind: "forbidden" | "other") {
    super(kind);
    this.kind = kind;
  }
}

export async function listAuditLog(params: {
  page: number;
  kind?: AuditKind;
}): Promise<Page<AuditEntry>> {
  let response: Response;

  try {
    response = await apiFetch(`/api/admin/audit-log${listQuery({ ...params })}`);
  } catch {
    throw new AuditApiError("other");
  }

  if (response.status === 403) {
    throw new AuditApiError("forbidden");
  }

  const payload: unknown = response.status === 200 ? await response.json().catch(() => null) : null;

  if (!isPage(payload, isEntry)) {
    throw new AuditApiError("other");
  }

  return payload;
}

function isEntry(value: unknown): value is AuditEntry {
  if (typeof value !== "object" || value === null) {
    return false;
  }

  const entry = value as Record<string, unknown>;

  return (
    Number.isInteger(entry.id) &&
    typeof entry.occurredAt === "string" &&
    auditKinds.includes(entry.kind as AuditKind) &&
    typeof entry.target === "string" &&
    typeof entry.summary === "string" &&
    typeof entry.actor === "string"
  );
}
