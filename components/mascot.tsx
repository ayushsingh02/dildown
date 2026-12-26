import {
  CREAM,
  EYE_RADIUS,
  EYES,
  FEATURE_WIDTH,
  FROWN,
  GRIN,
  HAPPY_EYES,
  HEART,
  heartTransform,
  INK,
  SMILE,
  TILE_RADIUS,
} from "@/lib/mascot-art";

export type MascotMood = "idle" | "success" | "error";

type MascotProps = {
  mood?: MascotMood;
  size?: number;
  className?: string;
  /** Leave empty when the mascot is decorative. */
  label?: string;
};

const MOTION: Record<MascotMood, string> = {
  idle: "motion-safe:animate-wiggle",
  success: "motion-safe:animate-pop",
  error: "motion-safe:animate-wobble",
};

const line = {
  fill: "none",
  stroke: INK,
  strokeWidth: FEATURE_WIDTH,
  strokeLinecap: "round",
  strokeLinejoin: "round",
} as const;

export function Mascot({ mood = "idle", size = 120, className, label }: MascotProps) {
  return (
    <svg
      viewBox="0 0 200 200"
      width={size}
      height={size}
      className={className}
      // The wiggle turns the tile inside the SVG, so its corners pass the edges.
      overflow="visible"
      role={label ? "img" : undefined}
      aria-label={label || undefined}
      aria-hidden={label ? undefined : true}
      focusable="false"
    >
      <g key={mood} className={`origin-center [transform-box:fill-box] ${MOTION[mood]}`}>
        <rect width="200" height="200" rx={TILE_RADIUS} fill={INK} />
        <g transform={heartTransform(0.8)}>
          <path d={HEART} fill={CREAM} />

          {mood === "success" ? (
            <>
              <path d={HAPPY_EYES} {...line} />
              <path d={GRIN} fill={INK} stroke={INK} strokeWidth={8} strokeLinejoin="round" />
            </>
          ) : (
            <>
              {EYES.map((eye) => (
                <circle key={eye.cx} {...eye} r={EYE_RADIUS} fill={INK} />
              ))}
              <path d={mood === "error" ? FROWN : SMILE} {...line} />
            </>
          )}
        </g>
      </g>
    </svg>
  );
}
