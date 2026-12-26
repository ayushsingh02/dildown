import type { NextRequest } from "next/server";
import { clientGone, errorResponse, isTimeout } from "@/lib/api";
import { extensionForMime, mimeForExtension, normalizeMime } from "@/lib/media";
import { verifyMediaToken } from "@/lib/media-token";

export const maxDuration = 60;

// Ends a slow stream a little before maxDuration so it fails cleanly instead of being cut off.
const STREAM_DEADLINE_MS = 57_000;

// SVG and HTML are never passed through, since they could run script on this origin.
const ALLOWED_TYPES = new Set([
  "video/mp4",
  "video/quicktime",
  "video/webm",
  "image/jpeg",
  "image/png",
  "image/webp",
  "image/gif",
  "image/avif",
  "image/heic",
  "image/heif",
]);

// Some hosts send no type or a generic one; the file extension decides then.
const GENERIC_TYPES = new Set(["", "application/octet-stream", "binary/octet-stream"]);

export async function GET(request: NextRequest) {
  const verified = verifyMediaToken(request.nextUrl.searchParams.get("t") ?? "");
  if (!verified.ok) return errorResponse(verified.reason === "expired" ? "LINK_EXPIRED" : "INVALID_URL");
  const { url, name, inline } = verified.token;

  let upstream: Response;
  try {
    upstream = await fetch(url, {
      signal: AbortSignal.any([request.signal, AbortSignal.timeout(STREAM_DEADLINE_MS)]),
    });
  } catch (error) {
    if (isTimeout(error)) {
      console.error("[file] Media request timed out", { name });
      return errorResponse("TIMEOUT");
    }
    if (request.signal.aborted) return clientGone();
    console.error("[file] Media request failed", { name, error });
    return errorResponse("SERVER_ERROR");
  }

  if (!upstream.ok || !upstream.body) {
    await upstream.body?.cancel();
    // Media hosts answer expired links with 403, 404 or 410.
    if ([403, 404, 410].includes(upstream.status)) return errorResponse("LINK_EXPIRED");
    console.error("[file] Media host returned an error", { name, status: upstream.status });
    return errorResponse("SERVER_ERROR");
  }

  const upstreamType = normalizeMime(upstream.headers.get("content-type"));
  const contentType = ALLOWED_TYPES.has(upstreamType)
    ? upstreamType
    : GENERIC_TYPES.has(upstreamType)
      ? mimeForExtension(name.split(".").pop())
      : undefined;

  if (!contentType || (inline && !contentType.startsWith("image/"))) {
    await upstream.body.cancel();
    console.error("[file] Media host returned an unexpected type", { name, contentType: upstreamType });
    return errorResponse("SERVER_ERROR");
  }

  // The real type wins over the guessed extension, so a WebP photo isn't saved as .jpg.
  const ext = extensionForMime(contentType);
  const filename = ext ? name.replace(/\.[a-z0-9]+$/i, `.${ext}`) : name;

  const headers = new Headers({
    "Content-Type": contentType,
    "Content-Disposition": `${inline ? "inline" : "attachment"}; filename="${filename}"`,
    "Cache-Control": inline ? "private, max-age=3600" : "private, no-store",
    "Content-Security-Policy": "default-src 'none'; sandbox",
    "X-Content-Type-Options": "nosniff",
  });

  // fetch() decodes compressed bodies, so the upstream length is only accurate when nothing was decoded.
  const length = upstream.headers.get("content-length");
  const encoding = upstream.headers.get("content-encoding");
  if (length && /^\d+$/.test(length) && (!encoding || encoding === "identity")) {
    headers.set("Content-Length", length);
  }

  return new Response(upstream.body, { headers });
}
