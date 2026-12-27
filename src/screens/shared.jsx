import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { MapPin, Phone, Eye, EyeOff, Globe, LogOut, RotateCcw, Smartphone, GraduationCap, ChevronRight, Info, Sparkles, Compass } from 'lucide-react';
import { useStore, useMe } from '../data/store.jsx';
import { useI18n, LANGS } from '../lib/i18n.jsx';
import { UserAvatar, PageHeader, Sheet } from '../components/ui.jsx';
import { useAI } from '../components/ai.jsx';
import { startTour } from '../components/Tour.jsx';
import { useTour } from '../tour/Tour.jsx';

export const HOME = { salesman: '/s/today', accountant: '/a/review', boss: '/b/today' };

export function LangSwitch() {
  const { state, actions } = useStore();
  return (
    <div className="segment" role="group" aria-label="Language">
      {LANGS.map(([k, l]) => <button key={k} className={state.lang === k ? 'on' : ''} onClick={() => actions.setLang(k)}>{l}</button>)}
    </div>
  );
}

export function Login() {
  const { state, actions } = useStore();
  const nav = useNavigate();
  const L = useI18n();
  const { t } = L;
  const [id, setId] = useState('012-345 6789');
  const [pw, setPw] = useState('demo1234');
  const [show, setShow] = useState(false);
  const [stay, setStay] = useState(true);
  const [err, setErr] = useState('');
  const { saved } = useTour();
  const go = (u) => { actions.login(u.id); nav(saved.started?.[u.role] ? HOME[u.role] : '/start', { replace: true }); };
  const submit = (e) => {
    e.preventDefault();
    const norm = (s) => s.replace(/[\s-]/g, '').toLowerCase();
    const u = state.users.find((x) => norm(x.login) === norm(id));
    if (!u || pw !== 'demo1234') { setErr(t('That phone number or password is not right. Try one of the demo accounts below.')); return; }
    go(u);
  };
  const demo = ['u_jason', 'u_siti', 'u_boss'].map((k) => state.users.find((u) => u.id === k));
  return (
    <div className="login">
      <div className="login-top">
        <div className="row between" style={{ alignItems: 'flex-start' }}>
          <div className="brand-mark" style={{ width: 56, height: 56, borderRadius: 14 }}><MapPin size={26} /></div>
          <div className="lang-dark row" style={{ gap: 6 }}><Globe size={16} />{LANGS.map(([k, l]) => <button key={k} className={state.lang === k ? 'on' : ''} onClick={() => actions.setLang(k)}>{l}</button>)}</div>
        </div>
        <h1>{t('Visit & Claim')}</h1>
        <p>{t('Log each customer visit, then claim petrol, toll and meals the same day.')}</p>
      </div>
      <div className="login-body">
        <h2>{t('Log in')}</h2>
        <p className="muted" style={{ marginBottom: 18 }}>{t('Use the phone number or email your company gave you.')}</p>
        <form className="stack" onSubmit={submit}>
          <label className="field"><span>{t('Phone number or email')}</span>
            <div className="search"><input className="input" style={{ paddingLeft: 14, paddingRight: 44 }} value={id} onChange={(e) => setId(e.target.value)} autoComplete="username" />
              <Phone size={18} style={{ left: 'auto', right: 14 }} /></div>
          </label>
          <label className="field"><span>{t('Password')}</span>
            <div className="search"><input className="input" style={{ paddingLeft: 14, paddingRight: 44 }} type={show ? 'text' : 'password'} value={pw} onChange={(e) => setPw(e.target.value)} autoComplete="current-password" />
              <button type="button" aria-label={t('Show password')} onClick={() => setShow(!show)} style={{ position: 'absolute', right: 6, top: 6, width: 36, height: 36, border: 0, background: 'none', color: 'var(--muted)' }}>{show ? <EyeOff size={18} /> : <Eye size={18} />}</button></div>
          </label>
          <div className="row between small">
            <label className="row" style={{ gap: 8 }}><button type="button" className={'toggle' + (stay ? ' on' : '')} onClick={() => setStay(!stay)} aria-pressed={stay} aria-label={t('Stay logged in')} /> {t('Stay logged in')}</label>
            <span style={{ color: 'var(--teal)', fontWeight: 600 }}>{t('Forgot password?')}</span>
          </div>
          {err && <div className="alert red small">{err}</div>}
          <button className="btn primary block" type="submit">{t('Log in')}</button>
        </form>
        <div className="section-h" style={{ marginTop: 26 }}><h2>{t('Try the demo as')}</h2></div>
        <div className="stack" style={{ gap: 10 }}>
          {demo.map((u) => (
            <button key={u.id} className="demo-acc" onClick={() => go(u)}>
              <UserAvatar u={u} />
              <div style={{ flex: 1 }}><b>{L.role(u.role)}</b><div className="small muted">{u.login}</div></div>
              <ChevronRight size={18} className="chev" />
            </button>
          ))}
          <Link to="/start" className="demo-acc"><span className="avatar"><GraduationCap size={20} /></span><div style={{ flex: 1 }}><b>{t('Tutorial')}</b><div className="small muted">{t('A short film and hands-on lessons')}</div></div><ChevronRight size={18} className="chev" /></Link>
          <p className="tiny muted">{t('Demo password for every account: demo1234. All companies and numbers are sample data.')}</p>
        </div>
      </div>
    </div>
  );
}

