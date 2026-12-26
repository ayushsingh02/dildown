import { createHash, createHmac, timingSafeEqual } from "node:crypto";

// Download links carry the media URL Apify returned, signed so /api/file only ever fetches URLs we issued.

export type MediaToken = {
  url: string;
  name: string;
  inline: boolean;
};

type Payload = MediaToken & { exp: number };

export type VerifyResult = { ok: true; token: MediaToken } | { ok: false; reason: "invalid" | "expired" };

const LIFETIME_SECONDS = 60 * 60;
const MAX_TOKEN_LENGTH = 8192;
const FILE_NAME = /^[A-Za-z0-9._-]{1,120}$/;

// Derived from APIFY_TOKEN so no extra secret is needed; the token itself never leaves the server.
function signingKey() {
  const secret = process.env.APIFY_TOKEN;
  return secret ? createHash("sha256").update(`dildown-media-link:${secret}`).digest() : null;
}

function sign(key: Buffer, body: string) {
  return createHmac("sha256", key).update(body).digest();
}

export function signMediaToken(token: MediaToken): string {
  const key = signingKey();
  if (!key) throw new Error("APIFY_TOKEN is not set");
  const payload: Payload = { ...token, exp: Math.floor(Date.now() / 1000) + LIFETIME_SECONDS };
  const body = Buffer.from(JSON.stringify(payload)).toString("base64url");
  return `${body}.${sign(key, body).toString("base64url")}`;
}

export function verifyMediaToken(value: string): VerifyResult {
  const invalid: VerifyResult = { ok: false, reason: "invalid" };
  const key = signingKey();
  if (!key || value.length > MAX_TOKEN_LENGTH) return invalid;

  const [body, signature, extra] = value.split(".");
  if (!body || !signature || extra !== undefined) return invalid;

  const expected = sign(key, body);
  const given = Buffer.from(signature, "base64url");
  if (given.length !== expected.length || !timingSafeEqual(given, expected)) return invalid;

  let payload: Partial<Payload>;
  try {
    payload = JSON.parse(Buffer.from(body, "base64url").toString("utf8"));
  } catch {
    return invalid;
  }

  const { url, name, inline, exp } = payload;
  if (typeof url !== "string" || !url.startsWith("https://")) return invalid;
  if (typeof name !== "string" || !FILE_NAME.test(name)) return invalid;
  if (typeof inline !== "boolean" || typeof exp !== "number") return invalid;
  if (exp < Date.now() / 1000) return { ok: false, reason: "expired" };

  return { ok: true, token: { url, name, inline } };
}
