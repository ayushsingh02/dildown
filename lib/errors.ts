export const ERRORS = {
  INVALID_URL: {
    status: 400,
    message: "That doesn't look like a reel link. It should look like instagram.com/reel/…",
  },
  SHARE_LINK: {
    status: 400,
    message: "Share links can't be read here. Open the link in your browser, then copy the address with /reel/ in it.",
  },
  NOT_FOUND: {
    status: 404,
    message: "We couldn't find that reel. It might be private or deleted.",
  },
  NO_VIDEO: {
    status: 422,
    message: "That post doesn't have a video in it.",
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
