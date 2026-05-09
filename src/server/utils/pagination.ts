export function getPagination(query: {
  page?: string | number;
  limit?: string | number;
}) {
  const pageNumber = Number(query.page ?? 1);
  const limitNumber = Number(query.limit ?? 10);

  const page = Number.isFinite(pageNumber) && pageNumber > 0 ? pageNumber : 1;
  const limit =
    Number.isFinite(limitNumber) && limitNumber > 0 ? limitNumber : 10;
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
