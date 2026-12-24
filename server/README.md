# The AI server

A small Cloudflare Worker that holds one Claude API key, so everyone who opens the app can use AI without a key of their own. The key is a Cloudflare secret. It is never in the app, this repo or anyone's browser.

It is live at https://visit-claim-ai.chess-path.workers.dev. Opening that address shows whether it is ready:

- `{"ready":true,"key":"ok"}`: the AI buttons show in the app.
- `"key":"missing"`: no key has been added yet. The AI buttons stay hidden.
- `"key":"refused"`: Claude doesn't accept the key. Add a new one.

## Add or change the key

Run this, then paste the key when it asks. Nothing needs publishing again.

```
npx wrangler secret put ANTHROPIC_API_KEY --name visit-claim-ai
```

Or in the Cloudflare dashboard: Workers & Pages, visit-claim-ai, Settings, Variables and Secrets, add a **Secret** named `ANTHROPIC_API_KEY`.

To turn AI off for everyone: `npx wrangler secret delete ANTHROPIC_API_KEY --name visit-claim-ai`.

## What protects the key

- It only runs the jobs listed in `src/lib/ai-tasks.js`. Free prompts are refused.
- It only answers the addresses in `ALLOWED_ORIGIN`. This stops other websites, but not someone who copies the app's requests with their own tools, so the limits below matter.
- `DAILY_LIMIT_USD` stops AI for everyone once that much is spent in a day (Malaysian time). Requests already running can go slightly over.
- `PER_PERSON_PER_HOUR` limits each internet address. People on the same office Wi-Fi share one.
- Set a monthly spend limit for the key in the Claude Console as well.

Change the limits in `wrangler.toml`, then publish with `npm install` and `npx wrangler deploy` in this folder. Publish again after changing `ai-tasks.js` too, because the server has its own copy.

It uses Claude Opus 5.6, which needs the API account's standard 30-day data retention. If a safety check wrongly stops a request, Claude's own fallback model answers it instead (`fallbacks: 'default'`).
