// Small server that lets everyone who opens the app use AI without a key of their own.
// It runs on Cloudflare (free plan) and keeps the Claude API key as a secret, so the key never reaches the app or a browser.
// It only runs the jobs in src/lib/ai-tasks.js, and stops for the day at DAILY_LIMIT_USD. Setup: server/README.md.
import { DurableObject } from 'cloudflare:workers';
import Anthropic from '@anthropic-ai/sdk';
import { TASKS, SYSTEM } from '../src/lib/ai-tasks.js';

const MODEL = 'claude-opus-5-6';
const PRICE = { input: 4, cacheRead: 0.2, cacheWrite: 5, output: 20 }; // USD per million tokens
const MAX_BODY = 4_000_000; // characters; a receipt photo is well under 1 MB
const HOUR = 3600_000;

const costOf = (u = {}) => ((u.input_tokens || 0) * PRICE.input + (u.cache_read_input_tokens || 0) * PRICE.cacheRead + (u.cache_creation_input_tokens || 0) * PRICE.cacheWrite + (u.output_tokens || 0) * PRICE.output) / 1e6;
const numberOr = (x, d) => { const n = Number(x); return Number.isFinite(n) && n > 0 ? n : d; };

// One shared counter for everybody: today's spending, and requests per person in the past hour.
// Addresses are only kept in memory, never saved.
export class Usage extends DurableObject {
  people = new Map();

  async start(person, dailyUsd, perHour) {
    if ((await this.today()).usd >= dailyUsd) return 'limit';
    const now = Date.now();
    const recent = (this.people.get(person) || []).filter((t) => now - t < HOUR);
    if (recent.length >= perHour) return 'busy';
    this.people.set(person, [...recent, now]);
    if (this.people.size > 2000) for (const [k, v] of this.people) if (now - v[v.length - 1] > HOUR) this.people.delete(k);
    return 'ok';
  }
  // The day follows Malaysian time.
  async today() {
    const day = new Date(Date.now() + 8 * HOUR).toISOString().slice(0, 10);
    const x = await this.ctx.storage.get('today');
    return x?.day === day ? x : { day, usd: 0, calls: 0 };
  }
  async add(usd) {
    const x = await this.today();
    await this.ctx.storage.put('today', { day: x.day, usd: x.usd + usd, calls: x.calls + 1 });
  }
}

// Spaces or line breaks picked up while pasting the key are ignored.
const keyOf = (env) => String(env.ANTHROPIC_API_KEY || '').trim();
const usageOf = (env) => env.USAGE.get(env.USAGE.idFromName('all'));
const clientFor = (env, timeout = 60_000) => new Anthropic({ apiKey: keyOf(env), timeout, maxRetries: 1, ...(env.ANTHROPIC_BASE_URL ? { baseURL: env.ANTHROPIC_BASE_URL } : {}) });

// Checks the key with a free request, and remembers the answer for a while.
let checked = { key: null, state: null, until: 0 };
async function keyState(env) {
  const key = keyOf(env);
  if (!key) return 'missing';
  if (checked.key === key && Date.now() < checked.until) return checked.state;
  let state = 'ok';
  try { await clientFor(env, 8000).models.retrieve(MODEL); } catch (e) {
    // Only a clear "no" counts. If Claude can't be reached just now, the buttons stay and the next request says so.
    if (e instanceof Anthropic.AuthenticationError || e instanceof Anthropic.PermissionDeniedError || e instanceof Anthropic.NotFoundError) state = 'refused';
  }
  checked = { key, state, until: Date.now() + (state === 'ok' ? HOUR : 20_000) };
  return state;
}

// The app's own errors: limit (today's spending limit), busy (try again soon), key (the owner has to look at the key), refused, bad, failed.
class Fail extends Error { constructor(code, status) { super(code); this.code = code; this.status = status; } }

