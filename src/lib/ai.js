// Runs the AI jobs listed in ai-tasks.js. On the website they go to VITE_AI_URL, a small server that keeps the AI key
// secret (server/worker.js), so nobody who opens the app needs a key. Inside claude.ai the page asks Claude directly.
// Without either, or before the key is set, the AI buttons stay hidden.
import { TASKS, SYSTEM } from './ai-tasks.js';
import { practice } from './practice.js';
import { practiceAnswer } from '../tour/answers.js';

const caps = {};
export function claudeUse(name) {
  if (!caps[name]) {
    caps[name] = (async () => {
      try { if (typeof window === 'undefined' || !window.claude?.use) return null; return (await window.claude.use(name)) || null; } catch { return null; }
    })();
  }
  return caps[name];
}

const AI_URL = import.meta.env?.VITE_AI_URL || '';
const AGAIN = 60_000; // how long a "no" is remembered before asking again

class AiError extends Error { constructor(code) { super(code); this.code = code; } }
const withTimeout = (ms) => { const c = new AbortController(); setTimeout(() => c.abort(), ms); return c.signal; };

let mode = null, asked = null, askedAt = 0;
export const aiNow = () => mode; // the last known answer, so buttons don't blink when moving between pages
// 'claude', 'server' or null when AI can't be used right now.
export function aiAvailable() {
  if (!asked || (!mode && Date.now() - askedAt > AGAIN)) {
    askedAt = Date.now();
    asked = (async () => {
      if (await claudeUse('sample')) return (mode = 'claude');
      if (!AI_URL) return (mode = null);
      try { mode = (await (await fetch(AI_URL, { signal: withTimeout(15_000) })).json()).ready ? 'server' : null; } catch { mode = null; }
      return mode;
    })();
  }
  return asked;
}

const blobToBase64 = (b) => new Promise((res, rej) => { const r = new FileReader(); r.onload = () => res(String(r.result).split(',')[1]); r.onerror = rej; r.readAsDataURL(b); });

// image is a photo as a data URL.
export async function runAi(name, input, image) {
  if (practice.on) return practiceAnswer(name, input);
  const task = TASKS[name];
  const blob = image ? await (await fetch(image)).blob() : null;
  const s = await claudeUse('sample');
  if (s) {
    const prompt = `${SYSTEM}\n\n${task.prompt(input)}\n\nReply with JSON only, matching this JSON Schema:\n${JSON.stringify(task.schema)}`;
    const value = task.clean(await s.json(prompt, blob ? { images: [blob] } : {}), input);
    if (!value) throw new AiError('failed');
    return value;
  }
  if (!AI_URL) throw new AiError('key');
  let r;
  try {
    r = await fetch(AI_URL, { method: 'POST', signal: withTimeout(130_000), headers: { 'content-type': 'application/json' }, body: JSON.stringify({ task: name, input: { ...input, ...(blob ? { image: { type: blob.type, data: await blobToBase64(blob) } } : {}) } }) });
  } catch { throw new AiError(navigator.onLine === false ? 'offline' : 'failed'); }
  const out = await r.json().catch(() => null);
  if (!r.ok || !out?.value) throw new AiError(out?.error || 'failed');
  return out.value;
}
