import { useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { Sparkles, Mic, Square, Check, X, ChevronRight, Languages, Send } from 'lucide-react';
import { aiAvailable, aiNow, claudeUse, runAi } from '../lib/ai.js';
import { useI18n } from '../lib/i18n.jsx';
import { practice } from '../lib/practice.js';
import { todayIso } from '../lib/dates.js';
import { useStore, customer as getCustomer } from '../data/store.jsx';
import { weekFacts, teamFacts, voiceNotes, customerFacts, customerStamp } from '../data/ai-facts.js';
import { Pill } from './ui.jsx';

// 'claude', 'server' or null. Everything AI stays hidden while it is null.
export function useAI() {
  const [mode, setMode] = useState(aiNow);
  useEffect(() => { let on = true; aiAvailable().then((m) => on && setMode(m)); return () => { on = false; }; }, []);
  return practice.on ? (practice.ai ? 'practice' : null) : mode;
}

const ERRORS = {
  limit: "AI has reached today's limit. It works again tomorrow.",
  busy: 'AI is busy. Try again in a minute.', rate_limited: 'AI is busy. Try again in a minute.',
  key: "AI isn't available right now. You can carry on without it.",
  offline: "There's no internet, so AI can't help right now.",
  not_granted: 'AI was not allowed. You can still type it yourself.',
};
// Runs one job at a time and keeps its answer. A newer request replaces an older one that is still running.
export function useTask() {
  const { t } = useI18n();
  const [s, set] = useState({});
  const latest = useRef(0);
  const run = async (name, input, image, extra) => {
    const id = ++latest.current;
    set({ busy: true, extra });
    try {
      const value = await runAi(name, input, image);
      if (id !== latest.current) return null;
      set({ name, value, extra });
      return value;
    } catch (e) {
      if (id === latest.current) set({ err: t(ERRORS[e?.code] || "AI couldn't do that just now. Try again."), extra });
      return null;
    }
  };
  return { ...s, run, clear: () => { latest.current++; set({}); } };
}
export const AiError = ({ children }) => (children ? <span className="small" role="alert" style={{ color: 'var(--red)' }}>{children}</span> : null);

// Voice to text: claude.ai's dictation where available, else the browser's own speech recognition.
export function DictateButton({ onText }) {
  const L = useI18n();
  const [d, setD] = useState(null);
  const [on, setOn] = useState(false);
  const rec = useRef(null);
  const cb = useRef(onText);
  cb.current = onText;
  useEffect(() => {
    let live = true;
    claudeUse('dictation').then((x) => {
      if (!live || !x) return;
      try { x.onFinal(({ text }) => cb.current(text)); x.onState(({ state }) => setOn(state === 'listening')); } catch { /* older runtime */ }
      setD(x);
    });
    return () => { live = false; };
  }, []);
  const SR = typeof window !== 'undefined' && (window.SpeechRecognition || window.webkitSpeechRecognition);
  if (!d && !SR) return null;
  const start = () => {
    if (on) { if (d) d.stop().catch(() => {}); else rec.current?.stop(); setOn(false); return; }
    if (d) {
      d.start().catch(() => setOn(false));
      setOn(true);
      return;
    }
    try {
      const r = new SR(); rec.current = r;
      r.lang = L.zh ? 'zh-CN' : 'en-MY'; r.continuous = true; r.interimResults = false;
      r.onresult = (e) => { for (let i = e.resultIndex; i < e.results.length; i++) if (e.results[i].isFinal) cb.current(e.results[i][0].transcript); };
      r.onend = () => setOn(false); r.onerror = () => setOn(false);
      r.start(); setOn(true);
    } catch { setOn(false); }
  };
  return <button type="button" className={'btn sm' + (on ? ' danger' : '')} onClick={start}>{on ? <><Square size={14} /> {L.t('Stop')}</> : <><Mic size={15} /> {L.t('Speak')}</>}</button>;
}

// Turns rough or spoken notes into a tidy visit report, and suggests the other fields.
export function VisitAssist({ customer, form, onApply }) {
  const L = useI18n();
  const { t } = L;
  const mode = useAI();
  const { busy, value: sug, err, run, clear } = useTask();
  if (!mode) return null;
  return (
    <div className="stack" style={{ gap: 8 }}>
      <button type="button" className="btn sm ai" disabled={busy || form.notes.trim().length < 8} onClick={() => run('tidyNote', { notes: form.notes, customer: customer.name, customerType: form.customerType, lang: L.lang })}><Sparkles size={15} /> {busy ? t('Writing it up…') : t('Tidy up with AI')}</button>
      <AiError>{err}</AiError>
      {sug && (
        <div className="card pad stack ai-card" style={{ gap: 6 }}>
          <span className="tiny semi" style={{ color: 'var(--teal)' }}><Sparkles size={12} /> {t('AI suggestion')}</span>
          <div>{sug.notes}</div>
          <div className="small muted">{t('Purpose of visit')}: {t(sug.purpose)} · {t(sug.customerType === 'potential' ? 'Potential' : 'Existing')}{sug.nextStep ? ` · ${t('Next: {step}', { step: sug.nextStep })}` : ''}{sug.days ? ` · ${t('follow up in {n} days', { n: sug.days })}` : ''}</div>
          <div className="btn-row"><button className="btn sm" onClick={clear}><X size={15} /> {t('Keep mine')}</button><button className="btn sm primary" onClick={() => { onApply(sug); clear(); }}><Check size={15} /> {t('Use this')}</button></div>
        </div>
      )}
    </div>
  );
}

// Salesman: what to know before walking in. Kept until there is something new about the customer.
const briefs = new Map();
export function VisitBrief({ customer }) {
  const { state } = useStore();
  const L = useI18n();
  const { t } = L;
  const mode = useAI();
  const { busy, err, run } = useTask();
  const [, redraw] = useState(0);
  const today = todayIso();
  const key = `${practice.on ? 'practice:' : ''}${L.lang}:${customerStamp(state, customer, today)}`;
  const brief = briefs.get(key);
  if (!mode || (!brief && !state.visits.some((v) => v.customerId === customer.id && v.saved !== false))) return null;
  const go = async () => { const v = await run('visitBrief', { facts: customerFacts(state, customer, today), lang: L.lang }); if (v) { briefs.set(key, v); redraw((x) => x + 1); } };
  if (!brief) return <div className="stack" style={{ gap: 6 }}><button type="button" className="btn ai block" disabled={busy} onClick={go}><Sparkles size={16} /> {busy ? t('Reading past visits…') : t('What to know before you go in')}</button><AiError>{err}</AiError></div>;
  return (
    <div className="card pad stack ai-card" style={{ gap: 8 }}>
      <b className="row" style={{ gap: 6 }}><Sparkles size={16} style={{ color: 'var(--teal)' }} /> {t('Before you go in')}</b>
      {brief.last && <div className="small">{brief.last}</div>}
      {brief.points.length > 0 && <ul className="points small">{brief.points.map((p) => <li key={p}>{p}</li>)}</ul>}
      <span className="tiny muted">{t('Written by AI from past visits and orders.')}</span>
    </div>
  );
}

// A note someone typed, with a translation offered when it isn't in the reader's language.
const CJK = /[\u3400-\u9fff]/;
const MALAY = /\b(dan|yang|tidak|tak|sudah|dah|nak|mahu|untuk|dengan|boleh|harga|minggu|hantar|esok|barang|pelanggan|lambat|belum|kedai|beli|bayar|minta|lagi|sahaja|juga|akan|dia|kami)\b/gi;
function foreign(text, zh) {
  if (zh) return !CJK.test(text) && /[a-z]{3}/i.test(text);
  return CJK.test(text) || new Set((text.match(MALAY) || []).map((w) => w.toLowerCase())).size >= 2;
}
const translations = new Map();
export function NoteText({ text, onlyTranslation }) {
  const { state } = useStore();
  const L = useI18n();
  const { t } = L;
  const mode = useAI();
  const { busy, err, run } = useTask();
  const [, redraw] = useState(0);
  if (!text) return null;
  const shown = t(text); // sample notes already come in both languages
  const key = `${state.lang}:${text}`;
  const done = translations.get(key);
  const offer = mode && !done && shown === text && foreign(text, L.zh);
  const go = async (e) => { e.preventDefault(); e.stopPropagation(); const v = await run('translate', { text, lang: L.lang }); if (v) { translations.set(key, v.text); redraw((x) => x + 1); } };
  return (
    <>
      {!onlyTranslation && <span>{shown}</span>}
      {done && <span className="translated"><Languages size={13} /> {done}</span>}
      {offer && <> <button type="button" className="linkbtn small nowrap" disabled={busy} onClick={go}>{busy ? t('Translating…') : t('Translate')}</button></>}
      {err && <> <AiError>{err}</AiError></>}
    </>
  );
}

// Boss: one place to ask anything about the team, with the usual questions one tap away.
const KIND = { problem: ['red', 'Problem'], request: ['blue', 'Request'], price: ['amber', 'Price'], good: ['green', 'Going well'], other: ['grey', 'Other'] };
export function AskTeam() {
  const { state } = useStore();
  const L = useI18n();
  const { t } = L;
  const mode = useAI();
  const [q, setQ] = useState('');
  const { busy, name, value, err, extra, run } = useTask();
  if (!mode) return null;
  const today = todayIso();
  const lang = L.lang;
  const ask = (question) => run('askTeam', { question, facts: teamFacts(state, today), lang }, null, { title: question });
  const week = () => run('weekSummary', { facts: weekFacts(state, today), lang }, null, { title: t('This week in short') });
  const voice = () => { const { notes, visitIds } = voiceNotes(state, today); run('customerVoice', { notes, lang }, null, { title: t('What customers are saying'), visitIds }); };
  const send = (e) => { e.preventDefault(); if (q.trim().length > 2 && !busy) { ask(q.trim()); setQ(''); } };
  return (
    <div className="card pad stack ai-card">
      <b className="row" style={{ gap: 6 }}><Sparkles size={17} style={{ color: 'var(--teal)' }} /> {t('Ask about your team')}</b>
      <form className="ask" onSubmit={send}>
        <input className="input" value={q} maxLength={400} onChange={(e) => setQ(e.target.value)} placeholder={t('Type your question')} aria-label={t('Your question')} />
        <button className="btn primary" disabled={busy || q.trim().length < 3} aria-label={t('Ask')}><Send size={17} /></button>
      </form>
      <div className="chips">
        <button type="button" className="chip" disabled={busy} onClick={week}>{t('This week in short')}</button>
        <button type="button" className="chip" disabled={busy} onClick={voice}>{t('What customers are saying')}</button>
        {['Who sold the most this month?', 'Which customers have stopped ordering?'].map((x) => <button key={x} type="button" className="chip" disabled={busy} onClick={() => ask(t(x))}>{t(x)}</button>)}
      </div>
      <div aria-live="polite">
        {busy && <div className="small muted">{t('Looking through the records…')}</div>}
        <AiError>{err}</AiError>
        {value && (
          <div className="stack" style={{ gap: 8 }}>
            <b className="small">{extra.title}</b>
            {name === 'askTeam' && <div className="small" style={{ whiteSpace: 'pre-wrap' }}>{value.answer}</div>}
            {name === 'weekSummary' && <ul className="points small">{value.lines.map((x) => <li key={x}>{x}</li>)}</ul>}
            {name === 'customerVoice' && (value.themes.length ? value.themes.map((x) => <Theme key={x.title} x={x} visitIds={extra.visitIds} />) : <div className="small muted">{t('Nothing stands out in the last 30 days.')}</div>)}
            <span className="tiny muted">{t('Written by AI from the records in this app. Check before you act on it.')}</span>
          </div>
        )}
      </div>
    </div>
  );
}

function Theme({ x, visitIds }) {
  const { state } = useStore();
  const L = useI18n();
  const { t, n } = L;
  const [open, setOpen] = useState(false);
  const visits = x.notes.map((k) => state.visits.find((v) => v.id === visitIds[k - 1])).filter(Boolean);
  return (
    <div className="theme">
      <div className="row between" style={{ gap: 8 }}><b className="small">{x.title}</b><Pill tone={KIND[x.kind][0]} nodot>{t(KIND[x.kind][1])}</Pill></div>
      <div className="small">{x.detail}</div>
      {visits.length > 0 && <button type="button" className="linkbtn small" aria-expanded={open} onClick={() => setOpen(!open)}>{open ? t('Hide the visits') : t('From {n}', { n: n(visits.length, 'visit') })}</button>}
      {open && <div className="stack" style={{ gap: 2 }}>{visits.slice(0, 8).map((v) => <Link key={v.id} to={`/b/visit/${v.id}`} className="row between small" style={{ padding: '6px 0' }}><span className="ellipsis">{getCustomer(state, v.customerId)?.name}</span><span className="muted nowrap">{L.fmtDate(v.date)} <ChevronRight size={14} style={{ verticalAlign: -2 }} /></span></Link>)}</div>}
    </div>
  );
}
