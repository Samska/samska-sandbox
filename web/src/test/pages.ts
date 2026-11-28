/** The paged JSON the server returns for a list, for tests that stub a list endpoint. */
export function pageOf<T>(
  items: T[],
  overrides: { page?: number; size?: number; total?: number } = {},
) {
  return {
    items,
    page: overrides.page ?? 1,
    size: overrides.size ?? 8,
    total: overrides.total ?? items.length,
  };
}
