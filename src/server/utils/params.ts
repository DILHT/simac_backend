/**
 * Express 5 types route params as `string | string[]`. For single-value
 * params (the normal case for /:id, /:slug), this normalizes to a plain string.
 *
 * Use in every controller: param(req.params.id) instead of req.params.id.
 */
export const param = (value: string | string[] | undefined): string => {
  if (Array.isArray(value)) return value[0] ?? "";
  return value ?? "";
};