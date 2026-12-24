// AI helpers. Inside claude.ai the page asks Claude directly (no key needed).
// On a normal website it calls VITE_AI_URL, a small server function that keeps the AI key secret
// (see server/ai-worker.js). With neither, AI buttons stay hidden.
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

export async function aiAvailable() {
  if (await claudeUse('sample')) return 'claude';
  return AI_URL ? 'server' : null;
}

const blobToBase64 = (b) => new Promise((res, rej) => { const r = new FileReader(); r.onload = () => res(String(r.result).split(',')[1]); r.onerror = rej; r.readAsDataURL(b); });
export async function dataUrlToBlob(url) { return (await fetch(url)).blob(); }

// Ask for JSON back. prompt says what to return; images are Blobs.
export async function askJson(prompt, { images = [] } = {}) {
  const s = await claudeUse('sample');
  if (s) return s.json(prompt, images.length ? { images } : {});
  if (!AI_URL) throw new Error('no-ai');
  const r = await fetch(AI_URL, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ prompt, json: true, images: await Promise.all(images.map(async (b) => ({ type: b.type || 'image/jpeg', data: await blobToBase64(b) }))) }) });
  if (!r.ok) throw new Error('ai-failed');
  return (await r.json()).value;
}

export async function askText(prompt, { onText } = {}) {
  const s = await claudeUse('sample');
  if (s) return (await s(prompt, onText ? { onText } : {})).text;
  if (!AI_URL) throw new Error('no-ai');
  const r = await fetch(AI_URL, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ prompt }) });
  if (!r.ok) throw new Error('ai-failed');
  return (await r.json()).text;
}
