# AI server function (optional)

Inside claude.ai the demo asks Claude directly, so it needs no key. On GitHub Pages or Firebase Hosting the app calls this small function instead, which holds the AI key as a secret.

1. `npm create cloudflare@latest visit-claim-ai` (Worker, JavaScript), then put `ai-worker.js` in its `src/` folder as `index.js` and run `npm install @anthropic-ai/sdk`.
2. Set the secret yourself: `npx wrangler secret put ANTHROPIC_API_KEY` (paste the key when it asks; it is not saved in any file).
3. In `wrangler.toml`, add `[vars] ALLOWED_ORIGIN = "https://<your-app-address>"`.
4. `npx wrangler deploy`, then build the app with `VITE_AI_URL=https://<worker-address> npm run build`.

The function only answers requests from the app's own address, limits prompt size and images, and never sends the key to the browser. It uses Claude Opus 5.6, which needs the API account's standard 30-day data retention.

Never put an API key in the app's code, in `.env` files that get committed, or in this repository.