async function run(env, person, body) {
  const task = Object.hasOwn(TASKS, body?.task || '') ? TASKS[body.task] : null;
  const input = body?.input;
  if (!task || !input || typeof input !== 'object') throw new Fail('bad', 400);
  let content;
  try { content = [{ type: 'text', text: task.prompt(input) }]; } catch { throw new Fail('bad', 400); }
  if (task.image) {
    const { type, data } = input.image || {};
    if (!['image/jpeg', 'image/png', 'image/webp'].includes(type) || typeof data !== 'string' || !/^[A-Za-z0-9+/]+=*$/.test(data)) throw new Fail('bad', 400);
    content.unshift({ type: 'image', source: { type: 'base64', media_type: type, data } });
  }
  if (!keyOf(env)) throw new Fail('key', 503);

  const usage = usageOf(env);
  const gate = await usage.start(person, numberOr(env.DAILY_LIMIT_USD, 3), numberOr(env.PER_PERSON_PER_HOUR, 60));
  if (gate !== 'ok') throw new Fail(gate, 429);

  let msg;
  try {
    msg = await clientFor(env).beta.messages.create({
      model: MODEL,
      max_tokens: task.maxTokens,
      system: SYSTEM,
      output_config: { effort: task.effort, format: { type: 'json_schema', schema: task.schema } },
      betas: ['server-side-fallback-2026-07-01'],
      fallbacks: 'default',
      messages: [{ role: 'user', content }],
    });
  } catch (e) {
    console.error('claude', e?.status, e?.type, e?.message?.slice(0, 200));
    if (e instanceof Anthropic.AuthenticationError || e instanceof Anthropic.PermissionDeniedError) { checked.until = 0; throw new Fail('key', 503); }
    if (e instanceof Anthropic.RateLimitError) throw new Fail('busy', 429);
    if (e instanceof Anthropic.APIConnectionError) throw new Fail('busy', 503);
    if (e instanceof Anthropic.APIError && (e.type === 'billing_error' || e.status === 402 || /credit balance/i.test(e.message))) throw new Fail('key', 503);
    if (e instanceof Anthropic.APIError && e.status >= 500) throw new Fail('busy', 503);
    throw new Fail('failed', 502);
  }
  await usage.add(costOf(msg.usage));
  if (msg.stop_reason === 'refusal') throw new Fail('refused', 422);
  if (msg.stop_reason !== 'end_turn') throw new Fail('failed', 502);
  let value = null;
  try { value = task.clean(JSON.parse(msg.content.filter((b) => b.type === 'text').at(-1).text), input); } catch { /* not usable */ }
  if (!value) throw new Fail('failed', 502);
  return value;
}

export default {
  async fetch(req, env) {
    const origin = req.headers.get('origin') || '';
    const allowed = String(env.ALLOWED_ORIGIN || '').split(',').map((s) => s.trim()).filter(Boolean);
    const cors = { 'Access-Control-Allow-Origin': allowed.includes(origin) ? origin : allowed[0] || 'null', 'Access-Control-Allow-Headers': 'content-type', 'Access-Control-Allow-Methods': 'GET, POST', 'Access-Control-Max-Age': '86400', Vary: 'Origin', 'Cache-Control': 'no-store' };
    const reply = (data, status = 200) => Response.json(data, { status, headers: cors });
    if (req.method === 'OPTIONS') return new Response(null, { status: 204, headers: cors });
    // Opening the address shows whether the key works, and nothing else.
    if (req.method === 'GET') { const key = await keyState(env); return reply({ ready: key === 'ok', key }); }
    if (req.method !== 'POST' || !allowed.includes(origin)) return reply({ error: 'bad' }, 403);
    try {
      if (Number(req.headers.get('content-length')) > MAX_BODY) throw new Fail('bad', 413);
      const text = await req.text();
      if (text.length > MAX_BODY) throw new Fail('bad', 413);
      let body;
      try { body = JSON.parse(text); } catch { throw new Fail('bad', 400); }
      return reply({ value: await run(env, req.headers.get('cf-connecting-ip') || 'unknown', body) });
    } catch (e) {
      if (!(e instanceof Fail)) console.error('server', e?.message);
      return reply({ error: e instanceof Fail ? e.code : 'failed' }, e instanceof Fail ? e.status : 500);
    }
  },
};
