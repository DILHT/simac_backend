/**
 * Escape a user-supplied string for safe use inside `new RegExp(...)`.
 *
 * Unescaped user input in a regex is a denial-of-service vector, not just a
 * correctness bug: Node is single-threaded, so a catastrophic-backtracking
 * pattern such as `(a+)+$` blocks EVERY request on the instance while it runs.
 * A 32-character subject is enough to hang it for over a minute.
 *
 * It is also a correctness fix — searching for the literal "a.c" should not
 * match "abc".
 *
 * Use this for every `$regex` / `new RegExp` built from request data.
 * For large free-text corpora prefer a `$text` index instead; this is for
 * substring matching on short fields like name, email and reference.
 */
const REGEX_SPECIALS = /[.*+?^${}()|[\]\\]/g;

export const escapeRegex = (input: string): string =>
  input.replace(REGEX_SPECIALS, "\\$&");

/**
 * Build a case-insensitive "contains" matcher from user input.
 * Length-capped: a pathological input is cheap to reject and expensive to run.
 */
export const containsMatcher = (input: string, maxLength = 128): RegExp =>
  new RegExp(escapeRegex(input.slice(0, maxLength)), "i");
