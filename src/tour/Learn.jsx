// The tutorial page: a short film per role, then lessons to try by hand. Open to everyone, logged in or not.
import { useEffect } from 'react';
import { Link, Navigate, useNavigate, useParams } from 'react-router-dom';
import { Check, Play, GraduationCap, Volume2, X, Sparkles } from 'lucide-react';
import { useMe } from '../data/store.jsx';
import { useI18n } from '../lib/i18n.jsx';
import { PageHeader } from '../components/ui.jsx';
import { useAI } from '../components/ai.jsx';
import { LangSwitch } from '../screens/shared.jsx';
import { LESSONS } from './lessons.js';
import { useTour } from './Tour.jsx';

const FILMS = 1; // bump when the films are made again
// The films are spoken in English. In Chinese they start with Chinese subtitles on.
const film = (name, file) => `./films/${name}-${file}?v=${FILMS}`;

export function Film({ name, title, sub }) {
  const L = useI18n();
  return (
    <figure className="film">
      <video key={name + L.lang} controls playsInline preload="none" poster={film(name, 'en.jpg')} src={film(name, 'en.mp4')} aria-label={title}>
        <track kind="captions" srcLang={L.zh ? 'zh' : 'en'} label={L.zh ? '中文' : 'English'} src={film(name, L.zh ? 'zh.vtt' : 'en.vtt')} default={L.zh} />
      </video>
      <figcaption><b>{title}</b><div className="small muted">{[sub, L.zh && L.t('English voice, Chinese subtitles')].filter(Boolean).join(' · ')}</div></figcaption>
    </figure>
  );
}

export function Learn() {
  const me = useMe();
  const nav = useNavigate();
  const L = useI18n();
  const { t, n } = L;
  const { saved, start, voice, setVoice } = useTour();
  const ai = useAI();
  const params = useParams();
  const role = LESSONS[params.role] ? params.role : me?.role || 'salesman';
  const lessons = LESSONS[role];
  const done = lessons.filter((x) => saved.done?.[x.id]).length;
  const first = lessons.find((x) => !saved.done?.[x.id]) || lessons[0];
  useEffect(() => { window.scrollTo(0, 0); }, []);
  // Nobody lands on a list of lessons before they have been shown in.
  if (!Object.keys(saved.started || {}).length && !Object.keys(saved.done || {}).length) return <Navigate to="/start" replace />;
  return (
    <div className="stack">
      <PageHeader back={me ? '/settings' : '/login'} title={t('Tutorial')} sub={t('Go through the lessons in order, or pick the one you need.')} actions={me ? null : <LangSwitch />} />
      <div className="segment" role="group" aria-label={t('Tutorial')} style={{ maxWidth: 480 }}>{Object.keys(LESSONS).map((r) => <button key={r} className={r === role ? 'on' : ''} aria-pressed={r === role} onClick={() => nav(`/learn/${r}`, { replace: true })}>{L.role(r)}</button>)}</div>
      <div className="learn">
        <div className="stack">
          <div className="section-h" style={{ margin: '0 2px' }}><h2>{t('Lessons')}</h2><span className="small muted">{t('{a} of {b} done', { a: done, b: lessons.length })}</span></div>
          <button className="btn primary block" onClick={() => start(first.id)}><Play size={18} /> {done === lessons.length ? t('Start again') : t('Start lesson {a}', { a: lessons.indexOf(first) + 1 })}</button>
          <div className="list">
            {lessons.map((x, i) => (
              <button key={x.id} className="li" onClick={() => start(x.id)}>
                {saved.done?.[x.id] ? <span className="num done"><Check size={15} aria-label={t('Done')} /></span> : <span className="num">{i + 1}</span>}
                <div className="main-t"><div className="t">{t(x.title)}</div><div className="s">{n(x.steps.length, 'step')}{x.ai && !ai ? ` · ${t('AI buttons show once AI is switched on')}` : ''}</div></div>
                {x.ai && <Sparkles size={17} style={{ color: 'var(--teal)', flex: 'none' }} />}
                <Play size={17} className="chev" />
              </button>
            ))}
          </div>
          {!L.zh && <label className="row small"><button type="button" className={'toggle' + (voice ? ' on' : '')} aria-pressed={voice} aria-label={t('Read each step aloud')} onClick={() => setVoice(!voice)} /> <Volume2 size={16} /> {t('Read each step aloud')}</label>}
          <p className="small muted">{t('Lessons use a practice copy. Tap anything you like: your own visits and claims stay as they are.')}</p>
        </div>
        <div className="films">
          <Film name={role} title={t('For the {role}', { role: L.zh ? L.role(role) : L.role(role).toLowerCase() })} sub={t('What you can do in this app')} />
          <Film name="everyone" title={t('For everyone')} sub={t('How the three roles work together')} />
        </div>
      </div>
    </div>
  );
}

// Shown on the first page until someone tries a lesson or closes it.
export function LearnCard() {
  const { saved, hideCard, at } = useTour();
  const { t } = useI18n();
  if (at || saved.hidden || Object.keys(saved.done || {}).length) return null;
  return (
    <div className="card row learn-card">
      <GraduationCap size={22} style={{ color: 'var(--teal)', flex: 'none' }} />
      <Link to="/start" style={{ flex: 1 }}><b>{t('New here? Learn the app')}</b><div className="small muted">{t('A short film and hands-on lessons')}</div></Link>
      <button className="lesson-i" aria-label={t('Close')} onClick={hideCard}><X size={18} /></button>
    </div>
  );
}
