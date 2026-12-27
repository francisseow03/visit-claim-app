// The way in for someone new: one question per screen (language, role), then straight into lesson 1.
// Opens the first time each role logs in, before the app itself, and from Tutorial on the login screen.
import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { ArrowLeft, ArrowRight, ChevronRight, ClipboardCheck, BarChart3, MapPin } from 'lucide-react';
import { useStore, useMe } from '../data/store.jsx';
import { useI18n, LANGS } from '../lib/i18n.jsx';
import { LESSONS } from './lessons.js';
import { useTour } from './Tour.jsx';

const ICON = { salesman: MapPin, accountant: ClipboardCheck, boss: BarChart3 };
const DOES = { salesman: 'Visits customers and claims expenses', accountant: 'Checks claims and exports them', boss: 'Follows the team, sales and costs' };

export default function Start() {
  const me = useMe();
  const { state, actions } = useStore();
  const { start, setStarted } = useTour();
  const nav = useNavigate();
  const L = useI18n();
  const { t } = L;
  // Someone logged in has a role already, so they are not asked again.
  const screens = me ? ['lang'] : ['lang', 'role'];
  const [i, setI] = useState(0);
  const now = screens[i];
  const leave = () => { if (me) setStarted(me.role); nav('/', { replace: true }); };
  const begin = (role) => { setStarted(role); start(LESSONS[role][0].id); };
  return (
    <main className="start">
      <div className="start-top">
        {i > 0 ? <button className="lesson-i" aria-label={t('Back')} onClick={() => setI(i - 1)}><ArrowLeft size={20} /></button> : <span className="brand-mark"><MapPin size={18} /></span>}
        <span style={{ flex: 1 }} />
        <button className="start-skip" onClick={leave}>{t(me ? 'Skip for now' : 'Log in')}</button>
      </div>
      {now === 'lang' && <div className="start-body" key="lang">
        <h1>{t('Welcome to Visit & Claim')}</h1>
        <p className="muted">{t('Learn by doing, one step at a time. First, choose your language.')}</p>
        <div className="stack" role="group" aria-label={t('Language')}>
          {LANGS.map(([k, l]) => <button key={k} className={'pick' + (state.lang === k ? ' on' : '')} aria-pressed={state.lang === k} onClick={() => actions.setLang(k)}><b>{l}</b><span className="dot-pick" /></button>)}
        </div>
        <button className="btn primary block" onClick={() => (me ? begin(me.role) : setI(1))}>{t(me ? 'Start lesson 1' : 'Continue')} <ArrowRight size={18} /></button>
      </div>}
      {now === 'role' && <div className="start-body" key="role">
        <h1>{t('What is your job?')}</h1>
        <p className="muted">{t('You will only see lessons for your job.')}</p>
        <div className="stack">
          {Object.keys(LESSONS).map((r) => { const Icon = ICON[r]; return <button key={r} className="pick" onClick={() => begin(r)}><Icon size={22} style={{ color: 'var(--teal)', flex: 'none' }} /><span style={{ flex: 1 }}><b>{L.role(r)}</b><span className="small muted">{t(DOES[r])}</span></span><ChevronRight size={18} className="chev" /></button>; })}
        </div>
      </div>}
    </main>
  );
}
