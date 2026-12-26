export type ReelLink = {
  shortcode: string;
  url: string;
};

export type ParseResult =
  | { ok: true; link: ReelLink }
  | { ok: false; reason: "invalid" | "share" };

const HOSTS = new Set(["instagram.com", "www.instagram.com", "m.instagram.com"]);
const POST_TYPES = new Set(["reel", "reels", "p"]);
const SHORTCODE = /^[A-Za-z0-9_-]{5,64}$/;
const USERNAME = /^[A-Za-z0-9._]{1,30}$/;
const HAS_SCHEME = /^[a-z][a-z\d+.-]*:\/\//i;

const INVALID: ParseResult = { ok: false, reason: "invalid" };

export function parseReelUrl(input: string): ParseResult {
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

  const segments = url.pathname.split("/").filter(Boolean);
  const first = segments[0]?.toLowerCase();
  if (first === "share") return { ok: false, reason: "share" };

  let type = first;
  let shortcode = segments[1];

  // instagram.com/{username}/reel/{shortcode}/ and the matching /p/ form
  const second = segments[1]?.toLowerCase();
  if (first && !POST_TYPES.has(first) && USERNAME.test(segments[0]) && (second === "reel" || second === "p")) {
    type = second;
    shortcode = segments[2];
  }

  if (!type || !POST_TYPES.has(type) || !shortcode || !SHORTCODE.test(shortcode)) return INVALID;

  const path = type === "p" ? "p" : "reel";
  return { ok: true, link: { shortcode, url: `https://www.instagram.com/${path}/${shortcode}/` } };
}
