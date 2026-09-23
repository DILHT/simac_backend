/**
 * Escape a value for safe interpolation into an HTML email body.
 *
 * Transactional emails are assembled by string concatenation, so ANY
 * user-supplied value dropped into that string is an injection point: a
 * registrant named `<img src=x onerror=...>` otherwise renders as markup in
 * the admin's mail client. sanitizeHtml() is the wrong tool here — that one
 * allows a formatting subset for article bodies. For an email field there is
 * no legitimate markup at all, so escape everything.
 *
 * Escapes & < > " ' — & must be replaced first or the other entities get
 * double-escaped.
 */
const HTML_ESCAPES: Record<string, string> = {
  "&": "&amp;",
  "<": "&lt;",
  ">": "&gt;",
  '"': "&quot;",
  "'": "&#39;",
};

export const escapeHtml = (input: unknown): string => {
  if (input === null || input === undefined) return "";
  return String(input).replace(
    /[&<>"']/g,
    (char) => HTML_ESCAPES[char] ?? char,
  );
};
