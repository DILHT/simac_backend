// src/utils/sanitizeHtml.test.ts   (simac_backend)
//
// Runner-agnostic: works under Jest or Vitest. If you use Vitest, you can add
//   import { describe, it, expect } from "vitest";
// at the top; with Jest these globals are already present.
//
// These are SECURITY tests — they assert that hostile HTML is neutralised.

import { sanitizeHtml } from "./sanitizeHtml";
import { describe, it, expect } from "vitest";

describe("sanitizeHtml", () => {
  it("keeps allowed formatting", () => {
    const ok = "<p>Hello <strong>world</strong></p><ul><li>a</li></ul>";
    const out = sanitizeHtml(ok);
    expect(out).toContain("<strong>world</strong>");
    expect(out).toContain("<li>a</li>");
  });

  it("strips <script> tags", () => {
    const out = sanitizeHtml("<p>hi</p><script>alert(1)</script>");
    expect(out).toContain("<p>hi</p>");
    expect(out).not.toMatch(/<script/i);
  });

  it("strips inline event handlers", () => {
    const out = sanitizeHtml('<p onmouseover="steal()">x</p>');
    expect(out).not.toMatch(/onmouseover/i);
  });

  it("removes javascript: hrefs but keeps https links", () => {
    const bad = sanitizeHtml('<a href="javascript:alert(1)">x</a>');
    expect(bad).not.toMatch(/javascript:/i);

    const good = sanitizeHtml('<a href="https://simac.org">x</a>');
    expect(good).toContain('href="https://simac.org"');
  });

  it("drops disallowed tags but keeps their text", () => {
    const out = sanitizeHtml("<iframe src='https://evil'></iframe><p>kept</p>");
    expect(out).not.toMatch(/<iframe/i);
    expect(out).toContain("<p>kept</p>");
  });

  it("returns empty string for falsy input", () => {
    expect(sanitizeHtml("")).toBe("");
    // @ts-expect-error testing runtime guard against undefined
    expect(sanitizeHtml(undefined)).toBe("");
  });
});