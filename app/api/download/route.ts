import { ERRORS, type ErrorBody, type ErrorCode } from "@/lib/errors";
import { parseReelUrl } from "@/lib/instagram";

export const maxDuration = 60;

const API_URL = "https://snapinsta--instagram-downloader-api.apify.actor/api/download";
const API_TIMEOUT_MS = 45_000;
// Ends a slow video stream a little before maxDuration so it fails cleanly instead of being cut off.
const STREAM_DEADLINE_MS = 57_000;
const MAX_BODY_LENGTH = 4096;

type ApiError = { code?: unknown; message?: unknown; requestId?: unknown };
type ApiResponse = { status?: unknown; media?: unknown; requestId?: unknown; error?: ApiError };

function errorResponse(code: ErrorCode) {
  const { status, message } = ERRORS[code];
  const body: ErrorBody = { error: { code, message } };
  return Response.json(body, { status, headers: { "Cache-Control": "no-store" } });
}

function clientGone() {
  return new Response(null, { status: 499 });
}

function isTimeout(error: unknown) {
  return error instanceof Error && error.name === "TimeoutError";
}

function parseJson(text: string): ApiResponse | null {
  try {
    const value: unknown = JSON.parse(text);
    return value && typeof value === "object" ? (value as ApiResponse) : null;
  } catch {
    return null;
  }
}

function readRequestUrl(text: string): unknown {
  try {
    const value: unknown = JSON.parse(text);
    return value && typeof value === "object" ? (value as { url?: unknown }).url : undefined;
  } catch {
    return undefined;
  }
}

function classifyApiError(httpStatus: number, error: ApiError | undefined): ErrorCode {
  // 401/402/403 mean our token or Apify account has a problem, not the user's link.
  if (httpStatus === 401 || httpStatus === 402 || httpStatus === 403) return "SERVER_ERROR";

  const text = `${String(error?.code ?? "")} ${String(error?.message ?? "")}`.toLowerCase();
  if (httpStatus === 429 || /rate.?limit|too.?many/.test(text)) return "RATE_LIMITED";
  if (httpStatus === 408 || httpStatus === 504 || /time.?out/.test(text)) return "TIMEOUT";
  if (/no.?video|no.?media/.test(text)) return "NO_VIDEO";
  if (httpStatus === 404 || /private|not.?found|unavailable|deleted|removed|login/.test(text)) return "NOT_FOUND";
  return "SERVER_ERROR";
}

function pickVideoUrl(media: unknown): string | null {
  if (!Array.isArray(media)) return null;
  for (const item of media) {
    if (!item || typeof item !== "object") continue;
    const { url, fileType } = item as { url?: unknown; fileType?: unknown };
    if (typeof fileType === "string" && fileType.toLowerCase().includes("video") && typeof url === "string") {
      return url;
    }
  }
  return null;
}

function toHttpsUrl(value: string): URL | null {
  try {
    const url = new URL(value);
    return url.protocol === "https:" ? url : null;
  } catch {
    return null;
  }
}

export async function POST(request: Request) {
  const startedAt = Date.now();

  const body = await request.text().catch(() => "");
  const input = body.length <= MAX_BODY_LENGTH ? readRequestUrl(body) : undefined;
  if (typeof input !== "string") return errorResponse("INVALID_URL");

  const parsed = parseReelUrl(input);
  if (!parsed.ok) return errorResponse(parsed.reason === "share" ? "SHARE_LINK" : "INVALID_URL");
  const { shortcode, url } = parsed.link;

  const token = process.env.APIFY_TOKEN;
  if (!token) {
    console.error("[download] APIFY_TOKEN is not set");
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
    data = parseJson(await res.text());
  } catch (error) {
    if (isTimeout(error)) {
      console.error(`[download] API timed out after ${API_TIMEOUT_MS}ms`, { shortcode });
      return errorResponse("TIMEOUT");
    }
    if (request.signal.aborted) return clientGone();
    console.error("[download] API request failed", { shortcode, error });
    return errorResponse("SERVER_ERROR");
  }

  if (apiStatus < 200 || apiStatus >= 300 || data?.status !== true) {
    console.error("[download] API returned an error", { shortcode, status: apiStatus, error: data?.error ?? null });
    return errorResponse(classifyApiError(apiStatus, data?.error));
  }

  const mediaUrl = pickVideoUrl(data.media);
  if (!mediaUrl) return errorResponse("NO_VIDEO");
  const videoUrl = toHttpsUrl(mediaUrl);
  if (!videoUrl) {
    console.error("[download] API returned an unusable video URL", { shortcode, requestId: data.requestId });
    return errorResponse("SERVER_ERROR");
  }

  let video: Response;
  try {
    const remaining = Math.max(STREAM_DEADLINE_MS - (Date.now() - startedAt), 1_000);
    video = await fetch(videoUrl, {
      signal: AbortSignal.any([request.signal, AbortSignal.timeout(remaining)]),
    });
  } catch (error) {
    if (isTimeout(error)) {
      console.error("[download] Video request timed out", { shortcode });
      return errorResponse("TIMEOUT");
    }
    if (request.signal.aborted) return clientGone();
    console.error("[download] Video request failed", { shortcode, error });
    return errorResponse("SERVER_ERROR");
  }

  const upstreamType = video.headers.get("content-type") ?? "";
  if (!video.ok || !video.body || /text\/html|application\/json/i.test(upstreamType)) {
    console.error("[download] Video host returned an unusable response", {
      shortcode,
      status: video.status,
      contentType: upstreamType,
    });
    await video.body?.cancel();
    return errorResponse("SERVER_ERROR");
  }

  const headers = new Headers({
    "Content-Type": "video/mp4",
    "Content-Disposition": `attachment; filename="dildown-${shortcode}.mp4"`,
    "Cache-Control": "no-store",
    "X-Content-Type-Options": "nosniff",
  });

  // fetch() decodes compressed bodies, so the upstream length is only accurate when nothing was decoded.
  const length = video.headers.get("content-length");
  const encoding = video.headers.get("content-encoding");
  if (length && /^\d+$/.test(length) && (!encoding || encoding === "identity")) {
    headers.set("Content-Length", length);
  }

  return new Response(video.body, { headers });
}
