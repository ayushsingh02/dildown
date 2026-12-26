import { ERRORS, type ErrorBody, type ErrorCode } from "@/lib/errors";

export function errorResponse(code: ErrorCode) {
  const { status, message } = ERRORS[code];
  const body: ErrorBody = { error: { code, message } };
  return Response.json(body, { status, headers: { "Cache-Control": "no-store" } });
}

/** The browser already disconnected, so nobody reads this. */
export function clientGone() {
  return new Response(null, { status: 499 });
}

export function isTimeout(error: unknown) {
  return error instanceof Error && error.name === "TimeoutError";
}

export function toHttpsUrl(value: unknown): URL | null {
  if (typeof value !== "string") return null;
  try {
    const url = new URL(value);
    return url.protocol === "https:" ? url : null;
  } catch {
    return null;
  }
}
