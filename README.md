# LinkHygiene — Next.js (SEO-Friendly SSR) + Vercel

## Quick Deploy Steps
1. **Configure Google AdSense (Optional):**
   - Add your `ca-pub-XXXXXXXXXXXXXXXX` ID to `ADSENSE_PUBLISHER_ID` in `app/layout.js` and `ADSENSE_CONFIG` in `components/LinkHygieneApp.jsx` (`enabled: true` + `slotId`s).
   - Update `public/ads.txt` with your `pub-XXXXXXXXXXXXXXXX` ID.
2. **Push to GitHub:**
   Upload all files in this folder to the root of your GitHub repository.
3. **Import to Vercel:**
   - Vercel auto-detects **Next.js**.
   - Add `ANTHROPIC_API_KEY` in **Project Settings -> Environment Variables** for live AI crawling.
   - Optionally set `NEXT_PUBLIC_SITE_URL` (e.g. `https://yourdomain.com`) for `sitemap.xml`.
