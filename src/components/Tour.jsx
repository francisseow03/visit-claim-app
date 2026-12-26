// Guided tour: lights up one real button or card at a time and explains it.
// It starts the first time each role opens the app, and again from Settings → Show me around.
import { useCallback, useEffect, useRef, useState } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import { useMe } from '../data/store.jsx';
import { useI18n } from '../lib/i18n.jsx';
import { TOURS } from '../lib/tour-steps.js';

const seenKey = (role) => `visit-claim-tour-seen-${role}`;
const wasSeen = (role) => { try { return localStorage.getItem(seenKey(role)) === '1'; } catch { return true; } };
const markSeen = (role) => { try { localStorage.setItem(seenKey(role), '1'); } catch { /* storage blocked */ } };

// Ask the tour to start again (used by Settings).
export function startTour() { window.dispatchEvent(new Event('visit-claim-tour')); }

// The first element with this data-tour name that is showing (phone and computer layouts can both have one).
function findTarget(name) {
  for (const el of document.querySelectorAll(`[data-tour="${name}"]`)) {
    const r = el.getBoundingClientRect();
    if (r.width > 0 && r.height > 0) return el;
  }
  return null;
}

const PAD = 6;

export default function Tour() {
  const me = useMe();
  const role = me?.role;
  const steps = (role && TOURS[role]) || [];
  const nav = useNavigate();
  const loc = useLocation();
  const { t, zh } = useI18n();
  const [i, setI] = useState(null);
  const [el, setEl] = useState(null);
  const [rect, setRect] = useState(null);
  const [looking, setLooking] = useState(false);
  const dir = useRef(1);
  const step = i === null ? null : steps[i];

  // First time for this role: start once the page has drawn.
  useEffect(() => {
    setI(null);
    if (!role || wasSeen(role)) return undefined;
    const tm = setTimeout(() => { dir.current = 1; setI(0); }, 500);
    return () => clearTimeout(tm);
  }, [role]);

  useEffect(() => {
    const go = () => { dir.current = 1; setI(0); };
    window.addEventListener('visit-claim-tour', go);
    return () => window.removeEventListener('visit-claim-tour', go);
  }, []);

  const close = useCallback(() => { if (role) markSeen(role); setI(null); setEl(null); setRect(null); }, [role]);
  const next = useCallback(() => { dir.current = 1; if (i === null) return; if (i + 1 >= steps.length) close(); else setI(i + 1); }, [i, steps.length, close]);
  const back = useCallback(() => { dir.current = -1; setI((x) => (x ? x - 1 : x)); }, []);

  // Open the step's page, then wait for its element to appear.
  useEffect(() => {
    setEl(null); setRect(null);
    if (!step) return undefined;
    if (step.path && loc.pathname !== step.path) { nav(step.path); return undefined; }
    if (!step.target) return undefined;
    setLooking(true);
    let tries = 0;
    const iv = setInterval(() => {
      const found = findTarget(step.target);
      tries += 1;
      if (found) {
        clearInterval(iv); setLooking(false);
        const r = found.getBoundingClientRect();
        const fixed = getComputedStyle(found.closest('.tabbar') || found).position === 'fixed';
        // Tall lists: show their top. Anything else off screen: bring it to the middle.
        if (!fixed && r.height > window.innerHeight * 0.6) window.scrollTo(0, Math.max(0, window.scrollY + r.top - 90));
        else if (!fixed && (r.top < 70 || r.bottom > window.innerHeight - 90)) found.scrollIntoView({ block: 'center' });
        setEl(found);
      } else if (tries > 25) {
        clearInterval(iv); setLooking(false);
        // Not on screen today (for example no follow-ups): skip optional steps, otherwise explain without a light.
        if (step.optional) setI((x) => (x === null ? x : Math.min(steps.length - 1, Math.max(0, x + dir.current))));
      }
    }, 100);
    return () => clearInterval(iv);
  }, [i, loc.pathname, step?.path, step?.target]);

  // Keep the light on the element while the page scrolls or resizes.
  useEffect(() => {
    if (!el) return undefined;
    let raf = 0;
    const measure = () => { cancelAnimationFrame(raf); raf = requestAnimationFrame(() => { const r = el.getBoundingClientRect(); setRect({ top: r.top, left: r.left, width: r.width, height: r.height }); }); };
    measure();
    window.addEventListener('resize', measure);
    window.addEventListener('scroll', measure, true);
    const ro = typeof ResizeObserver !== 'undefined' ? new ResizeObserver(measure) : null;
    ro?.observe(el);
    return () => { cancelAnimationFrame(raf); window.removeEventListener('resize', measure); window.removeEventListener('scroll', measure, true); ro?.disconnect(); };
  }, [el]);

  // A tap step moves on when the person taps the real button.
  useEffect(() => {
    if (!el || !step?.tap) return undefined;
    // Let the button's own navigation happen first, then move on.
    const onTap = () => setTimeout(next, 0);
    el.addEventListener('click', onTap);
    return () => el.removeEventListener('click', onTap);
  }, [el, step, next]);

  useEffect(() => {
    if (!step) return undefined;
    const onKey = (e) => { if (e.key === 'Escape') close(); };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [step, close]);

  if (!step) return null;
  const vw = window.innerWidth, vh = window.innerHeight;
  const hole = rect && { top: rect.top - PAD, left: rect.left - PAD, width: rect.width + PAD * 2, height: rect.height + PAD * 2 };
  const tapNow = step.tap && hole;
  const last = i === steps.length - 1;
  // Name the lit-up tab as it reads on this screen (phone tabs and computer side links use different words).
  const tabName = step.tap && el ? (el.innerText || '').split('\n').map((s) => s.trim()).find((s) => s && !/^\d+$/.test(s)) : '';
  const body = tabName ? (zh ? `按“${tabName}”。` : `Tap ${tabName}.`) : t(step.body);

  // Put the card above the light when it is low on the screen, below it otherwise.
  const w = Math.min(360, vw - 24);
  const cardStyle = { width: w };
  if (!hole) { cardStyle.left = (vw - w) / 2; cardStyle.top = '50%'; cardStyle.transform = 'translateY(-50%)'; }
  else {
    cardStyle.left = Math.min(Math.max(12, hole.left + hole.width / 2 - w / 2), vw - w - 12);
    const below = vh - (hole.top + hole.height);
    if (hole.height > vh * 0.55) { cardStyle.bottom = 12; }
    else if (hole.top + hole.height / 2 > vh / 2) { cardStyle.bottom = Math.max(12, vh - hole.top + 12); cardStyle.maxHeight = Math.max(160, hole.top - 24); }
    else if (below > 180) { cardStyle.top = hole.top + hole.height + 12; }
    else { cardStyle.bottom = 12; }
  }

  // Clicks are blocked everywhere except the lit button on a tap step.
  const blockers = tapNow
    ? [
        { top: 0, left: 0, width: vw, height: Math.max(0, hole.top) },
        { top: hole.top + hole.height, left: 0, width: vw, height: Math.max(0, vh - hole.top - hole.height) },
        { top: hole.top, left: 0, width: Math.max(0, hole.left), height: hole.height },
        { top: hole.top, left: hole.left + hole.width, width: Math.max(0, vw - hole.left - hole.width), height: hole.height },
      ]
    : [{ top: 0, left: 0, width: vw, height: vh }];

  return (
    <div className="tour" role="dialog" aria-modal="true" aria-labelledby="tour-title">
      {blockers.map((b, k) => <div key={k} className="tour-block" style={b} />)}
      {hole ? <div className={'tour-hole' + (step.tap ? ' tap' : '')} style={hole} /> : <div className="tour-dim" />}
      <div className="tour-card" style={cardStyle}>
        <div className="tour-top">
          <span className="tiny muted">{zh ? `第 ${i + 1} 步，共 ${steps.length} 步` : `Step ${i + 1} of ${steps.length}`}</span>
          <button className="tour-skip" onClick={close}>{t('Skip tour')}</button>
        </div>
        <h3 id="tour-title">{t(step.title)}</h3>
        <p>{body}</p>
        {tapNow && <p className="tour-hint">{t('Tap the glowing button to go on.')}</p>}
        <div className="tour-btns">
          {i > 0 && <button className="btn sm" onClick={back}>{t('Back')}</button>}
          {(!tapNow || looking) && <button className="btn primary sm" onClick={last ? close : next}>{last ? t('Done') : t('Next step')}</button>}
        </div>
      </div>
    </div>
  );
}
