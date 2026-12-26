// Vercel sets VERCEL_PROJECT_PRODUCTION_URL to the production domain, preferring a custom domain when one is assigned.
const productionHost = process.env.VERCEL_PROJECT_PRODUCTION_URL;

export const siteUrl = new URL(productionHost ? `https://${productionHost}` : "http://localhost:3000");

export const siteName = "DilDown";
export const siteTitle = "DilDown - Reel Downloader by Ayuma Studio";
export const siteDescription =
  "Download photos and videos from public Instagram posts, reels and stories. Paste a link and save. Free, with no sign-up.";
export const brandColor = "#F3EDE2";