export function Settings() {
  const { state, actions } = useStore();
  const me = useMe();
  const nav = useNavigate();
  const L = useI18n();
  const { t } = L;
  const [confirmReset, setConfirmReset] = useState(false);
  const [help, setHelp] = useState(false);
  const ai = useAI();
  const switchTo = (u) => { actions.login(u.id); nav(HOME[u.role], { replace: true }); };
  const others = state.users.filter((u) => u.id !== me.id);
  return (
    <div className="stack" style={{ maxWidth: 720 }}>
      <PageHeader title={t('Settings')} />
      <div className="card pad row">
        <UserAvatar u={me} />
        <div style={{ flex: 1 }}><b>{L.userName(me)}</b><div className="small muted">{t(me.team)}</div><div className="tiny muted">{me.login}</div></div>
      </div>
      <div className="card pad stack" data-tour="lang">
        <b>{t('Language')}</b>
        <LangSwitch />
      </div>
      <div className="section-h"><h2>{t('Switch demo account')}</h2></div>
      <div className="list">
        {others.map((u) => (
          <button key={u.id} className="li" onClick={() => switchTo(u)}>
            <UserAvatar u={u} sm />
            <div className="main-t"><div className="t">{L.userName(u)}</div><div className="s">{t(u.team)}</div></div>
            <ChevronRight size={18} className="chev" />
          </button>
        ))}
      </div>
      <div className="list">
        <button className="li" data-tour="tour" onClick={startTour}><Compass size={20} className="muted" /><div className="main-t"><div className="t">{t('Show me around')}</div><div className="s">{t('A short tour of what each button does')}</div></div><ChevronRight size={18} className="chev" /></button>
        <button className="li" onClick={() => nav('/learn')}><GraduationCap size={20} className="muted" /><div className="main-t"><div className="t">{t('Tutorial')}</div><div className="s">{t('A short film and hands-on lessons')}</div></div><ChevronRight size={18} className="chev" /></button>
        <button className="li" onClick={() => setHelp(true)}><Smartphone size={20} className="muted" /><div className="main-t"><div className="t">{t('Add to home screen')}</div><div className="s">{t('Open it like an app on your phone')}</div></div><ChevronRight size={18} className="chev" /></button>
        <button className="li" onClick={() => setConfirmReset(true)}><RotateCcw size={20} className="muted" /><div className="main-t"><div className="t">{t('Reset sample data')}</div><div className="s">{t("Undo everything you've tried today")}</div></div><ChevronRight size={18} className="chev" /></button>
        <button className="li" onClick={() => { actions.logout(); nav('/login', { replace: true }); }}><LogOut size={20} style={{ color: 'var(--red)' }} /><div className="main-t"><div className="t" style={{ color: 'var(--red)' }}>{t('Log out')}</div></div></button>
      </div>
      <div className="alert grey small"><Info size={16} /><div>{t('This is a demo. Data stays in this browser only and is rebuilt each new day.')}</div></div>
      {ai && <div className="alert grey small"><Sparkles size={16} /><div>{t('AI help is on. When you use it, the note, receipt photo or records it needs are sent to Claude, an AI service, to get the answer. Phone numbers and emails saved for customers are left out. AI can be wrong, so check its answers.')}</div></div>}
      <Sheet open={confirmReset} onClose={() => setConfirmReset(false)} title={t('Reset sample data?')}>
        <p className="muted" style={{ marginBottom: 16 }}>{t('Visits, claims and approvals you added in this browser are replaced with fresh sample data.')}</p>
        <div className="btn-row"><button className="btn" onClick={() => setConfirmReset(false)}>{t('Cancel')}</button><button className="btn primary" onClick={() => { actions.reset(); setConfirmReset(false); actions.toast(t('Sample data reset')); }}>{t('Reset')}</button></div>
      </Sheet>
      <Sheet open={help} onClose={() => setHelp(false)} title={t('Add to home screen')}>
        <div className="stack small">
          <p>{t('Android (Chrome): tap the ⋮ menu at the top right, then Add to Home screen or Install app.')}</p>
          <p>{t('iPhone (Safari): tap the Share button, then Add to Home Screen.')}</p>
          <p className="muted">{t('It then opens full screen, like an app.')}</p>
          <button className="btn block" onClick={() => setHelp(false)}>{t('Done')}</button>
        </div>
      </Sheet>
    </div>
  );
}
