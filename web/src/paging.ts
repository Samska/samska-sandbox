/** One page of a server list: the 1-based page, its size and the total over all pages. */
export interface Page<T> {
  items: T[];
  page: number;
  size: number;
  total: number;
}

export function isPage<T>(value: unknown, isItem: (item: unknown) => item is T): value is Page<T> {
  if (typeof value !== "object" || value === null) {
    return false;
  }
  const page = value as Record<string, unknown>;

  return (
    Array.isArray(page.items) &&
    page.items.every(isItem) &&
    Number.isInteger(page.page) &&
    Number.isInteger(page.size) &&
    Number.isInteger(page.total)
  );
}

export function pageCount(total: number, size: number): number {
  return Math.max(1, Math.ceil(total / size));
}

/**
 * Builds the query string of a list request. Absent values and the defaults (page 1, no search) are left
 * out, so the first page with no filters keeps the plain collection URL.
 */
export function listQuery(params: Record<string, string | number | undefined>): string {
  const search = new URLSearchParams();

  for (const [key, value] of Object.entries(params)) {
    if (value === undefined || value === "" || (key === "page" && value === 1)) {
      continue;
    }
    search.set(key, String(value));
  }
  const query = search.toString();

  return query === "" ? "" : `?${query}`;
}
