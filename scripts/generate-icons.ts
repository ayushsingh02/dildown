import { mkdir, writeFile } from "node:fs/promises";
import sharp from "sharp";
import { CREAM, EYE_RADIUS, EYES, FEATURE_WIDTH, HEART, heartTransform, INK, SMILE, TILE_RADIUS } from "../lib/mascot-art.ts";

const appDir = new URL("../app/", import.meta.url);
const iconsDir = new URL("../public/icons/", import.meta.url);

function heartArt(scale: number) {
  return `<g transform="${heartTransform(scale)}">
    <path d="${HEART}" fill="${CREAM}"/>
    ${EYES.map((e) => `<circle cx="${e.cx}" cy="${e.cy}" r="${EYE_RADIUS}" fill="${INK}"/>`).join("")}
    <path d="${SMILE}" fill="none" stroke="${INK}" stroke-width="${FEATURE_WIDTH}" stroke-linecap="round"/>
  </g>`;
}

function iconSvg({ size, rounded, scale }: { size?: number; rounded: boolean; scale: number }) {
  const dimensions = size ? ` width="${size}" height="${size}"` : "";
  const background = `<rect width="200" height="200"${rounded ? ` rx="${TILE_RADIUS}"` : ""} fill="${INK}"/>`;
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 200 200"${dimensions}>${background}${heartArt(scale)}</svg>`;
}

function png(svg: string) {
  return sharp(Buffer.from(svg)).png({ compressionLevel: 9 }).toBuffer();
}

// PNG-compressed ICO entries are supported by every browser that still asks for favicon.ico.
function toIco(images: { size: number; data: Buffer }[]) {
  const header = Buffer.alloc(6 + 16 * images.length);
  header.writeUInt16LE(1, 2);
  header.writeUInt16LE(images.length, 4);
  let offset = header.length;
  images.forEach(({ size, data }, i) => {
    const entry = 6 + i * 16;
    header.writeUInt8(size, entry);
    header.writeUInt8(size, entry + 1);
    header.writeUInt16LE(1, entry + 4);
    header.writeUInt16LE(32, entry + 6);
    header.writeUInt32LE(data.length, entry + 8);
    header.writeUInt32LE(offset, entry + 12);
    offset += data.length;
  });
  return Buffer.concat([header, ...images.map((image) => image.data)]);
}

const ROUNDED_SCALE = 0.8;
// Browser tabs show the favicon at 16px, so the heart gets less padding there.
const FAVICON_SCALE = 0.86;
// Maskable icons must keep their content inside the central 80% circle.
const MASKABLE_SCALE = 0.62;
const APPLE_SCALE = 0.72;

await mkdir(iconsDir, { recursive: true });

await writeFile(new URL("icon.svg", appDir), iconSvg({ rounded: true, scale: FAVICON_SCALE }) + "\n");

const icoSizes = [16, 32, 48];
const icoImages = await Promise.all(
  icoSizes.map(async (size) => ({
    size,
    data: await png(iconSvg({ size, rounded: true, scale: FAVICON_SCALE })),
  })),
);
await writeFile(new URL("favicon.ico", appDir), toIco(icoImages));

await writeFile(
  new URL("apple-icon.png", appDir),
  await png(iconSvg({ size: 180, rounded: false, scale: APPLE_SCALE })),
);

for (const size of [192, 512]) {
  await writeFile(
    new URL(`icon-${size}.png`, iconsDir),
    await png(iconSvg({ size, rounded: true, scale: ROUNDED_SCALE })),
  );
}

await writeFile(
  new URL("icon-maskable-512.png", iconsDir),
  await png(iconSvg({ size: 512, rounded: false, scale: MASKABLE_SCALE })),
);

const ogIconSize = 300;
const og = `<svg xmlns="http://www.w3.org/2000/svg" width="1200" height="630" viewBox="0 0 1200 630">
  <defs>
    <pattern id="dots" width="22" height="22" patternUnits="userSpaceOnUse">
      <circle cx="11" cy="11" r="1.4" fill="${INK}" fill-opacity="0.13"/>
    </pattern>
  </defs>
  <rect width="1200" height="630" fill="${CREAM}"/>
  <rect width="1200" height="630" fill="url(#dots)"/>
  <g transform="rotate(-6 600 315)">
    <svg x="${(1200 - ogIconSize) / 2}" y="${(630 - ogIconSize) / 2}" width="${ogIconSize}" height="${ogIconSize}" viewBox="0 0 200 200">
      <rect width="200" height="200" rx="${TILE_RADIUS}" fill="${INK}"/>${heartArt(0.8)}
    </svg>
  </g>
</svg>`;
await writeFile(new URL("opengraph-image.png", appDir), await png(og));

console.log("Icons written to app/ and public/icons/");
