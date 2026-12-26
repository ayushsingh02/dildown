// Shared by components/mascot.tsx and scripts/generate-icons.ts. All shapes use a 200x200 viewBox.

export const INK = "#151413";
export const CREAM = "#F3EDE2";

export const TILE_RADIUS = 44;

export const HEART =
  "M100 50 C90 34 76 26 59 26 C32 26 12 46 12 76 C12 118 52 148 84 167 C94 173 106 173 116 167 C148 148 188 118 188 76 C188 46 168 26 141 26 C124 26 110 34 100 50 Z";

export const FEATURE_WIDTH = 11;
export const EYE_RADIUS = 14;
export const EYES = [
  { cx: 70, cy: 88 },
  { cx: 130, cy: 88 },
];
export const SMILE = "M86 110 Q100 122 114 110";
export const HAPPY_EYES = "M57 93 Q70 76 83 93 M117 93 Q130 76 143 93";
export const GRIN = "M84 107 Q100 128 116 107 Z";
export const FROWN = "M86 120 Q100 108 114 120";

/** Centres the heart in the tile at the given scale. */
export function heartTransform(scale: number) {
  return `translate(100 100) scale(${scale}) translate(-100 -99)`;
}
