# Deploy to Vercel — GroceryWise (frontend)

This file documents the minimal steps and recommended Vercel settings to publish the Vite frontend portion of this repository.

Prereqs
- You have pushed the repository to GitHub (done).
- You have a Vercel account and are signed in.

Quick steps (recommended)

1. On Vercel dashboard click **New Project** → **Import Git Repository** → choose `erinj10/grocerywise`.

2. Project settings (important fields)
   - Root Directory: leave empty (we build from repo root)
   - Framework Preset: Vite (should be auto-detected)
   - Install Command: npm install
   - Build Command: npm run build
   - Output Directory: dist

3. Environment variables (if your frontend needs any at build time or runtime)
   - Example runtime API base URL: API_URL = https://api.yourdomain.com
   - You can add variables in Vercel Dashboard → Project Settings → Environment Variables.

4. Deploy: click **Deploy**. Vercel will build the project and provide a production URL (eg. https://grocerywise.vercel.app).

Notes & tips
- After the Vercel deployment is live, copy the Vercel production URL and set `CLIENT_URL` on your backend host (Render/other) to that URL so the server's CORS check allows requests from the frontend.
- If you later decide to host the API under the same domain, consider custom domains and DNS configuration (point the root domain to Vercel and API subdomain to your backend host).
- For single-page routing to work, Vercel will serve your `index.html` by default. No extra rewrite is strictly necessary for a default Vite app.

Troubleshooting
- Build fails on Vercel: check the Project > Deploy logs. Ensure Node and npm versions are compatible. You can set the Node version in `package.json` or Vercel settings.
- Missing env vars: Vercel build or runtime may require variables; add them in Project Settings → Environment Variables.

After this step
- Deploy the backend (Render recommended). When the backend URL is available, set `API_URL` in Vercel environment variables to point to the backend, then trigger a redeploy to pick up runtime variables if needed.

If you want, I can also add a `vercel.json` to the repo to customize rewrites or the build step — tell me and I'll add it.
