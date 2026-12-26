"use client";

import { useEffect, useId, useRef, useState, type FormEvent, type KeyboardEvent } from "react";
import { HeartLoader } from "@/components/heart-loader";
import { Mascot, type MascotMood } from "@/components/mascot";
import { MediaGrid } from "@/components/media-grid";
import { MediaPreview } from "@/components/media-preview";
import { ERRORS } from "@/lib/errors";
import { parseInstagramUrl } from "@/lib/instagram";
import type { MediaItem, MediaResponse } from "@/lib/media";
import { fetchFile, prefersShareSheet, readErrorMessage, SaveError, startDownload } from "@/lib/save";

type Phase = "idle" | "loading" | "ready" | "error";

const COPY = {
  lookup: "Getting your preview…",
  readyOne: "Ready. Tap Download.",
  readyMany: (count: number) => `Found ${count} items. Tap any you want to skip.`,
  startedOne: "Downloading. Check your browser's downloads.",
  startedMany: (count: number) => `Started ${count} downloads. If your browser asks, allow multiple downloads.`,
  preparing: "Getting it ready…",
  saved: "Done.",
  tapToSave: "Ready. Tap Download to save it.",
  shareFailed: "Couldn't open the save options. Please try again.",
  interrupted: "The download stopped partway. Please try again.",
  offline: "Couldn't connect. Check your internet and try again.",
  clipboardBlocked: "Couldn't read your clipboard. Paste the link into the box instead.",
  clipboardEmpty: "Your clipboard is empty. Copy a link first.",
};

// Typed links wait for a pause; pasted links are looked up straight away.
const TYPING_DELAY_MS = 500;
const INVALID_DELAY_MS = 900;
// Gives the browser a moment between files when starting several downloads.
const SAVE_GAP_MS = 500;
// Download links are signed for an hour; anything older than this is looked up again first.
const FRESH_FOR_MS = 40 * 60_000;

const ICON_BUTTON =
  "grid size-11 shrink-0 place-items-center rounded-xl border-2 border-ink bg-cream text-ink transition-transform hover:-rotate-2 active:scale-95 disabled:opacity-50";
const ICON_STROKE = {
  fill: "none",
  stroke: "currentColor",
  strokeWidth: 2.4,
  strokeLinecap: "round",
  strokeLinejoin: "round",
  "aria-hidden": true,
} as const;

const MESSAGE_TONE: Record<MascotMood, string> = {
  idle: "",
  success: "font-semibold text-green-700",
  error: "font-semibold text-red-600",
};

const lookups = new Map<string, { items: MediaItem[]; at: number }>();

const wait = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

