import Image from "next/image";
import type { MediaItem } from "@/lib/media";

export function MediaPreview({ item }: { item: MediaItem }) {
  const label = item.type === "video" ? "Video preview" : "Photo preview";

  return (
    <div className="mt-6 flex justify-center motion-safe:animate-fade-in">
      <div className="relative max-w-full -rotate-2 overflow-hidden rounded-[18px] border-2 border-ink bg-cream shadow-[4px_4px_0_var(--color-ink)]">
        {item.thumb ? (
          <Image
            src={item.thumb}
            alt={label}
            width={0}
            height={0}
            unoptimized
            className="block h-72 w-auto max-w-full min-w-40 object-cover"
          />
        ) : (
          <div role="img" aria-label={label} className="grid h-48 w-40 place-items-center">
            <svg viewBox="0 0 24 24" className="size-10 text-ink/40" aria-hidden="true">
              <rect x="3" y="4" width="18" height="16" rx="3" fill="none" stroke="currentColor" strokeWidth="2" />
              <circle cx="9" cy="10" r="2" fill="currentColor" />
              <path d="M4 18l5-5 4 4 3-3 4 4" fill="none" stroke="currentColor" strokeWidth="2" strokeLinejoin="round" />
            </svg>
          </div>
        )}
        {item.type === "video" && (
          <span className="absolute inset-0 grid place-items-center" aria-hidden="true">
            <span className="grid size-14 place-items-center rounded-full border-2 border-white bg-ink text-white">
              <svg viewBox="0 0 12 12" className="ml-0.5 size-5">
                <path d="M3 1.5v9l7.5-4.5z" fill="currentColor" />
              </svg>
            </span>
          </span>
        )}
      </div>
    </div>
  );
}
