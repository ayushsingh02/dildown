"use client";

import Image from "next/image";
import type { MediaItem } from "@/lib/media";

type MediaGridProps = {
  items: MediaItem[];
  selected: ReadonlySet<number>;
  onChange: (next: Set<number>) => void;
  disabled?: boolean;
};

// Picked tiles lean a little, like stickers on a page.
const TILTS = ["-1.5deg", "1deg", "-0.5deg", "1.5deg", "-1deg", "0.5deg"];

export function MediaGrid({ items, selected, onChange, disabled }: MediaGridProps) {
  const allSelected = selected.size === items.length;

  function toggle(index: number) {
    const next = new Set(selected);
    if (!next.delete(index)) next.add(index);
    onChange(next);
  }

  function toggleAll() {
    onChange(allSelected ? new Set() : new Set(items.map((_, index) => index)));
  }

  return (
    <fieldset disabled={disabled} className="mt-4 min-w-0 text-left">
      <legend className="sr-only">Choose what to download</legend>
      <div className="flex items-center justify-between text-sm">
        <span className="font-bold">
          {selected.size} of {items.length} selected
        </span>
        <button
          type="button"
          onClick={toggleAll}
          className="min-h-11 rounded-md px-1 font-bold text-ink underline underline-offset-4"
        >
          {allSelected ? "Clear" : "Select all"}
        </button>
      </div>

      <ul className="mt-1 grid grid-cols-3 gap-2">
        {items.map((item, index) => {
          const checked = selected.has(index);
          const label = `${item.type === "video" ? "Video" : "Photo"} ${index + 1}`;
          return (
            <li key={item.file}>
              <label
                style={{ rotate: checked ? TILTS[index % TILTS.length] : "0deg" }}
                className="relative block aspect-square cursor-pointer overflow-hidden rounded-[14px] border-2 border-ink/25 bg-cream transition-[rotate,border-color] has-checked:border-ink has-focus-visible:outline-3 has-focus-visible:outline-offset-2 has-focus-visible:outline-ink"
              >
                <input
                  type="checkbox"
                  checked={checked}
                  onChange={() => toggle(index)}
                  aria-label={label}
                  className="peer sr-only"
                />
                {item.thumb && (
                  <Image
                    src={item.thumb}
                    alt=""
                    fill
                    unoptimized
                    sizes="160px"
                    className="object-cover opacity-30 transition-opacity peer-checked:opacity-100"
                  />
                )}
                {item.type === "video" && (
                  <span className="absolute bottom-1.5 left-1.5 grid size-6 place-items-center rounded-full border-2 border-white bg-ink text-white">
                    <svg viewBox="0 0 12 12" className="size-2.5" aria-hidden="true">
                      <path d="M3 1.5v9l7.5-4.5z" fill="currentColor" />
                    </svg>
                  </span>
                )}
                <span
                  aria-hidden="true"
                  className="absolute top-1.5 right-1.5 grid size-6 place-items-center rounded-full border-2 border-ink/40 bg-white text-white peer-checked:border-white peer-checked:bg-ink"
                >
                  {checked && (
                    <svg viewBox="0 0 12 12" className="size-3" aria-hidden="true">
                      <path
                        d="M2.5 6.5l2.2 2.2 4.8-5"
                        fill="none"
                        stroke="currentColor"
                        strokeWidth="1.8"
                        strokeLinecap="round"
                        strokeLinejoin="round"
                      />
                    </svg>
                  )}
                </span>
              </label>
            </li>
          );
        })}
      </ul>
    </fieldset>
  );
}
