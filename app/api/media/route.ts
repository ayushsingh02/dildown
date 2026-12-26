import { clientGone, errorResponse, isTimeout, toHttpsUrl } from "@/lib/api";
import type { ErrorCode } from "@/lib/errors";
import { parseInstagramUrl, type InstagramLink } from "@/lib/instagram";
import { extensionForMime, type MediaItem, type MediaResponse, type MediaType } from "@/lib/media";
import { signMediaToken } from "@/lib/media-token";

export const maxDuration = 60;

const API_URL = "https://snapinsta--instagram-downloader-api.apify.actor/api/download";
const API_TIMEOUT_MS = 45_000;
const MAX_BODY_LENGTH = 4096;
const MAX_ITEMS = 100;

// Instances are reused between requests, so a repeat lookup of the same link skips the API.
// Signed links last an hour, so cached ones still have at least 50 minutes left.
const CACHE_TTL_MS = 10 * 60_000;
const CACHE_MAX_ENTRIES = 500;
const cache = new Map<string, { items: MediaItem[]; expires: number }>();

function fromCache(url: string) {
  const hit = cache.get(url);
  if (!hit) return null;
  if (hit.expires > Date.now()) return hit.items;
  cache.delete(url);
  return null;
}

function remember(url: string, items: MediaItem[]) {
  cache.delete(url);
  cache.set(url, { items, expires: Date.now() + CACHE_TTL_MS });
  if (cache.size > CACHE_MAX_ENTRIES) cache.delete(cache.keys().next().value!);
}

type ApiError = { code?: unknown; message?: unknown; requestId?: unknown };
type ApiMedia = { url?: unknown; thumbnail?: unknown; fileType?: unknown };
type ApiResponse = { status?: unknown; media?: unknown; requestId?: unknown; error?: ApiError };

function parseObject<T>(text: string): T | null {
  try {
    const value: unknown = JSON.parse(text);
    return value && typeof value === "object" ? (value as T) : null;
  } catch {
    return null;
  }
}

// Codes are documented in the actor's README (Tips and error handling).
function classifyApiError(code: string): ErrorCode {
  if (code === "MEDIA_NOT_AVAILABLE") return "NOT_FOUND";
  if (code.startsWith("INVALID_")) return "INVALID_URL";
  if (code === "UPSTREAM_RATE_LIMITED") return "RATE_LIMITED";
  if (code === "UPSTREAM_TIMEOUT") return "TIMEOUT";
  return "SERVER_ERROR";
}

function mediaType(fileType: string, url: URL, thumbnail: URL | null): MediaType {
  if (fileType.startsWith("video/")) return "video";
  if (fileType.startsWith("image/")) return "image";
  if (/\.(mp4|mov|webm)$/i.test(url.pathname)) return "video";
  if (/\.(jpe?g|png|webp|gif|avif|heic|heif)$/i.test(url.pathname)) return "image";
  return thumbnail && thumbnail.href !== url.href ? "video" : "image";
}

const NAME_PREFIX = { story: "insta_story", image: "insta_img", video: "insta_reel" } as const;

// The last four letters or digits of the link's ID tell files apart while keeping names short.
function shortId(slug: string) {
  return slug.replace(/[^A-Za-z0-9]/g, "").slice(-4);
}

function buildItems(media: unknown, { kind, slug }: InstagramLink): MediaItem[] {
  if (!Array.isArray(media)) return [];

  const usable = media
    .filter((item): item is ApiMedia => Boolean(item) && typeof item === "object")
    .map((item) => {
      const url = toHttpsUrl(item.url);
      if (!url) return null;
      const fileType = typeof item.fileType === "string" ? item.fileType.toLowerCase() : "";
      const thumbnail = toHttpsUrl(item.thumbnail);
      const type = mediaType(fileType, url, thumbnail);
      const ext = extensionForMime(fileType) ?? (type === "video" ? "mp4" : "jpg");
      return { url, thumbnail: thumbnail ?? (type === "image" ? url : null), type, ext };
    })
    .filter((item) => item !== null)
    .slice(0, MAX_ITEMS);

  return usable.map(({ url, thumbnail, type, ext }, index) => {
    const prefix = NAME_PREFIX[kind === "post" ? type : "story"];
    const base = [prefix, shortId(slug), usable.length > 1 && index + 1].filter(Boolean).join("_");
    const name = `${base}.${ext}`;
    const file = signMediaToken({ url: url.href, name, inline: false });
    const thumb = thumbnail ? signMediaToken({ url: thumbnail.href, name: `${base}_preview.jpg`, inline: true }) : null;
    return {
      type,
      name,
      file: `/api/file?t=${file}`,
      thumb: thumb ? `/api/file?t=${thumb}` : null,
    };
  });
}

export async function POST(request: Request) {
  const body = await request.text().catch(() => "");
  const input = body.length <= MAX_BODY_LENGTH ? parseObject<{ url?: unknown }>(body)?.url : undefined;
  if (typeof input !== "string") return errorResponse("INVALID_URL");

  const parsed = parseInstagramUrl(input);
  if (!parsed.ok) return errorResponse(parsed.reason === "share" ? "SHARE_LINK" : "INVALID_URL");
  const { slug, url } = parsed.link;

  const hit = fromCache(url);
  if (hit) return Response.json({ items: hit } satisfies MediaResponse, { headers: { "Cache-Control": "no-store" } });

  const token = process.env.APIFY_TOKEN;
  if (!token) {
    console.error("[media] APIFY_TOKEN is not set");
    return errorResponse("SERVER_ERROR");
  }

  let apiStatus: number;
  let data: ApiResponse | null;
  try {
    const res = await fetch(API_URL, {
      method: "POST",
      headers: { Authorization: `Bearer ${token}`, "Content-Type": "application/json" },
      body: JSON.stringify({ url }),
      signal: AbortSignal.any([request.signal, AbortSignal.timeout(API_TIMEOUT_MS)]),
    });
    apiStatus = res.status;
    data = parseObject<ApiResponse>(await res.text());
  } catch (error) {
    if (isTimeout(error)) {
      console.error(`[media] API timed out after ${API_TIMEOUT_MS}ms`, { slug });
      return errorResponse("TIMEOUT");
    }
    if (request.signal.aborted) return clientGone();
    console.error("[media] API request failed", { slug, error });
    return errorResponse("SERVER_ERROR");
  }

  if (apiStatus < 200 || apiStatus >= 300 || data?.status !== true) {
    const code = typeof data?.error?.code === "string" ? data.error.code : "";
    console.error("[media] API returned an error", { slug, status: apiStatus, error: data?.error ?? null });
    return errorResponse(classifyApiError(code));
  }

  const items = buildItems(data.media, parsed.link);
  if (items.length === 0) {
    console.error("[media] API returned no usable media", { slug, requestId: data.requestId });
    return errorResponse("NO_MEDIA");
  }

  remember(url, items);
  return Response.json({ items } satisfies MediaResponse, { headers: { "Cache-Control": "no-store" } });
}
