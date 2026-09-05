/**
 * Hard ceiling on page size.
 *
 * The blog/news/gallery query schemas already cap limit at 100, but the store,
 * community, user and application list endpoints have no query validation at
 * all, so `?limit=100000000` reached the database and tried to serialise an
 * entire collection. This is the backstop for every caller regardless of route.
 */
export const MAX_PAGE_SIZE = 100;
export const DEFAULT_PAGE_SIZE = 10;

export function getPagination(query: {
  page?: string | number;
  limit?: string | number;
}) {
  const pageNumber = Number(query.page ?? 1);
  const limitNumber = Number(query.limit ?? DEFAULT_PAGE_SIZE);

  const page =
    Number.isFinite(pageNumber) && pageNumber > 0 ? Math.floor(pageNumber) : 1;
  const limit =
    Number.isFinite(limitNumber) && limitNumber > 0
      ? Math.min(Math.floor(limitNumber), MAX_PAGE_SIZE)
      : DEFAULT_PAGE_SIZE;
  const skip = (page - 1) * limit;

  return { page, limit, skip };
}

export function getPaginationMeta(total: number, page: number, limit: number) {
  return {
    page,
    limit,
    total,
    totalPages: Math.ceil(total / limit),
  };
}
