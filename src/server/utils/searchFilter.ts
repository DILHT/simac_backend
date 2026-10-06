import { escapeRegex } from "./escapeRegex";

/** Guards against a pathological pattern and a pointless 400-term query. */
const MAX_TERM_LENGTH = 64;
const MAX_TERMS = 6;

/**
 * A Mongo filter for an admin "search as you type" box.
 *
 * Deliberately NOT `$text`. A text index matches whole stemmed words, so
 * "Conc" finds nothing until the operator finishes typing "Concert", and the
 * terms are OR-ed — "whirlwind Concert" returned every concert rather than the
 * one. Admin search is lookup, not relevance ranking: it has to narrow as the
 * operator types.
 *
 * Terms are AND-ed and each term may match any of `fields`, so word order does
 * not matter and every extra word narrows the result.
 *
 * Every term is escaped: unescaped input in a `$regex` is a backtracking
 * denial-of-service against mongod, not merely a correctness bug.
 *
 * @returns the filter fragment, or null when there is nothing to search for —
 *   callers must skip the clause entirely rather than matching on "".
 */
export function buildSearchFilter(
  search: string | undefined | null,
  fields: readonly string[],
): Record<string, unknown> | null {
  const terms = (search ?? "")
    .trim()
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, MAX_TERMS)
    .map((term) => escapeRegex(term.slice(0, MAX_TERM_LENGTH)));

  if (terms.length === 0 || fields.length === 0) return null;

  return {
    $and: terms.map((term) => ({
      $or: fields.map((field) => ({
        [field]: { $regex: term, $options: "i" },
      })),
    })),
  };
}

/**
 * Merge a search fragment into a filter that may already carry its own `$and`
 * (a status filter, a date range). Assigning `$and` blindly would drop those.
 */
export function applySearch(
  filter: Record<string, unknown>,
  search: string | undefined | null,
  fields: readonly string[],
): void {
  const fragment = buildSearchFilter(search, fields);
  if (!fragment) return;

  // Spread the term clauses rather than nesting the whole fragment, so the
  // filter stays one flat $and.
  const clauses = fragment.$and as Record<string, unknown>[];
  const existing = Array.isArray(filter.$and)
    ? (filter.$and as Record<string, unknown>[])
    : [];
  filter.$and = [...existing, ...clauses];
}
