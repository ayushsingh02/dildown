export const ERRORS = {
  INVALID_URL: {
    status: 400,
    message: "That doesn't look like an Instagram post, reel or story link.",
  },
  SHARE_LINK: {
    status: 400,
    message: "Share links can't be read here. Open the link in your browser, then copy the full address from the address bar.",
  },
  NOT_FOUND: {
    status: 404,
    message: "We couldn't get that. It might be private, deleted or an expired story.",
  },
  NO_MEDIA: {
    status: 422,
    message: "We couldn't find any photos or videos at that link.",
  },
  LINK_EXPIRED: {
    status: 410,
    message: "This download link has expired. Tap Download again to refresh it.",
  },
  RATE_LIMITED: {
    status: 429,
    message: "Too many downloads right now. Wait a minute and try again.",
  },
  TIMEOUT: {
    status: 504,
    message: "That took too long. Please try again.",
  },
  SERVER_ERROR: {
    status: 500,
    message: "Something went wrong on our end. Please try again in a moment.",
  },
} as const;

export type ErrorCode = keyof typeof ERRORS;

export type ErrorBody = {
  error: { code: ErrorCode; message: string };
};
