// Runs a lesson on the real screens: outlines one thing at a time, says what it is for, and waits for the person to do it.
import { createContext, useCallback, useContext, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { X, Volume2, VolumeX, ArrowLeft, ArrowRight, CircleCheck, Pointer, Play } from 'lucide-react';
import { useStore } from '../data/store.jsx';
import { useI18n } from '../lib/i18n.jsx';
import { LESSONS, ROLE_USER, lesson as getLesson, roleOf } from './lessons.js';
import { find, ready, onScreen } from './find.js';

// ---------- What each person has finished, kept apart from the sample data so the daily rebuild doesn't clear it ----------
const KEY = 'visit-claim-learn-v1';
const read = () => { try { return JSON.parse(localStorage.getItem(KEY)) || {}; } catch { return {}; } };
const Ctx = createContext(null);
export const useTour = () => useContext(Ctx);

// The voice is English only; in Chinese the lessons are read on screen.
// Bump when the voice files are made again, so phones don't keep old ones.
const VOICE = 2;
const clip = (id, k) => `./tutor/en/${id}-${k + 1}.mp3?v=${VOICE}`;

export function TourProvider({ children }) {
  const { actions } = useStore();
  const nav = useNavigate();
  const [at, setAt] = useState(null); // { id, k }; k === -1 is the opening card, k === steps.length means finished
  const [saved, setSaved] = useState(read);
  const audio = useRef(null);
  const keep = useCallback((patch) => setSaved((s) => { const n = { ...s, ...patch(s) }; try { localStorage.setItem(KEY, JSON.stringify(n)); } catch { /* private window */ } return n; }), []);

  const value = useMemo(() => ({
    at, saved, audio,
    voice: saved.voice !== false,
    setVoice: (on) => keep(() => ({ voice: on })),
    setStarted: (role) => keep((s) => ({ started: { ...s.started, [role]: true } })),
    hideCard: () => keep(() => ({ hidden: true })),
    // intro false goes straight to the first step, for when the last lesson's end card already introduced it.
    start: (id, intro = true) => {
      // One audio element, first played inside this tap, so phones allow the later steps to speak too.
      audio.current ||= new Audio();
      const l = getLesson(id);
      actions.startPractice(ROLE_USER[roleOf(id)], l);
      actions.closeToast();
      setAt({ id, k: intro ? -1 : 0, intro, run: Date.now() });
    },
    next: () => setAt((a) => {
      if (!a) return a;
      const k = a.k + 1;
      if (k === getLesson(a.id).steps.length) setTimeout(() => keep((s) => ({ done: { ...s.done, [a.id]: true } })));
      return { ...a, k };
    }),
    back: () => setAt((a) => (a ? { ...a, k: a.k - 1 } : a)),
    stop: (to) => {
      audio.current?.pause();
      setAt((a) => { if (a) setTimeout(() => { nav(typeof to === 'string' ? to : `/learn/${roleOf(a.id)}`); actions.closeToast(); actions.endPractice(); }); return null; });
    },
  }), [at, saved, actions, nav, keep]);
  return <Ctx.Provider value={value}>{children}{at && <Tour key={at.id + at.run} />}</Ctx.Provider>;
}

// Types into a field the way a person would, so the form notices.
function fill(el, text) {
  const proto = el.tagName === 'TEXTAREA' ? HTMLTextAreaElement : HTMLInputElement;
  Object.getOwnPropertyDescriptor(proto.prototype, 'value').set.call(el, text);
  el.dispatchEvent(new Event('input', { bubbles: true }));
}
const GAP = 8;
const union = (els) => {
  const rs = els.map((e) => e.getBoundingClientRect());
  const l = Math.min(...rs.map((r) => r.left)), t = Math.min(...rs.map((r) => r.top)), r = Math.max(...rs.map((x) => x.right)), b = Math.max(...rs.map((x) => x.bottom));
  return { l: Math.max(4, l - GAP), t: Math.max(4, t - GAP), r: Math.min(innerWidth - 4, r + GAP), b: Math.min(innerHeight - 4, b + GAP) };
};

function Tour() {
  const { at, next, back, stop, start, voice, setVoice, audio } = useTour();
  const { state, actions } = useStore();
  const L = useI18n();
  const { t } = L;
  const nav = useNavigate();
  const l = getLesson(at.id);
  const step = l.steps[at.k];
  const all = LESSONS[roleOf(l.id)];
  const no = all.indexOf(l) + 1;
  const following = all[no];
  const say = (pair) => pair[L.zh ? 1 : 0];
  const [hole, setHole] = useState(null);
  const [lost, setLost] = useState(false); // nothing to point at, so just explain
  const [typed, setTyped] = useState(false);
  const [nudge, setNudge] = useState(0); // counts taps on something that is only being shown
  const els = useRef([]);
  const bubble = useRef(null);
  const [pos, setPos] = useState({ top: 80, left: 12 });
  const now = useRef(state); now.current = state;

  // Open the page this step happens on. The opening card already opens the first one behind it.
  useEffect(() => { const go = at.k === 0 && at.intro ? null : l.steps[Math.max(at.k, 0)]?.go; if (go) nav(typeof go === 'function' ? go(now.current) : go); }, [at.k]); // eslint-disable-line react-hooks/exhaustive-deps

  // Keep looking for the thing to point at, and follow it when the page moves.
  useEffect(() => {
    els.current = []; setHole(null); setLost(false); setTyped(false); setNudge(0);
    if (!step) return;
    let raf, shown = false, last = '', before = '';
    const since = Date.now();
    const tick = () => {
      raf = requestAnimationFrame(tick);
      if (!els.current.length || !els.current.every((e) => e.isConnected && onScreen(e))) els.current = Date.now() - since > 120 && ready(t, step.wait) ? find(t, step.at) : [];
      if (!els.current.length) { if (Date.now() - since > 5000) setLost(true); if (last) { last = ''; setHole(null); } return; }
      if (!shown) {
        shown = true; setLost(false); before = els.current[0].value || '';
        const r = union(els.current);
        const el = els.current[0];
        el.scrollIntoView({ block: r.b - r.t > innerHeight * 0.45 ? 'start' : 'center' });
        if (r.b - r.t > innerHeight * 0.45 && !el.closest('.sheet')) window.scrollBy(0, -20);
      }
      const r = union(els.current); const s = [r.l, r.t, r.r, r.b].map(Math.round).join();
      if (s !== last) { last = s; setHole(r); }
      if (step.do === 'type') setTyped(!!els.current[0].value?.trim() && els.current[0].value !== before);
    };
    tick();
    return () => cancelAnimationFrame(raf);
  }, [at.k, L.lang]); // eslint-disable-line react-hooks/exhaustive-deps

  // A tap on the outlined thing moves on, once the app has reacted to it.
  useEffect(() => {
    if (step?.do !== 'tap') return;
    let done = false;
    const on = (e) => { if (!done && els.current[0]?.contains(e.target)) { done = true; setTimeout(next, 60); } };
    document.addEventListener('click', on, true);
    return () => document.removeEventListener('click', on, true);
  }, [at.k]); // eslint-disable-line react-hooks/exhaustive-deps

  // Speak the step.
  useEffect(() => {
    const a = audio.current;
    if (!a) return;
    a.pause();
    if (!step || !voice || L.zh) return;
    a.src = clip(l.id, at.k);
    a.play().catch(() => { /* blocked or missing: the words are on screen */ });
    if (at.k + 1 < l.steps.length) fetch(clip(l.id, at.k + 1)).catch(() => {});
    return () => a.pause();
  }, [at.k, voice, L.lang]); // eslint-disable-line react-hooks/exhaustive-deps

  // Put the words next to the outlined thing without covering it, where there is room.
  useLayoutEffect(() => {
    const b = bubble.current;
    if (!b) return;
    const vh = window.visualViewport?.height || innerHeight, h = b.offsetHeight, w = b.offsetWidth;
    let top = (vh - h) / 2, left = (innerWidth - w) / 2;
    if (hole) {
      left = Math.min(Math.max(12, (hole.l + hole.r) / 2 - w / 2), innerWidth - w - 12);
      if (vh - hole.b >= h + 24) top = hole.b + 12;
      else if (hole.t >= h + 24) top = hole.t - h - 12;
      else if (innerWidth - hole.r >= w + 24) { top = Math.max(12, Math.min(hole.t, vh - h - 12)); left = hole.r + 12; }
      else if (hole.l >= w + 24) { top = Math.max(12, Math.min(hole.t, vh - h - 12)); left = hole.l - w - 12; }
      else top = vh - h - 12;
    }
    setPos({ top: Math.round(top), left: Math.round(left) });
  }, [hole, at.k, lost, typed, nudge, L.lang]);

  const count = <span className="tiny semi" style={{ color: 'var(--teal)' }}>{t('Lesson {a} of {b}', { a: no, b: all.length })}</span>;
  if (at.k < 0) {
    return (
      <div className="lesson"><div className="lesson-dim" />
        <div className="lesson-card center" role="dialog" aria-label={t(l.title)}>
          {count}
          <h2>{t(l.title)}</h2>
          <p>{say(l.goal)}</p>
          <p className="small muted">{L.n(l.steps.length, 'step')} · {t('Practice only, so nothing you tap is saved.')}</p>
          <button className="btn primary block" autoFocus onClick={next}><Play size={18} /> {t('Start')}</button>
          <button className="btn block" onClick={stop}>{t('All lessons')}</button>
        </div>
      </div>
    );
  }
  if (!step) {
    return (
      <div className="lesson"><div className="lesson-dim" />
        <div className="lesson-card center" role="dialog" aria-label={t('Lesson finished')}>
          <CircleCheck size={44} style={{ color: 'var(--teal)' }} />
          <h2>{t(following ? 'Lesson {a} done' : 'You know the app now', { a: no })}</h2>
          <div className="steps" role="img" aria-label={t('Lesson {a} of {b}', { a: no, b: all.length })}>{all.map((x, k) => <i key={x.id} className={k < no ? 'on' : ''} />)}</div>
          {following ? <div className="next-up"><span className="tiny semi muted">{t('Next')}</span><b>{t(following.title)}</b><span className="small muted">{say(following.goal)}</span></div>
            : <p className="muted">{t('That was practice. Your own visits and claims have not changed.')}</p>}
          <button className="btn primary block" autoFocus onClick={() => (following ? start(following.id, false) : stop('/'))}>{following ? t('Start lesson {a}', { a: no + 1 }) : t('Open the app')} <ArrowRight size={18} /></button>
          <button className="btn block" onClick={stop}>{t('All lessons')}</button>
        </div>
      </div>
    );
  }
  // Going back only makes sense when nothing has been tapped or typed since.
  const canBack = at.k > 0 && !step.go && l.steps[at.k - 1].do === 'see';
  const forward = () => { actions.closeToast(); next(); };
  const turn = lost ? null : step.do === 'tap' ? 'Your turn: tap the glowing part.' : step.do === 'type' && !typed ? 'Your turn: type in the box.' : null;
  const show = () => { const el = els.current[0]; if (!el) return; if (step.do === 'type') { fill(el, step.val[L.zh ? 1 : 0]); } else el.click(); };
  const h = hole;
  return (
    <div className="lesson">
      {h ? <>
        <div className={'lesson-hole' + (step.do === 'tap' ? ' tap' : '')} style={{ left: h.l, top: h.t, width: h.r - h.l, height: h.b - h.t }} />
        {/* Everything except the outlined thing is out of reach during a step. */}
        <div className="lesson-block" style={{ inset: `0 0 auto 0`, height: h.t }} />
        <div className="lesson-block" style={{ inset: `${h.b}px 0 0 0` }} />
        <div className="lesson-block" style={{ top: h.t, height: h.b - h.t, left: 0, width: h.l }} />
        <div className="lesson-block" style={{ top: h.t, height: h.b - h.t, left: h.r, right: 0 }} />
        {step.do === 'see' && <div className="lesson-block" onClick={() => setNudge(nudge + 1)} style={{ left: h.l, top: h.t, width: h.r - h.l, height: h.b - h.t }} />}
      </> : <div className="lesson-dim" />}
      <div ref={bubble} className="lesson-card" role="dialog" aria-label={t(l.title)} style={pos}>
        <div className="row between">
          <span className="tiny semi" style={{ color: 'var(--teal)' }}>{t('Step {a} of {b}', { a: at.k + 1, b: l.steps.length })}</span>
          <span className="row" style={{ gap: 2 }}>
            {!L.zh && <button className="lesson-i" aria-pressed={voice} aria-label={t(voice ? 'Turn voice off' : 'Turn voice on')} onClick={() => setVoice(!voice)}>{voice ? <Volume2 size={18} /> : <VolumeX size={18} />}</button>}
            <button className="lesson-i" aria-label={t('Leave lesson')} onClick={stop}><X size={18} /></button>
          </span>
        </div>
        <div className="steps" aria-hidden="true">{l.steps.map((_, k) => <i key={k} className={k <= at.k ? 'on' : ''} />)}</div>
        <p aria-live="polite">{say(step.say)}</p>
        {turn && <div className="turn"><Pointer size={15} /> {t(turn)}</div>}
        {nudge > 0 && <div className="turn">{t('Just look at this one, then tap Continue.')}</div>}
        <div className="row between">
          {canBack ? <button className="btn sm" onClick={back}><ArrowLeft size={15} /> {t('Back')}</button> : <span />}
          <span className="row" style={{ gap: 8 }}>
            {!lost && step.do === 'tap' && <button className="btn sm" disabled={!h} onClick={show}><Pointer size={15} /> {t('Do it for me')}</button>}
            {!lost && step.do === 'type' && !typed && <button className="btn sm" disabled={!h} onClick={show}>{t('Use an example')}</button>}
            {(lost || step.do === 'see' || (step.do === 'type' && typed)) && <button key={nudge} className={'btn sm primary' + (nudge ? ' nudge' : '')} onClick={forward}>{t(at.k + 1 === l.steps.length ? 'Finish' : 'Continue')} <ArrowRight size={15} /></button>}
          </span>
        </div>
      </div>
    </div>
  );
}
