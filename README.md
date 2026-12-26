# DilDown

Paste a public Instagram reel link and download the video as an MP4. Made by Ayuma Studio.

Built with Next.js 16 (App Router), TypeScript and Tailwind CSS. There is no database, login, ads or payments, and it runs on Vercel's free Hobby plan.

DilDown is not affiliated with Instagram or Meta.

## How it works

1. The browser checks the link, then sends `POST /api/download` with `{ "url": "..." }`.
2. `app/api/download/route.ts` accepts only `instagram.com`, `www.instagram.com` and `m.instagram.com` links on `/reel/`, `/reels/`, `/p/` or `/{username}/reel/` paths. It pulls out the shortcode and rebuilds a clean Instagram URL, so the server never fetches a URL the user typed.
3. The route calls the Snapinsta downloader API on Apify with `APIFY_TOKEN`, picks the first media item whose `fileType` contains `video`, and streams that video back as `dildown-{shortcode}.mp4` without holding it in memory.
4. The browser turns the response into a blob and saves it.

Errors come back as JSON with a code and a message the page can show:

| Code           | Status | When                                        |
| -------------- | ------ | ------------------------------------------- |
| `INVALID_URL`  | 400    | Not a supported Instagram link              |
| `SHARE_LINK`   | 400    | An `instagram.com/share/...` link           |
| `NOT_FOUND`    | 404    | The reel is private, deleted or missing     |
| `NO_VIDEO`     | 422    | The post has no video                       |
| `RATE_LIMITED` | 429    | The API is rate limiting us                 |
| `TIMEOUT`      | 504    | The API took longer than 45 seconds         |
| `SERVER_ERROR` | 500    | Missing token, API failure or a bad response |

Technical details are logged on the server only. The token never reaches the browser.

## Requirements

- Node.js 22.18 or newer (Node 24 LTS recommended)
- An Apify account and API token. In the Apify Console, open **Settings → API & Integrations** and copy your personal API token. Calls to the downloader API are billed to that Apify account.

## Local setup

```bash
npm install
cp .env.example .env.local
```

Open `.env.local` and paste your token:

```bash
APIFY_TOKEN=your_apify_token
```

Then start the dev server and open http://localhost:3000:

```bash
npm run dev
```

Other scripts:

| Command             | What it does                                         |
| ------------------- | ---------------------------------------------------- |
| `npm run build`     | Production build                                     |
| `npm start`         | Serve the production build                           |
| `npm run lint`      | ESLint                                               |
| `npm run typecheck` | TypeScript check                                     |
| `npm run icons`     | Regenerate the favicon, app icons and Open Graph image |

`.env.local` is ignored by Git. Never commit your token.

## Project structure

```
app/
  api/download/route.ts   Download endpoint
  layout.tsx              Metadata, font, footer
  page.tsx                Main screen and "How it works"
  manifest.ts             Web app manifest
  robots.ts, sitemap.ts
  icon.svg, favicon.ico, apple-icon.png, opengraph-image.png
components/
  downloader.tsx          Link form, states and file saving
  mascot.tsx              Heart mascot with idle, loading, success and error moods
lib/
  instagram.ts            Link validation, shared by browser and server
  errors.ts               Error codes and messages
  mascot-art.ts           Mascot shapes and colors
  site.ts                 Site URL, title and description
public/icons/             192px, 512px and maskable 512px PNG icons
scripts/generate-icons.ts Builds every icon from lib/mascot-art.ts
```

If you change the mascot shapes in `lib/mascot-art.ts`, run `npm run icons` and commit the new files.

## Push to GitHub

1. Create an empty repository on GitHub (no README or .gitignore), for example `dildown`.
2. From the project folder:

```bash
git init
git add .
git commit -m "Initial commit"
git branch -M main
git remote add origin https://github.com/YOUR-USERNAME/dildown.git
git push -u origin main
```

If you use the GitHub CLI, `gh repo create dildown --private --source=. --push` does the same in one step.

## Deploy to Vercel

1. Sign in at [vercel.com](https://vercel.com) and click **Add New → Project**.
2. Import the GitHub repository. Vercel detects Next.js, so leave the build settings as they are.
3. Under **Environment Variables**, add `APIFY_TOKEN` with your token.
4. Click **Deploy**.

If you add or change `APIFY_TOKEN` later, redeploy so the new value is used.

From the terminal instead:

```bash
npx vercel link
npx vercel env add APIFY_TOKEN production
npx vercel --prod
```

Notes for the Hobby plan:

- The download route sets `maxDuration = 60`. The API call has a 45-second timeout, and the video stream is stopped just before the 60-second limit.
- Streamed responses aren't subject to Vercel's 4.5 MB response body limit, but the duration limit still applies. Very long videos on a slow connection can hit it.
- Each download goes through your function, so video size counts toward your project's data transfer usage.
- Canonical and Open Graph URLs use the production domain Vercel provides (`VERCEL_PROJECT_PRODUCTION_URL`). Locally they point to `http://localhost:3000`.

## Rate limiting with Vercel WAF

Don't use in-memory rate limiting here. Serverless instances start and stop all the time and don't share memory, so an in-memory counter resets often and differs between instances. Use a Vercel WAF rule instead. It runs before your function, so blocked requests don't use function time or Apify credits.

1. Open your project on Vercel and click **Firewall** in the sidebar.
2. Click **Configure** (top right), then **+ New Rule**.
3. Name it, for example `Limit downloads`.
4. Under **If**, add the condition **Request Path** · **Equals** · `/api/download`.
5. Under **Then**, choose **Rate Limit**. The first time, review the pricing dialog and click **Continue**.
6. Set:
   - **Algorithm:** Fixed Window
   - **Time Window:** 60 seconds
   - **Request Limit:** 10 (or whatever suits your traffic)
   - **Key:** IP
   - **Follow-up action:** Too Many Requests (429)
7. Click **Save Rule**, then **Review Changes** and **Publish**. Nothing is enforced until you publish.

The page already handles a WAF 429: it shows "Too many downloads right now. Wait a minute and try again."

To test the rule without blocking anyone, set the follow-up action to **Log** first. Check the Firewall overview for a few days, then switch it to 429.

Hobby plan limits for WAF rate limiting, per Vercel's docs as of November 2026: one rate-limit rule per project (it counts toward the three custom rules), fixed window only, IP or JA4 digest keys, windows from 10 seconds to 10 minutes, and 1,000,000 allowed requests included. Check [Vercel's rate limiting docs](https://vercel.com/docs/vercel-firewall/vercel-waf/rate-limiting) for current limits.

## Legal

Only download videos you own or have permission to use. DilDown doesn't store videos. Each one is streamed straight from the source to your browser.
