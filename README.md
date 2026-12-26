# DilDown

Paste a public Instagram post, reel or story link and download the photos and videos. Made by Ayuma Studio.

Built with Next.js 16 (App Router), TypeScript and Tailwind CSS. There is no database, login, ads or payments, and it runs on Vercel's free Hobby plan.

DilDown is not affiliated with Instagram or Meta.

## What it supports

| Link                                                             | Result                                  |
| ---------------------------------------------------------------- | --------------------------------------- |
| `instagram.com/p/…`, `/reel/…`, `/reels/…`, `/tv/…`              | Post or reel                            |
| `instagram.com/{username}/p/…` and `/{username}/reel/…`          | Same as above                           |
| `instagram.com/stories/{username}/{story-id}/`                   | One story                               |
| `instagram.com/stories/highlights/{id}/` and `instagram.com/s/…` | A highlight (usually several items)     |

`instagram.com/share/…` links are rejected with a message asking for the full address. Private, deleted and expired content can't be downloaded.

Pasting a link looks it up straight away. A single photo or video shows as a preview; several (a carousel or a highlight) show as a grid where everything starts selected and you tap to skip any. The Download button stays grey until the preview is ready, then one tap downloads everything picked as separate files.

## How it works

1. When a valid link is pasted (or typing pauses), the browser sends `POST /api/media` with `{ "url": "..." }`.
2. `app/api/media/route.ts` validates the link again (only `instagram.com`, `www.instagram.com` and `m.instagram.com`), rebuilds a clean Instagram URL from its ID, and calls the [Snapinsta Instagram Downloader API](https://console.apify.com/actors/1WIXAz3cnrzAfwN6P/input) on Apify with `APIFY_TOKEN`.
3. It answers with a list of items and keeps the answer for 10 minutes, so a repeat lookup of the same link skips Apify. Each item has a download link and a preview link on this site (`/api/file?t=…`). The `t` value holds the media URL Apify returned, signed with a key derived from `APIFY_TOKEN` and valid for one hour.
4. `app/api/file/route.ts` checks the signature, fetches that media URL and streams it to the browser without holding it in memory. It never fetches a URL that wasn't signed by `/api/media`, and it only passes through real image and video types.
5. Download opens each file link, so the browser's own download manager saves it with a progress bar. Files are named `insta_reel_{id}`, `insta_img_{id}` or `insta_story_{id}`, where `{id}` is the last four characters of the post or story ID. When there are several items, a number is added (`insta_img_hzti_2.jpg`). The extension follows the real file type.

Errors come back as JSON with a code and a message the page shows:

| Code           | Status | When                                                 |
| -------------- | ------ | ---------------------------------------------------- |
| `INVALID_URL`  | 400    | Not a supported Instagram link                       |
| `SHARE_LINK`   | 400    | An `instagram.com/share/…` link                      |
| `NOT_FOUND`    | 404    | Private, deleted or expired content                  |
| `NO_MEDIA`     | 422    | No photos or videos came back                        |
| `LINK_EXPIRED` | 410    | A download link is over an hour old, or the media host expired it |
| `RATE_LIMITED` | 429    | The API is rate limiting requests                    |
| `TIMEOUT`      | 504    | The API took longer than 45 seconds                  |
| `SERVER_ERROR` | 500    | Missing token, Apify spending limit, or an upstream failure |

Technical details are logged on the server only (search the Vercel logs for `[media]` and `[file]`). The token never reaches the browser.

## Apify setup

1. Open the actor: https://console.apify.com/actors/1WIXAz3cnrzAfwN6P/input
2. In the Apify Console, open **Settings → API & Integrations** and copy your personal API token. This is your `APIFY_TOKEN`.
3. Optional but sensible: set a monthly spending limit in your Apify billing settings. When it's reached, lookups fail with a server error instead of running up a bill.

Cost: the actor charges per lookup. At the time of writing it's $0.0004 per request ($0.40 per 1,000 links), charged for successful lookups and for private or deleted content. Invalid links, timeouts and rate limits aren't charged. Previews and file downloads go straight to the media host and cost nothing on Apify. Check the actor's **Pricing** tab for the current price.

## Requirements

- Node.js 22.18 or newer (Node 24 LTS recommended)
- An Apify token (see above)

## Local setup

```bash
npm install
```

Create a file named `.env.local` in the project root with your token:

```
APIFY_TOKEN=your_token_here
```

Then:

```bash
npm run dev
```

Open http://localhost:3000.

Other scripts:

| Command             | What it does                                           |
| ------------------- | ------------------------------------------------------ |
| `npm run build`     | Production build                                       |
| `npm start`         | Serve the production build                             |
| `npm run lint`      | ESLint                                                 |
| `npm run typecheck` | TypeScript check                                       |
| `npm run icons`     | Regenerate the favicon, app icons and Open Graph image |

`.env.local` is ignored by Git. Never commit your token.

## Project structure

```
app/
  api/media/route.ts      Looks up a link on Apify and returns signed item links
  api/file/route.ts       Streams one signed file or preview
  layout.tsx              Metadata, font, footer with the Ayuma Studio logo
  page.tsx                Main screen
  manifest.ts             Web app manifest
  robots.ts, sitemap.ts
  icon.svg, favicon.ico, apple-icon.png, opengraph-image.png
components/
  downloader.tsx          Link form, states, downloading
  media-grid.tsx          Selectable grid for posts with several items
  mascot.tsx              Heart tile mascot with idle, loading, success and error moods
lib/
  instagram.ts            Link validation, shared by browser and server
  media-token.ts          Signs and checks download links
  media.ts                Shared media types and file extensions
  api.ts                  Shared route helpers
  errors.ts               Error codes and messages
  mascot-art.ts           Mascot shapes and colors
  site.ts                 Site URL, title and description
public/icons/             192px, 512px and maskable 512px PNG icons
public/brand/             Ayuma Studio logo
scripts/generate-icons.ts Builds every icon from lib/mascot-art.ts
```

If you change the mascot shapes in `lib/mascot-art.ts`, run `npm run icons` and commit the new files.

## Push to GitHub

The project lives at https://github.com/ayushsingh02/dildown. For a fresh copy elsewhere:

```bash
git init
git add .
git commit -m "Initial commit"
git branch -M main
git remote add origin https://github.com/YOUR-USERNAME/dildown.git
git push -u origin main
```

## Deploy to Vercel

1. Sign in at [vercel.com](https://vercel.com) and click **Add New → Project**.
2. Import the GitHub repository. Vercel detects Next.js, so leave the build settings as they are.
3. Under **Environment Variables**, add `APIFY_TOKEN` with your token.
4. Click **Deploy**.

If you add or change `APIFY_TOKEN` later, redeploy so the new value is used. Changing the token also invalidates any download links already handed out, which is harmless because they only last an hour.

From the terminal instead:

```bash
npx vercel link
npx vercel env add APIFY_TOKEN production
npx vercel --prod
```

Notes for the Hobby plan:

- Both API routes set `maxDuration = 60`. The Apify call has a 45-second timeout, and file streams stop just before the 60-second limit.
- Streamed responses aren't subject to Vercel's 4.5 MB response body limit, but the duration limit still applies.
- Every preview and file passes through your functions, so media size counts toward your project's data transfer usage.
- Canonical and Open Graph URLs use the production domain Vercel provides (`VERCEL_PROJECT_PRODUCTION_URL`). Locally they point to `http://localhost:3000`.

## Rate limiting with Vercel WAF

Don't use in-memory rate limiting here. Serverless instances start and stop all the time and don't share memory, so an in-memory counter resets often and differs between instances. Use a Vercel WAF rule instead. It runs before your function, so blocked requests don't use function time or Apify credits.

Put the rule on `/api/media`, since that's the route that costs money. Leave `/api/file` alone: one carousel can make a dozen preview and file requests.

1. Open your project on Vercel and click **Firewall** in the sidebar.
2. Click **Configure** (top right), then **+ New Rule**.
3. Name it, for example `Limit lookups`.
4. Under **If**, add the condition **Request Path** · **Equals** · `/api/media`.
5. Under **Then**, choose **Rate Limit**. The first time, review the pricing dialog and click **Continue**.
6. Set:
   - **Algorithm:** Fixed Window
   - **Time Window:** 60 seconds
   - **Request Limit:** 10 (or whatever suits your traffic)
   - **Key:** IP
   - **Follow-up action:** Too Many Requests (429)
7. Click **Save Rule**, then **Review Changes** and **Publish**. Nothing is enforced until you publish.

The page already handles a WAF 429: it shows "Too many downloads right now. Wait a minute and try again."

To test the rule without blocking anyone, set the follow-up action to **Log** first, watch the Firewall overview for a few days, then switch it to 429.

Hobby plan limits for WAF rate limiting, per Vercel's docs as of November 2026: one rate-limit rule per project (it counts toward the three custom rules), fixed window only, IP or JA4 digest keys, windows from 10 seconds to 10 minutes, and 1,000,000 allowed requests included. Check [Vercel's rate limiting docs](https://vercel.com/docs/vercel-firewall/vercel-waf/rate-limiting) for current limits.

## Saving several files

Browsers treat several downloads in a row differently:

- Chrome and Edge ask once whether the site may download multiple files. The page reminds users to allow it.
- Firefox and desktop Safari save them one after another.
- On iPhone and iPad, Download opens the share sheet instead, so "Save Video" or "Save Image" puts the file straight into Photos. A plain download there can't reach Photos, and in a home-screen web app it opens a file viewer with no way back. A single item starts loading as soon as its preview shows, so one tap is usually enough; if a slow load outlasts the tap, the page asks for a second tap.

## Legal

Only download content you own or have permission to use. DilDown doesn't store anything. Each file is streamed from the media host straight to your browser.
