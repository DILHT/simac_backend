// src/utils/sanitizeHtml.ts   (simac_backend)
//
// Requires: npm i isomorphic-dompurify
//
// This is the AUTHORITATIVE XSS guard. Call it on blog/news `content` in the
// create and update controllers BEFORE persisting. Even if a client bypasses
// the frontend editor and posts raw HTML directly to the API, no <script>,
// event handler, or javascript: href ever reaches the database.
//
// Keep the allowlist identical to the frontend lib/sanitize.ts.

import DOMPurify from "isomorphic-dompurify";

const ALLOWED_TAGS = [
  "p",
  "br",
  "hr",
  "strong",
  "b",
  "em",
  "i",
  "u",
  "s",
  "code",
  "pre",
  "h2",
  "h3",
  "h4",
  "ul",
  "ol",
  "li",
  "blockquote",
  "a",
];

const ALLOWED_ATTR = ["href", "target", "rel"];

export function sanitizeHtml(dirty: string): string {
  if (!dirty) return "";
  return DOMPurify.sanitize(dirty, {
    ALLOWED_TAGS,
    ALLOWED_ATTR,
    ALLOWED_URI_REGEXP: /^(?:https?:|mailto:|tel:|#|\/)/i,
  });
}