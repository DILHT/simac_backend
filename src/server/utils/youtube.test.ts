// src/server/utils/youtube.test.ts   (simac_backend)
//
// These are SECURITY tests — the stored value is rendered in an <iframe> by the
// frontend, so they assert that only real YouTube videos survive normalisation
// and that everything else becomes null.

import { normalizeYouTube } from "./youtube";
import { describe, it, expect } from "vitest";

const CANONICAL = "https://www.youtube.com/watch?v=dQw4w9WgXcQ";

describe("normalizeYouTube — accepted forms", () => {
  it("normalises a standard watch URL", () => {
    expect(normalizeYouTube("https://www.youtube.com/watch?v=dQw4w9WgXcQ")).toBe(
      CANONICAL,
    );
  });

  it("normalises a youtu.be short link", () => {
    expect(normalizeYouTube("https://youtu.be/dQw4w9WgXcQ")).toBe(CANONICAL);
  });

  it("normalises a /shorts/ link", () => {
    expect(normalizeYouTube("https://www.youtube.com/shorts/dQw4w9WgXcQ")).toBe(
      CANONICAL,
    );
  });

  it("normalises an /embed/ link", () => {
    expect(normalizeYouTube("https://www.youtube.com/embed/dQw4w9WgXcQ")).toBe(
      CANONICAL,
    );
  });

  it("accepts the m. and bare hosts", () => {
    expect(normalizeYouTube("https://m.youtube.com/watch?v=dQw4w9WgXcQ")).toBe(
      CANONICAL,
    );
    expect(normalizeYouTube("https://youtube.com/watch?v=dQw4w9WgXcQ")).toBe(
      CANONICAL,
    );
  });

  it("drops timestamps, playlists and tracking params", () => {
    expect(
      normalizeYouTube(
        "https://www.youtube.com/watch?v=dQw4w9WgXcQ&list=PL123&t=42s&si=abc",
      ),
    ).toBe(CANONICAL);
    expect(normalizeYouTube("https://youtu.be/dQw4w9WgXcQ?t=42")).toBe(CANONICAL);
  });

  it("tolerates surrounding whitespace", () => {
    expect(normalizeYouTube("  https://youtu.be/dQw4w9WgXcQ  ")).toBe(CANONICAL);
  });
});

describe("normalizeYouTube — empty input clears the field", () => {
  it("returns null for undefined, empty and whitespace", () => {
    expect(normalizeYouTube(undefined)).toBeNull();
    expect(normalizeYouTube("")).toBeNull();
    expect(normalizeYouTube("   ")).toBeNull();
    expect(normalizeYouTube(null)).toBeNull();
  });
});

describe("normalizeYouTube — rejects non-YouTube hosts", () => {
  it("rejects an arbitrary URL", () => {
    expect(normalizeYouTube("https://evil.com/x")).toBeNull();
  });

  it("rejects a lookalike host that merely contains 'youtube.com'", () => {
    expect(normalizeYouTube("https://youtube.com.evil.com/watch?v=dQw4w9WgXcQ"))
      .toBeNull();
    expect(normalizeYouTube("https://notyoutube.com/watch?v=dQw4w9WgXcQ"))
      .toBeNull();
    expect(normalizeYouTube("https://evil.com/watch?v=dQw4w9WgXcQ")).toBeNull();
  });

  it("rejects a host smuggled into userinfo, query or fragment", () => {
    expect(normalizeYouTube("https://www.youtube.com@evil.com/watch?v=dQw4w9WgXcQ"))
      .toBeNull();
    expect(normalizeYouTube("https://evil.com/?u=https://youtu.be/dQw4w9WgXcQ"))
      .toBeNull();
    expect(normalizeYouTube("https://evil.com/#https://youtu.be/dQw4w9WgXcQ"))
      .toBeNull();
  });

  it("rejects non-http(s) schemes that still parse as URLs", () => {
    expect(normalizeYouTube("javascript:alert(1)")).toBeNull();
    expect(normalizeYouTube("data:text/html,<script>alert(1)</script>")).toBeNull();
    expect(normalizeYouTube("file:///etc/passwd")).toBeNull();
  });

  it("rejects unparseable input", () => {
    expect(normalizeYouTube("not a url")).toBeNull();
    expect(normalizeYouTube("www.youtube.com/watch?v=dQw4w9WgXcQ")).toBeNull();
  });
});

describe("normalizeYouTube — rejects malformed video ids", () => {
  it("rejects a YouTube host with no extractable id", () => {
    expect(normalizeYouTube("https://www.youtube.com/")).toBeNull();
    expect(normalizeYouTube("https://www.youtube.com/watch")).toBeNull();
    expect(normalizeYouTube("https://www.youtube.com/results?search_query=x"))
      .toBeNull();
  });

  it("rejects ids that are not exactly 11 url-safe chars", () => {
    expect(normalizeYouTube("https://youtu.be/short")).toBeNull();
    expect(normalizeYouTube("https://youtu.be/waaaaaaaaaaaaytoolong")).toBeNull();
    expect(normalizeYouTube("https://www.youtube.com/watch?v=../../etc/pwd"))
      .toBeNull();
  });
});
