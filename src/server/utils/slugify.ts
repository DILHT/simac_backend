import slugify from "slugify";

/**
 * Slug utility — wraps the npm `slugify` package so the whole project
 * uses ONE slug library (store controllers already use npm slugify directly).
 *
 * We add `generateUniqueSlug` on top — the npm package only transforms a
 * string; it doesn't guarantee uniqueness within a collection.
 */

/**
 * Transform a title into a URL-safe slug using the shared npm library.
 *   "My First Post!" → "my-first-post"
 */
export const toSlug = (input: string): string => {
  return slugify(input, {
    lower: true, // lowercase
    strict: true, // strip chars that aren't alphanumeric/hyphen
    trim: true, // trim leading/trailing replacement chars
  });
};

/**
 * Generate a slug guaranteed unique within a collection.
 *
 * Takes an `existsCheck` function (not a Mongoose query) so this util
 * stays decoupled from any specific model — reusable for News later.
 *
 * Strategy: try base slug; if taken, append -2, -3, … until free.
 */
export const generateUniqueSlug = async (
  base: string,
  existsCheck: (candidate: string) => Promise<boolean>,
): Promise<string> => {
  const baseSlug = toSlug(base);
  if (!baseSlug) {
    throw new Error("Cannot generate slug from empty input");
  }

  let candidate = baseSlug;
  let counter = 2;

  while (counter < 1000) {
    const taken = await existsCheck(candidate);
    if (!taken) return candidate;
    candidate = `${baseSlug}-${counter}`;
    counter++;
  }

  throw new Error("Could not generate unique slug after 1000 attempts");
};