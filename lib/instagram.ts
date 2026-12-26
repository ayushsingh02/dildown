export type LinkKind = "post" | "story" | "highlight";

export type InstagramLink = {
  kind: LinkKind;
  /** Used to name downloaded files, e.g. "C9xYz123AbC" or "story-3512345678901234567". */
  slug: string;
  url: string;
};

export type ParseResult =
  | { ok: true; link: InstagramLink }
  | { ok: false; reason: "invalid" | "share" };

const BASE = "https://www.instagram.com";
const HOSTS = new Set(["instagram.com", "www.instagram.com", "m.instagram.com"]);
const POST_PATHS = new Map([
  ["p", "p"],
  ["reel", "reel"],
  ["reels", "reel"],
  ["tv", "tv"],
]);
const SHORTCODE = /^[A-Za-z0-9_-]{5,64}$/;
const USERNAME = /^[A-Za-z0-9._]{1,30}$/;
const NUMERIC_ID = /^\d{5,30}$/;
const ENCODED_HIGHLIGHT = /^[A-Za-z0-9+_=-]{4,256}$/;
const STORY_MEDIA_ID = /^[\d_]{5,64}$/;
const HAS_SCHEME = /^[a-z][a-z\d+.-]*:\/\//i;

const INVALID: ParseResult = { ok: false, reason: "invalid" };

function ok(link: InstagramLink): ParseResult {
  return { ok: true, link };
}

// Shared highlight links (/s/...) are base64 of "highlight:{id}".
function highlightSlug(encoded: string) {
  try {
    const decoded = atob(encoded.replace(/-/g, "+").replace(/_/g, "/"));
    const id = /^highlight:(\d{5,30})$/.exec(decoded)?.[1];
    return `highlight-${id ?? encoded}`;
  } catch {
    return `highlight-${encoded}`;
  }
}

export function parseInstagramUrl(input: string): ParseResult {
  const value = input.trim();
  if (!value || value.length > 2048) return INVALID;

  let url: URL;
  try {
    url = new URL(HAS_SCHEME.test(value) ? value : `https://${value}`);
  } catch {
    return INVALID;
  }

  if (url.protocol !== "https:" && url.protocol !== "http:") return INVALID;
  if (url.username || url.password || url.port || !HOSTS.has(url.hostname)) return INVALID;

  const [a, b, c] = url.pathname.split("/").filter(Boolean);
  const first = a?.toLowerCase();
  const second = b?.toLowerCase();

  if (first === "share") return { ok: false, reason: "share" };

  if (first === "stories") {
    if (second === "highlights" && c && NUMERIC_ID.test(c)) {
      return ok({ kind: "highlight", slug: `highlight-${c}`, url: `${BASE}/stories/highlights/${c}/` });
    }
    if (b && USERNAME.test(b) && c && NUMERIC_ID.test(c)) {
      return ok({ kind: "story", slug: `story-${c}`, url: `${BASE}/stories/${b}/${c}/` });
    }
    return INVALID;
  }

  if (first === "s" && b && ENCODED_HIGHLIGHT.test(b)) {
    const storyMediaId = url.searchParams.get("story_media_id");
    const query = storyMediaId && STORY_MEDIA_ID.test(storyMediaId) ? `?story_media_id=${storyMediaId}` : "";
    return ok({ kind: "highlight", slug: highlightSlug(b), url: `${BASE}/s/${b}/${query}` });
  }

  let type = first;
  let shortcode = b;
  // instagram.com/{username}/reel/{shortcode}/ and the matching /p/ and /tv/ forms
  if (a && first && !POST_PATHS.has(first) && USERNAME.test(a) && second && POST_PATHS.has(second)) {
    type = second;
    shortcode = c;
  }

  const path = type ? POST_PATHS.get(type) : undefined;
  if (!path || !shortcode || !SHORTCODE.test(shortcode)) return INVALID;

  return ok({ kind: "post", slug: shortcode, url: `${BASE}/${path}/${shortcode}/` });
}
