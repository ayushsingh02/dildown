import { useId } from "react";
import { CREAM, EYE_RADIUS, EYES, FEATURE_WIDTH, HEART, INK, SMILE } from "@/lib/mascot-art";

// Crests repeat every 100 units, so sliding the surface by 100 loops without a seam.
const LIQUID =
  "M-200 0 Q-175 -14 -150 0 T-100 0 T-50 0 T0 0 T50 0 T100 0 T150 0 T200 0 T250 0 T300 0 V240 H-200 Z";

export function HeartLoader({ className }: { className?: string }) {
  const clipId = useId();

  return (
    <svg
      viewBox="0 0 200 200"
      width={112}
      height={112}
      className={className}
      style={{ isolation: "isolate" }}
      role="img"
      aria-label="Loading"
    >
      <defs>
        <clipPath id={clipId}>
          <path d={HEART} />
        </clipPath>
      </defs>

      <path d={HEART} fill={CREAM} />
      <g clipPath={`url(#${clipId})`}>
        <g className="motion-safe:animate-rise" style={{ transform: "translateY(56px)" }}>
          <path d={LIQUID} fill={INK} className="motion-safe:animate-wave" />
        </g>
      </g>

      {/* Difference blending keeps the face dark above the liquid and light inside it. */}
      <g style={{ mixBlendMode: "difference" }}>
        {EYES.map((eye) => (
          <circle key={eye.cx} {...eye} r={EYE_RADIUS} fill={CREAM} />
        ))}
        <path d={SMILE} fill="none" stroke={CREAM} strokeWidth={FEATURE_WIDTH} strokeLinecap="round" />
      </g>

      <path d={HEART} fill="none" stroke={INK} strokeWidth={8} strokeLinejoin="round" />
    </svg>
  );
}
