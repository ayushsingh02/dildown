"use client";

import { useId, useRef, useState, type FormEvent } from "react";
import { Mascot, type MascotMood } from "@/components/mascot";
import { ERRORS, type ErrorBody } from "@/lib/errors";
import { parseReelUrl } from "@/lib/instagram";

const COPY = {
  empty: "Paste a reel link first.",
  finding: "Finding your reel…",
  saving: "Saving the video…",
  done: "Done. The video is in your downloads.",
  offline: "Couldn't connect. Check your internet and try again.",
  interrupted: "The download stopped partway. Please try again.",
  clipboardBlocked: "Couldn't read your clipboard. Paste the link into the box instead.",
  clipboardEmpty: "Your clipboard is empty. Copy a reel link first.",
};

async function readErrorMessage(res: Response) {
  const data = (await res.json().catch(() => null)) as Partial<ErrorBody> | null;
  if (data?.error?.message) return data.error.message;
  // Responses that never reached the route, such as a Vercel WAF block or a platform timeout, carry no JSON.
  if (res.status === 429) return ERRORS.RATE_LIMITED.message;
  if (res.status === 504) return ERRORS.TIMEOUT.message;
  return ERRORS.SERVER_ERROR.message;
}

function saveFile(blob: Blob, filename: string) {
  const href = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = href;
  link.download = filename;
  document.body.append(link);
  link.click();
  link.remove();
  // Revoking straight away can cancel the save in Safari.
  setTimeout(() => URL.revokeObjectURL(href), 30_000);
}

export function Downloader() {
  const [url, setUrl] = useState("");
  const [status, setStatus] = useState<MascotMood>("idle");
  const [message, setMessage] = useState("");
  const [invalid, setInvalid] = useState(false);
  const inputRef = useRef<HTMLInputElement>(null);
  const inputId = useId();
  const messageId = useId();
  const loading = status === "loading";

  function show(next: MascotMood, text: string) {
    setStatus(next);
    setMessage(text);
  }

  function updateUrl(value: string) {
    setUrl(value);
    setInvalid(false);
    show("idle", "");
  }

  async function handlePaste() {
    try {
      const text = (await navigator.clipboard.readText()).trim();
      if (text) {
        updateUrl(text);
      } else {
        show("idle", COPY.clipboardEmpty);
      }
    } catch {
      show("idle", COPY.clipboardBlocked);
      inputRef.current?.focus();
    }
  }

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (loading) return;

    const parsed = parseReelUrl(url);
    if (!parsed.ok) {
      setInvalid(true);
      const code = parsed.reason === "share" ? "SHARE_LINK" : "INVALID_URL";
      show("error", url.trim() ? ERRORS[code].message : COPY.empty);
      inputRef.current?.focus();
      return;
    }

    setInvalid(false);
    show("loading", COPY.finding);

    let res: Response;
    try {
      res = await fetch("/api/download", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ url: parsed.link.url }),
      });
    } catch {
      show("error", COPY.offline);
      return;
    }

    if (!res.ok) {
      show("error", await readErrorMessage(res));
      return;
    }

    setMessage(COPY.saving);
    try {
      const blob = await res.blob();
      if (blob.size === 0) throw new Error("Empty response");
      saveFile(blob, `dildown-${parsed.link.shortcode}.mp4`);
      show("success", COPY.done);
    } catch {
      show("error", COPY.interrupted);
    }
  }

  return (
    <div className="flex flex-col items-center text-center">
      <Mascot mood={status} size={136} />
      <h1 className="mt-4 text-4xl font-extrabold tracking-tight">DilDown</h1>
      <p className="mt-1 text-xs font-semibold text-muted">By Ayuma Studio</p>
      <p className="mt-5 text-lg text-muted">Paste a reel link, get the MP4.</p>

      <form onSubmit={handleSubmit} noValidate className="mt-10 w-full">
        <label htmlFor={inputId} className="sr-only">
          Reel link
        </label>
        <div className="relative">
          <input
            ref={inputRef}
            id={inputId}
            name="url"
            type="url"
            inputMode="url"
            autoComplete="off"
            autoCapitalize="none"
            autoCorrect="off"
            spellCheck={false}
            enterKeyHint="go"
            placeholder="instagram.com/reel/…"
            value={url}
            onChange={(event) => updateUrl(event.target.value)}
            readOnly={loading}
            aria-invalid={invalid}
            aria-describedby={messageId}
            className="h-14 w-full rounded-2xl border border-ink/15 bg-white pr-24 pl-4 text-base text-ink transition-colors placeholder:text-muted focus:border-ink aria-invalid:border-ink"
          />
          <button
            type="button"
            onClick={handlePaste}
            disabled={loading}
            className="absolute top-1/2 right-2 h-10 -translate-y-1/2 rounded-xl bg-ink/5 px-4 text-sm font-bold text-ink transition-colors hover:bg-ink/10 disabled:opacity-50"
          >
            Paste
          </button>
        </div>

        <button
          type="submit"
          disabled={loading}
          className="mt-3 h-14 w-full rounded-2xl bg-coral text-base font-extrabold text-ink transition hover:brightness-95 active:scale-[0.99] disabled:cursor-wait disabled:opacity-80"
        >
          {loading ? "Downloading…" : "Download"}
        </button>

        <p id={messageId} role="status" className="mt-4 min-h-10 text-sm text-ink">
          {message && (
            <span key={message} className="inline-block motion-safe:animate-fade-in">
              {message}
            </span>
          )}
        </p>
      </form>
    </div>
  );
}
