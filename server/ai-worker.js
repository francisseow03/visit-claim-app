// Small server function that lets the app use AI without putting a key in the app.
// Deploy as a Cloudflare Worker (free plan). The key is set as a secret with
//   npx wrangler secret put ANTHROPIC_API_KEY
// and never appears in the app, the repo or the browser.
// Set ALLOWED_ORIGIN to the app's address (for example https://youruser.github.io).
import Anthropic from '@anthropic-ai/sdk';

const MAX_PROMPT = 12000; // characters
const MAX_IMAGES = 2;

export default {
  async fetch(req, env) {
    const cors = { 'Access-Control-Allow-Origin': env.ALLOWED_ORIGIN, 'Access-Control-Allow-Headers': 'content-type', 'Access-Control-Allow-Methods': 'POST' };
    if (req.method === 'OPTIONS') return new Response(null, { headers: cors });
    if (req.method !== 'POST' || req.headers.get('origin') !== env.ALLOWED_ORIGIN) return new Response('Not allowed', { status: 403 });

    let body;
    try { body = await req.json(); } catch { return new Response('Bad request', { status: 400, headers: cors }); }
    const prompt = String(body.prompt || '').slice(0, MAX_PROMPT);
    const images = (Array.isArray(body.images) ? body.images : []).slice(0, MAX_IMAGES)
      .filter((i) => ['image/jpeg', 'image/png', 'image/webp'].includes(i.type) && typeof i.data === 'string')
      .map((i) => ({ type: 'image', source: { type: 'base64', media_type: i.type, data: i.data } }));
    if (!prompt) return new Response('Bad request', { status: 400, headers: cors });

    const client = new Anthropic({ apiKey: env.ANTHROPIC_API_KEY });
    try {
      const msg = await client.beta.messages.create({
        model: 'claude-opus-5-6',
        max_tokens: 4000,
        output_config: { effort: 'low' },
        betas: ['server-side-fallback-2026-07-01'],
        fallbacks: 'default',
        messages: [{ role: 'user', content: [...images, { type: 'text', text: prompt }] }],
      });
      if (msg.stop_reason === 'refusal') return Response.json({ error: 'refused' }, { status: 422, headers: cors });
      const text = msg.content.filter((b) => b.type === 'text').map((b) => b.text).join('');
      if (!body.json) return Response.json({ text }, { headers: cors });
      const m = text.match(/\{[\s\S]*\}/);
      return Response.json({ value: m ? JSON.parse(m[0]) : null }, { headers: cors });
    } catch (e) {
      const status = e instanceof Anthropic.RateLimitError ? 429 : 502;
      return Response.json({ error: 'ai-failed' }, { status, headers: cors });
    }
  },
};
