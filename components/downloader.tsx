"use client";

import { useId, useRef, useState, type FormEvent } from "react";
import { Mascot, type MascotMood } from "@/components/mascot";
import { MediaGrid } from "@/components/media-grid";
import { ERRORS, type ErrorBody } from "@/lib/errors";
import { parseInstagramUrl } from "@/lib/instagram";
import { extensionForMime, type MediaItem, type MediaResponse } from "@/lib/media";

type Busy = "lookup" | "save" | null;

const COPY = {
  empty: "Paste a link first.",
  lookup: "Looking up your link…",
  found: (count: number) => `Found ${count} items. Tap any you want to skip.`,
  savingOne: "Saving the file…",
  savingMany: (current: number, total: number) =>
    `Saving ${current} of ${total}… If your browser asks, allow multiple downloads.`,
  doneOne: "Done. It's in your downloads.",
  doneMany: (count: number) => `Done. ${count} files are in your downloads.`,
  partial: (saved: number, total: number) => `Saved ${saved} of ${total}. Try the rest again.`,
  offline: "Couldn't connect. Check your internet and try again.",
  interrupted: "The download stopped partway. Please try again.",
  clipboardBlocked: "Couldn't read your clipboard. Paste the link into the box instead.",
  clipboardEmpty: "Your clipboard is empty. Copy a link first.",
};

// Gives the browser a moment between files when saving several in a row.
const SAVE_GAP_MS = 400;

async function readErrorMessage(res: Response) {
  const data = (await res.json().catch(() => null)) as Partial<ErrorBody> | null;
  if (data?.error?.message) return data.error.message;
  // Responses that never reached a route, such as a Vercel WAF block or a platform timeout, carry no JSON.
  if (res.status === 429) return ERRORS.RATE_LIMITED.message;
  if (res.status === 504) return ERRORS.TIMEOUT.message;
  return ERRORS.SERVER_ERROR.message;
}

function withExtension(name: string, mime: string) {
  const ext = extensionForMime(mime);
  return ext ? name.replace(/\.[a-z0-9]+$/i, `.${ext}`) : name;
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

const wait = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

export function Downloader() {
  const [url, setUrl] = useState("");
  const [status, setStatus] = useState<MascotMood>("idle");
  const [message, setMessage] = useState("");
  const [invalid, setInvalid] = useState(false);
  const [busy, setBusy] = useState<Busy>(null);
  const [items, setItems] = useState<MediaItem[] | null>(null);
  const [selected, setSelected] = useState<Set<number>>(new Set());
  const inputRef = useRef<HTMLInputElement>(null);
  const inputId = useId();
  const messageId = useId();

  function show(next: MascotMood, text: string) {
    setStatus(next);
    setMessage(text);
  }

  function updateUrl(value: string) {
    setUrl(value);
    setInvalid(false);
    setItems(null);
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

  async function save(list: MediaItem[]) {
    setBusy("save");
    let saved = 0;
    let lastError = COPY.interrupted;

    for (const [index, item] of list.entries()) {
      show("loading", list.length > 1 ? COPY.savingMany(index + 1, list.length) : COPY.savingOne);
      try {
        const res = await fetch(item.file);
        if (!res.ok) {
          lastError = await readErrorMessage(res);
          continue;
        }
        const blob = await res.blob();
        if (blob.size === 0) throw new Error("Empty file");
        saveFile(blob, withExtension(item.name, blob.type));
        saved++;
        if (index < list.length - 1) await wait(SAVE_GAP_MS);
      } catch {
        lastError = COPY.interrupted;
      }
    }

    setBusy(null);
    if (saved === list.length) {
      show("success", list.length > 1 ? COPY.doneMany(saved) : COPY.doneOne);
    } else {
      show("error", saved === 0 ? lastError : COPY.partial(saved, list.length));
    }
  }

  async function lookup() {
    const parsed = parseInstagramUrl(url);
    if (!parsed.ok) {
      setInvalid(true);
      const code = parsed.reason === "share" ? "SHARE_LINK" : "INVALID_URL";
      show("error", url.trim() ? ERRORS[code].message : COPY.empty);
      inputRef.current?.focus();
      return;
    }

    setInvalid(false);
    setBusy("lookup");
    show("loading", COPY.lookup);

    let data: MediaResponse;
    try {
      const res = await fetch("/api/media", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ url: parsed.link.url }),
      });
      if (!res.ok) {
        setBusy(null);
        show("error", await readErrorMessage(res));
        return;
      }
      data = await res.json();
    } catch {
      setBusy(null);
      show("error", COPY.offline);
      return;
    }

    if (data.items.length === 1) {
      await save(data.items);
      return;
    }

    setItems(data.items);
    setSelected(new Set(data.items.map((_, index) => index)));
    setBusy(null);
    show("idle", COPY.found(data.items.length));
  }

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (busy) return;
    if (items) {
      await save(items.filter((_, index) => selected.has(index)));
    } else {
      await lookup();
    }
  }

  const buttonLabel =
    busy === "lookup"
      ? "Looking up…"
      : busy === "save"
        ? "Downloading…"
        : items && selected.size > 0
          ? `Download ${selected.size} ${selected.size === 1 ? "item" : "items"}`
          : "Download";

  return (
    <div className="flex flex-col items-center text-center">
      <Mascot mood={status} size={136} />
      <h1 className="mt-4 text-4xl font-extrabold tracking-tight">DilDown</h1>
      <p className="mt-1 text-xs font-semibold text-muted">By Ayuma Studio</p>
      <p className="mt-5 text-lg text-muted">Save posts, reels and stories.</p>

      <form onSubmit={handleSubmit} noValidate className="mt-10 w-full">
        <label htmlFor={inputId} className="sr-only">
          Instagram link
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
            placeholder="Paste an Instagram link"
            value={url}
            onChange={(event) => updateUrl(event.target.value)}
            readOnly={busy !== null}
            aria-invalid={invalid}
            aria-describedby={messageId}
            className="h-14 w-full rounded-2xl border border-ink/15 bg-white pr-24 pl-4 text-base text-ink transition-colors placeholder:text-muted focus:border-ink aria-invalid:border-ink"
          />
          <button
            type="button"
            onClick={handlePaste}
            disabled={busy !== null}
            className="absolute top-1/2 right-2 h-10 -translate-y-1/2 rounded-xl bg-ink/5 px-4 text-sm font-bold text-ink transition-colors hover:bg-ink/10 disabled:opacity-50"
          >
            Paste
          </button>
        </div>

        {items && (
          <MediaGrid items={items} selected={selected} onChange={setSelected} disabled={busy !== null} />
        )}

        <button
          type="submit"
          disabled={busy !== null || (items !== null && selected.size === 0)}
          className={`${items ? "mt-5" : "mt-3"} h-14 w-full rounded-2xl bg-coral text-base font-extrabold text-ink transition hover:brightness-95 active:scale-[0.99] disabled:cursor-not-allowed disabled:opacity-80`}
        >
          {buttonLabel}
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
