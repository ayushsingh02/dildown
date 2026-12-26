import { ERRORS, type ErrorBody } from "@/lib/errors";
import type { MediaItem } from "@/lib/media";

/** An error whose message is safe to show as is. */
export class SaveError extends Error {}

export async function readErrorMessage(res: Response) {
  const data = (await res.json().catch(() => null)) as Partial<ErrorBody> | null;
  if (data?.error?.message) return data.error.message;
  // Responses that never reached a route, such as a Vercel WAF block or a platform timeout, carry no JSON.
  if (res.status === 429) return ERRORS.RATE_LIMITED.message;
  if (res.status === 504) return ERRORS.TIMEOUT.message;
  return ERRORS.SERVER_ERROR.message;
}

// The file route sends the file as an attachment, so the browser's own download manager streams it to disk.
export function startDownload(href: string) {
  const link = document.createElement("a");
  link.href = href;
  link.download = "";
  document.body.append(link);
  link.click();
  link.remove();
}

let shareSheet: boolean | undefined;

// iOS can't put downloads in Photos, and a home-screen app gets stuck on its file viewer,
// so iPhone and iPad save through the share sheet instead.
export function prefersShareSheet() {
  if (shareSheet === undefined) {
    const ua = navigator.userAgent;
    const ios = /iPad|iPhone|iPod/.test(ua) || (ua.includes("Macintosh") && navigator.maxTouchPoints > 1);
    shareSheet =
      ios &&
      typeof navigator.canShare === "function" &&
      navigator.canShare({ files: [new File([], "probe.mp4", { type: "video/mp4" })] });
  }
  return shareSheet;
}

/** Reads one file into memory, reporting progress as it arrives. */
export async function fetchFile(
  item: MediaItem,
  signal: AbortSignal,
  onProgress: (loaded: number, total: number) => void,
): Promise<File> {
  const res = await fetch(item.file, { signal });
  if (!res.ok || !res.body) throw new SaveError(await readErrorMessage(res));

  const total = Number(res.headers.get("content-length")) || 0;
  const reader = res.body.getReader();
  const chunks: Uint8Array<ArrayBuffer>[] = [];
  let loaded = 0;
  for (;;) {
    const { done, value } = await reader.read();
    if (done) break;
    chunks.push(value);
    loaded += value.length;
    onProgress(loaded, total);
  }

  // The file route corrects the extension, so its filename beats the one guessed at lookup.
  const name = /filename="([^"]+)"/.exec(res.headers.get("content-disposition") ?? "")?.[1] ?? item.name;
  return new File(chunks, name, { type: res.headers.get("content-type") ?? "" });
}
