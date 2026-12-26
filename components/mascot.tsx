import {
  ARM_WIDTH,
  ARMS,
  ARROW_HEAD,
  ARROW_SHAFT,
  CORAL,
  EYE_RADIUS,
  EYES,
  FEATURE_WIDTH,
  FROWN,
  GRIN,
  HAPPY_EYES,
  HEART,
  INK,
  SMILE,
} from "@/lib/mascot-art";

export type MascotMood = "idle" | "loading" | "success" | "error";

type MascotProps = {
  mood?: MascotMood;
  size?: number;
  className?: string;
  /** Leave empty when the mascot is decorative. */
  label?: string;
};

const MOTION: Record<MascotMood, string> = {
  idle: "",
  loading: "motion-safe:animate-hop",
  success: "motion-safe:animate-pop",
  error: "motion-safe:animate-wobble",
};

const line = {
  fill: "none",
  stroke: INK,
  strokeLinecap: "round",
  strokeLinejoin: "round",
} as const;

export function Mascot({ mood = "idle", size = 128, className, label }: MascotProps) {
  return (
    <svg
      viewBox="0 0 200 200"
      width={size}
      height={size}
      className={className}
      role={label ? "img" : undefined}
      aria-label={label || undefined}
      aria-hidden={label ? undefined : true}
      focusable="false"
    >
      <g key={mood} className={`origin-center [transform-box:fill-box] ${MOTION[mood]}`}>
        <path d={HEART} fill={CORAL} />
        <path d={ARMS} {...line} strokeWidth={ARM_WIDTH} />
        <rect {...ARROW_SHAFT} fill={INK} />
        <path d={ARROW_HEAD} fill={INK} stroke={INK} strokeWidth={ARM_WIDTH} strokeLinejoin="round" />

        {mood === "success" ? (
          <path d={HAPPY_EYES} {...line} strokeWidth={FEATURE_WIDTH + 0.5} />
        ) : (
          EYES.map((eye) => <circle key={eye.cx} {...eye} r={EYE_RADIUS} fill={INK} />)
        )}

        {mood === "success" && <path d={GRIN} fill={INK} stroke={INK} strokeWidth={5} strokeLinejoin="round" />}
        {mood === "error" && <path d={FROWN} {...line} strokeWidth={FEATURE_WIDTH} />}
        {(mood === "idle" || mood === "loading") && <path d={SMILE} {...line} strokeWidth={FEATURE_WIDTH} />}
      </g>
    </svg>
  );
}
