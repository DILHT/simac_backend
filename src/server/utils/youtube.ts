/**
 * Server-side YouTube URL allowlist.
 *
 * The frontend renders this value inside an <iframe>, so an unchecked URL is an
 * embed attack surface (phishing / malware page framed inside our own site).
 * The client parses too, but THIS is the real guard: nothing reaches the
 * database unless it is a recognisable YouTube video, and what we store is a
 * canonical watch URL we built ourselves — never the admin's raw input.
 */

// Only these hosts may be stored. Anything else → null.
const ALLOWED_HOSTS = new Set([
  "youtube.com",
  "www.youtube.com",
  "m.youtube.com",
  "youtu.be",
]);

// YouTube video ids are exactly 11 url-safe chars. Enforcing this is what makes
// the id safe to interpolate into the canonical URL below.
const VIDEO_ID = /^[A-Za-z0-9_-]{11}$/;

/** Pull the video id out of an already host-checked YouTube URL. */
const extractVideoId = (url: URL): string | null => {
  const segments = url.pathname.split("/").filter(Boolean);

  // youtu.be/<id>
  if (url.hostname.toLowerCase() === "youtu.be") {
    return segments[0] ?? null;
  }

  // youtube.com/watch?v=<id>
  if (segments[0] === "watch") {
    return url.searchParams.get("v");
  }

  // youtube.com/embed/<id> and youtube.com/shorts/<id>
  if (segments[0] === "embed" || segments[0] === "shorts") {
    return segments[1] ?? null;
  }

  return null;
};

/**
 * Normalise any accepted YouTube link form to "https://www.youtube.com/watch?v=<id>".
 *
 * Returns null for empty input and for anything that is not a YouTube video URL,
 * so callers can store the result directly — there is no "reject" branch to
 * forget. Extras such as ?t= timestamps and playlist ids are intentionally
 * dropped; we store the canonical video URL only.
 */
export const normalizeYouTube = (input?: string | null): string | null => {
  if (!input) return null;
  const raw = input.trim();
  if (!raw) return null;

  let url: URL;
  try {
    url = new URL(raw);
  } catch {
    return null; // not a parseable absolute URL
  }

  // javascript: and data: parse as valid URLs — only http(s) may ever be framed.
  if (url.protocol !== "https:" && url.protocol !== "http:") return null;
  if (!ALLOWED_HOSTS.has(url.hostname.toLowerCase())) return null;

  const id = extractVideoId(url);
  if (!id || !VIDEO_ID.test(id)) return null;

  return `https://www.youtube.com/watch?v=${id}`;
};
