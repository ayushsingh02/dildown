export type MediaType = "video" | "image";

export type MediaItem = {
  type: MediaType;
  /** Same-origin URL that streams the file as an attachment. */
  file: string;
  /** Same-origin URL for a preview image, if one exists. */
  thumb: string | null;
  name: string;
};

export type MediaResponse = {
  items: MediaItem[];
};

const EXTENSIONS: Record<string, string> = {
  "video/mp4": "mp4",
  "video/quicktime": "mov",
  "video/webm": "webm",
  "image/jpeg": "jpg",
  "image/png": "png",
  "image/webp": "webp",
  "image/gif": "gif",
  "image/avif": "avif",
  "image/heic": "heic",
  "image/heif": "heif",
};

const MIME_TYPES: Record<string, string> = {
  ...Object.fromEntries(Object.entries(EXTENSIONS).map(([mime, ext]) => [ext, mime])),
  jpeg: "image/jpeg",
};

export function normalizeMime(value: string | null | undefined) {
  return (value ?? "").split(";")[0].trim().toLowerCase();
}

export function extensionForMime(mime: string | null | undefined): string | undefined {
  return EXTENSIONS[normalizeMime(mime)];
}

export function mimeForExtension(ext: string | undefined): string | undefined {
  return ext ? MIME_TYPES[ext.toLowerCase()] : undefined;
}