export function Downloader() {
  const [url, setUrl] = useState("");
  const [phase, setPhase] = useState<Phase>("idle");
  const [mood, setMood] = useState<MascotMood>("idle");
  const [message, setMessage] = useState("");
  const [invalid, setInvalid] = useState(false);
  const [saving, setSaving] = useState(false);
  const [items, setItems] = useState<MediaItem[] | null>(null);
  const [selected, setSelected] = useState<Set<number>>(new Set());
  const inputRef = useRef<HTMLInputElement>(null);
  const timerRef = useRef<ReturnType<typeof setTimeout>>(undefined);
  const requestRef = useRef<AbortController>(null);
  const pastedRef = useRef(false);
  // Files read into memory for the share sheet, keyed by their download link.
  const filesRef = useRef(new Map<string, Promise<File>>());
  const readyFilesRef = useRef(new Map<string, File>());
  const progressRef = useRef(new Map<string, [loaded: number, total: number]>());
  const prepareRef = useRef<AbortController>(null);
  const [percent, setPercent] = useState(0);
  const inputId = useId();
  const messageId = useId();

  useEffect(
    () => () => {
      clearTimeout(timerRef.current);
      requestRef.current?.abort();
      prepareRef.current?.abort();
    },
    [],
  );

  function prepare(list: MediaItem[]) {
    prepareRef.current ??= new AbortController();
    const { signal } = prepareRef.current;
    const report = () => {
      let loaded = 0;
      let total = 0;
      for (const item of list) {
        const [done, size] = progressRef.current.get(item.file) ?? [0, 0];
        loaded += done;
        total += size || done;
      }
      setPercent(total ? Math.floor((loaded / total) * 100) : 0);
    };

    return Promise.all(
      list.map((item) => {
        let job = filesRef.current.get(item.file);
        if (!job) {
          job = fetchFile(item, signal, (loaded, total) => {
            progressRef.current.set(item.file, [loaded, total]);
            report();
          }).then((file) => {
            readyFilesRef.current.set(item.file, file);
            return file;
          });
          // A failed read can be retried on the next tap.
          job.catch(() => filesRef.current.delete(item.file));
          filesRef.current.set(item.file, job);
        }
        return job;
      }),
    );
  }

  function forgetFiles() {
    prepareRef.current?.abort();
    prepareRef.current = null;
    filesRef.current.clear();
    readyFilesRef.current.clear();
    progressRef.current.clear();
  }

  async function share(files: File[]) {
    try {
      await navigator.share({ files });
      show({ phase: "ready", mood: "success", message: COPY.saved });
    } catch (error) {
      const name = error instanceof DOMException ? error.name : "";
      if (name === "AbortError") show({ phase: "ready" });
      // The tap only counts for a few seconds, so a long read can need a second tap.
      else if (name === "NotAllowedError") show({ phase: "ready", message: COPY.tapToSave });
      else show({ phase: "ready", mood: "error", message: COPY.shareFailed });
    }
  }

  function show(next: { phase: Phase; mood?: MascotMood; message?: string; invalid?: boolean }) {
    setPhase(next.phase);
    setMood(next.mood ?? "idle");
    setMessage(next.message ?? "");
    setInvalid(next.invalid ?? false);
  }

  function showItems(list: MediaItem[]) {
    setItems(list);
    setSelected(new Set(list.map((_, index) => index)));
    show({ phase: "ready", message: list.length > 1 ? COPY.readyMany(list.length) : COPY.readyOne });
    // Start reading a single file early so one tap can open the share sheet.
    if (list.length === 1 && prefersShareSheet()) prepare(list).catch(() => {});
  }

  function fail(text: string, badInput = false) {
    setItems(null);
    show({ phase: badInput ? "idle" : "error", mood: "error", message: text, invalid: badInput });
  }

  async function lookup(link: string): Promise<MediaItem[] | null> {
    const cached = lookups.get(link);
    if (cached && Date.now() - cached.at < FRESH_FOR_MS) {
      showItems(cached.items);
      return cached.items;
    }

    requestRef.current?.abort();
    const request = new AbortController();
    requestRef.current = request;
    const isCurrent = () => requestRef.current === request && !request.signal.aborted;

    setItems(null);
    show({ phase: "loading", message: COPY.lookup });

    try {
      const res = await fetch("/api/media", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ url: link }),
        signal: request.signal,
      });
      if (!res.ok) {
        const text = await readErrorMessage(res);
        if (isCurrent()) fail(text);
        return null;
      }
      const data: MediaResponse = await res.json();
      lookups.set(link, { items: data.items, at: Date.now() });
      if (!isCurrent()) return null;
      showItems(data.items);
      return data.items;
    } catch {
      if (isCurrent()) fail(COPY.offline);
      return null;
    }
  }

  function check(value: string, delay: number) {
    clearTimeout(timerRef.current);
    requestRef.current?.abort();
    forgetFiles();
    setItems(null);
    show({ phase: "idle" });

    const trimmed = value.trim();
    if (!trimmed) return;

    const parsed = parseInstagramUrl(trimmed);
    if (parsed.ok) {
      timerRef.current = setTimeout(() => void lookup(parsed.link.url), delay);
    } else {
      const code = parsed.reason === "share" ? "SHARE_LINK" : "INVALID_URL";
      timerRef.current = setTimeout(() => fail(ERRORS[code].message, true), delay && INVALID_DELAY_MS);
    }
  }

  function updateUrl(value: string, immediate = false) {
    setUrl(value);
    check(value, immediate ? 0 : TYPING_DELAY_MS);
  }

  async function handlePaste() {
    try {
      const text = (await navigator.clipboard.readText()).trim();
      if (text) {
        updateUrl(text, true);
      } else {
        show({ phase: "idle", message: COPY.clipboardEmpty });
      }
    } catch {
      show({ phase: "idle", message: COPY.clipboardBlocked });
      inputRef.current?.focus();
    }
  }

  function handleKeyDown(event: KeyboardEvent<HTMLInputElement>) {
    // Enter skips the typing pause instead of waiting for it.
    if (event.key === "Enter" && phase === "idle") {
      event.preventDefault();
      check(url, 0);
    }
  }

  async function save(list: MediaItem[]) {
    setSaving(true);
    for (const [index, item] of list.entries()) {
      startDownload(item.file);
      if (index < list.length - 1) await wait(SAVE_GAP_MS);
    }
    setSaving(false);
    show({
      phase: "ready",
      mood: "success",
      message: list.length > 1 ? COPY.startedMany(list.length) : COPY.startedOne,
    });
  }

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (phase === "loading" || saving) return;

    const parsed = parseInstagramUrl(url);
    if (!parsed.ok) return;
    const link = parsed.link.url;

    if (phase === "error" || !items) {
      await lookup(link);
      return;
    }

    const chosen = new Set(selected);
    if (prefersShareSheet()) {
      // share() must run before any await, while the tap still counts.
      const ready = items.filter((_, index) => chosen.has(index)).map((item) => readyFilesRef.current.get(item.file));
      if (ready.every((file) => file !== undefined)) {
        await share(ready);
        return;
      }
    }

    const cached = lookups.get(link);
    const list = cached && Date.now() - cached.at < FRESH_FOR_MS ? items : await lookup(link);
    if (!list) return;
    const picked = list.filter((_, index) => chosen.has(index));
    if (prefersShareSheet()) {
      await prepareAndShare(link, picked);
    } else {
      await save(picked);
    }
  }

  async function prepareAndShare(link: string, list: MediaItem[]) {
    setSaving(true);
    setPercent(0);
    show({ phase: "ready", message: COPY.preparing });
    let files: File[];
    try {
      files = await prepare(list);
    } catch (error) {
      setSaving(false);
      // The next tap looks the link up again, which also replaces an expired download link.
      lookups.delete(link);
      show({ phase: "ready", mood: "error", message: error instanceof SaveError ? error.message : COPY.interrupted });
      return;
    }
    setSaving(false);
    await share(files);
  }

  const ready = phase === "ready" && items !== null && selected.size > 0;
  const canSubmit = !saving && (ready || phase === "error");
  const buttonLabel = saving
    ? prefersShareSheet()
      ? `Preparing… ${percent}%`
      : "Starting…"
    : phase === "error"
      ? "Try again"
      : items && items.length > 1 && selected.size > 0
        ? `Download ${selected.size} ${selected.size === 1 ? "item" : "items"}`
        : "Download";

  return (
    <section className="relative rounded-[32px] border-2 border-ink bg-white px-5 pt-20 pb-7 text-center shadow-[8px_8px_0_var(--color-ink)] sm:px-10 sm:pb-10">
      <div className="absolute -top-16 left-1/2 -translate-x-1/2 -rotate-6">
        <Mascot mood={mood} size={120} />
      </div>

      <h1 className="text-[clamp(3rem,15vw,4.5rem)] leading-none font-extrabold tracking-[-0.045em]">DilDown</h1>
      <p className="mt-3.5 inline-block -rotate-3 rounded-full bg-ink px-3 py-1.5 text-xs font-bold tracking-[0.06em] text-cream uppercase">
        By Ayuma Studio
      </p>
      <p className="mt-5 text-xl font-medium">Save posts, reels and stories.</p>

      <form onSubmit={handleSubmit} noValidate className="mt-8">
        <label htmlFor={inputId} className="sr-only">
          Instagram link
        </label>
        <div className="flex h-15 items-center gap-2 rounded-[18px] border-2 border-ink bg-white pr-2 pl-4 has-focus-visible:outline-3 has-focus-visible:outline-offset-3 has-focus-visible:outline-ink">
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
            onPaste={() => {
              pastedRef.current = true;
            }}
            onChange={(event) => {
              updateUrl(event.target.value, pastedRef.current);
              pastedRef.current = false;
            }}
            onKeyDown={handleKeyDown}
            readOnly={saving}
            aria-invalid={invalid}
            aria-describedby={messageId}
            className="h-full min-w-0 flex-1 bg-transparent text-[17px] font-medium text-ink outline-none placeholder:text-muted"
          />
          {url && !saving && (
            <button
              type="button"
              onClick={() => {
                updateUrl("");
                inputRef.current?.focus();
              }}
              aria-label="Clear link"
              className={ICON_BUTTON}
            >
              <svg viewBox="0 0 24 24" className="size-5" {...ICON_STROKE}>
                <path d="M7 7l10 10M17 7 7 17" />
              </svg>
            </button>
          )}
          <button
            type="button"
            onClick={handlePaste}
            disabled={saving}
            aria-label="Paste link"
            title="Paste"
            className={ICON_BUTTON}
          >
            <svg viewBox="0 0 24 24" className="size-5" {...ICON_STROKE}>
              <path d="M9 4H7.5A2.5 2.5 0 0 0 5 6.5v12A2.5 2.5 0 0 0 7.5 21h9a2.5 2.5 0 0 0 2.5-2.5v-12A2.5 2.5 0 0 0 16.5 4H15" />
              <rect x="9" y="2.5" width="6" height="4" rx="1.2" />
              <path d="M9 12h6M9 16h4" />
            </svg>
          </button>
        </div>

        {phase === "loading" && (
          <div className="mt-6 flex justify-center">
            <HeartLoader />
          </div>
        )}
        {phase === "ready" && items?.length === 1 && <MediaPreview item={items[0]} />}
        {phase === "ready" && items && items.length > 1 && (
          <MediaGrid items={items} selected={selected} onChange={setSelected} disabled={saving} />
        )}

        <button
          type="submit"
          disabled={!canSubmit}
          className={`${phase === "idle" ? "mt-3" : "mt-6"} h-15 w-full rounded-[18px] text-lg font-extrabold tracking-[-0.01em] transition ${
            canSubmit
              ? "bg-ink text-white hover:-translate-y-0.5 active:translate-y-0"
              : "cursor-not-allowed bg-ink/15 text-ink/45"
          }`}
        >
          {buttonLabel}
        </button>

        <p id={messageId} role="status" className="text-sm text-pretty">
          {message && (
            <span
              key={message}
              className={`mt-4 inline-block motion-safe:animate-fade-in ${MESSAGE_TONE[mood]}`}
            >
              {message}
            </span>
          )}
        </p>
      </form>
    </section>
  );
}
