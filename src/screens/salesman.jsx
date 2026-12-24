import { useMemo, useState } from 'react';
import { Link, useNavigate, useParams, useLocation } from 'react-router-dom';
import { Bell, MapPin, Map as MapIcon, ChevronRight, Plus, Search, Camera, Check, Fuel, Utensils, Milestone, ShoppingBag, Pencil, Calendar, TriangleAlert, Trash2, Navigation, Phone, ReceiptText, Info } from 'lucide-react';
import { useStore, useMe, visitsFor, ordersForVisits, claimTotal, weekVisits, targetOf, customer as getCustomer, MEAL_NO_RECEIPT_LIMIT, user as getUser } from '../data/store.jsx';
import { todayIso, weekDays, addDays, monthKey } from '../lib/dates.js';
import { rm, rm0, sum } from '../lib/format.js';
import { useI18n } from '../lib/i18n.jsx';
import { areaCenter, AREA_LIST } from '../data/seed.js';
import { Avatar, Pill, PageHeader, Stat, Sheet, Photo, PhotoButton, PhotoViewer, MapView, Bars, useGeo, directionsUrl, Empty } from '../components/ui.jsx';
import { VisitAssist, ReceiptAssist, DictateButton } from '../components/ai.jsx';
import { FileSpreadsheet } from 'lucide-react';

const greet = () => { const h = new Date().getHours(); return h < 12 ? 'Good morning' : h < 18 ? 'Good afternoon' : 'Good evening'; };
export const STATUS = {
  draft: ['Draft', 'grey'], submitted: ['Submitted', 'blue'], approved: ['Approved', 'green'], rejected: ['Rejected', 'red'], paid: ['Paid', 'teal'],
};
export const StatusPill = ({ s }) => { const { t } = useI18n(); return <Pill tone={STATUS[s][1]}>{t(STATUS[s][0])}</Pill>; };
export const TypePill = ({ type }) => { const { t } = useI18n(); return <Pill tone="grey" nodot>{t(type === 'potential' ? 'Potential' : 'Existing')}</Pill>; };
const ITEM = { petrol: ['Petrol', Fuel], toll: ['Toll', Milestone], meal: ['Meal', Utensils] };

// Today's plan for one salesman, with each stop marked visited, next or planned.
export function usePlan(state, userId, date) {
  return useMemo(() => {
    const visits = visitsFor(state, userId, date);
    const plans = state.plans.filter((p) => p.userId === userId && p.date === date).sort((a, b) => a.time.localeCompare(b.time));
    let nextSet = false;
    const rows = plans.map((p) => {
      const v = visits.find((x) => x.customerId === p.customerId);
      let status = 'planned';
      if (v) status = 'visited'; else if (!nextSet) { status = 'next'; nextSet = true; }
      return { plan: p, c: getCustomer(state, p.customerId), visit: v, status };
    });
    const extra = visits.filter((v) => !plans.some((p) => p.customerId === v.customerId)).map((v) => ({ plan: { id: 'x' + v.id, time: v.time }, c: getCustomer(state, v.customerId), visit: v, status: 'visited', unplanned: true }));
    return { rows: [...rows, ...extra].sort((a, b) => a.plan.time.localeCompare(b.plan.time)), visits, next: rows.find((r) => r.status === 'next') };
  }, [state, userId, date]);
}

function PlanRow({ r }) {
  const nav = useNavigate();
  const L = useI18n();
  const { t } = L;
  const tone = r.status === 'visited' ? 'green' : r.status === 'next' ? 'teal' : 'grey';
  const label = r.status === 'visited' ? t(r.unplanned ? 'Visited · extra' : 'Visited') : t(r.status === 'next' ? 'Next' : 'Planned');
  const sub = r.visit ? `${t(r.c.area)} · ${t('checked in {time}', { time: L.fmtTime(r.visit.time) })}` : `${t(r.c.area)}${r.c.type === 'potential' ? ' · ' + t('potential') : ''}`;
  return (
    <button className="li" onClick={() => nav(r.visit ? `/s/visit/${r.visit.id}` : `/s/customers/${r.c.id}`)}>
      <Avatar name={r.c.name} />
      <div className="main-t"><div className="t ellipsis">{r.c.name}</div><div className="s ellipsis">{sub}</div></div>
      <div className="end"><span className="small muted">{L.fmtTime(r.plan.time)}</span><Pill tone={tone}>{label}</Pill></div>
      <ChevronRight size={18} className="chev" />
    </button>
  );
}

export function STodayPage() {
  const { state } = useStore();
  const me = useMe();
  const L = useI18n();
  const { t, n } = L;
  const nav = useNavigate();
  const today = todayIso();
  const { rows, visits, next } = usePlan(state, me.id, today);
  const wk = weekVisits(state, me.id, today);
  const TARGET = targetOf(me);
  const days = weekDays(today);
  const myClaims = state.claims.filter((c) => c.userId === me.id);
  const monthClaims = myClaims.filter((c) => monthKey(c.date) === monthKey(today) && c.status !== 'draft');
  const waiting = sum(myClaims.filter((c) => c.status === 'submitted'), claimTotal);
  const todayClaim = myClaims.find((c) => c.date === today);
  const recent = myClaims.filter((c) => c.status !== 'draft').sort((a, b) => b.date.localeCompare(a.date)).slice(0, 4);
  const plannedCount = rows.filter((r) => !r.unplanned).length;
  const visitedPlanned = rows.filter((r) => r.status === 'visited' && !r.unplanned).length;
  const weekPct = Math.min(100, (wk.length / TARGET) * 100);
  const todayTotal = todayClaim ? claimTotal(todayClaim) : 0;
  const claimLine = todayClaim?.items.length ? t('{amount} so far', { amount: rm(todayTotal) }) : t('no expenses yet');
  return (
    <div>
      <div className="ph">
        <div className="grow">
          <div className="eyebrow mobile-only">{L.fmtLong(today)}</div>
          <h1>{t(greet())}</h1>
          <div className="sub desktop-only">{L.fmtLong(today)} · {t('{n} planned', { n: n(plannedCount, 'customer') })}</div>
        </div>
        <div className="ph-actions">
          <button className="iconbtn mobile-only" aria-label={t('Notifications')} onClick={() => nav('/s/claims')}><Bell size={19} /></button>
          <Link to="/s/customers/new" className="btn desktop-only"><Plus size={18} /> {t('Add customer')}</Link>
          <button className="btn primary desktop-only" onClick={() => nav(next ? `/s/checkin/${next.c.id}` : '/s/customers')}><MapPin size={18} /> {t('Check in')}</button>
        </div>
      </div>

      {/* Phone layout */}
      <div className="stack mobile-only">
        <div className="hero">
          <div className="row between"><span className="label">{t('This week')}</span></div>
          <div className="big">{t('{done} of {target} visits', { done: wk.length, target: TARGET })}</div>
          <div className="bar"><i style={{ width: weekPct + '%' }} /></div>
          <div className="small" style={{ marginTop: 10, opacity: 0.9 }}>{t('{done} of {total} customers visited today', { done: visitedPlanned, total: plannedCount })}</div>
        </div>
        {next ? <NextCard r={next} /> : <div className="alert teal"><Check size={18} /><div>{t("All of today's planned customers are visited. You can claim today's petrol and toll now.")}</div></div>}
        <div>
          <div className="section-h"><h2>{t("Today's plan")}</h2><Link to="/s/week">{n(plannedCount, 'customer')}</Link></div>
          {rows.length ? <div className="list">{rows.map((r) => <PlanRow key={r.plan.id} r={r} />)}</div> : <Empty>{t('No customers planned for today. Add some from This week.')}</Empty>}
        </div>
        <Link to="/s/claim" className="card pad row" style={{ background: 'var(--amber-soft)', borderColor: '#fbe3bb' }}>
          <ReceiptText size={22} style={{ color: 'var(--amber-ink)' }} />
          <div style={{ flex: 1 }}><b>{t("Today's claim")}</b><div className="small muted">{t('{n} added', { n: n(visits.length, 'visit') })} · {claimLine}</div></div>
          <ChevronRight size={18} className="chev" />
        </Link>
      </div>

      {/* Desktop layout */}
      <div className="desktop-only stack" style={{ gap: 22 }}>
        <div className="grid g3d">
          <Stat k={t('Visits this week')} v={`${wk.length} / ${TARGET}`} s={L.fmtDayMonth(days[0]) + ' – ' + L.fmtDayMonth(days[5])} />
          <Stat k={t('Visited today')} v={`${visitedPlanned} / ${plannedCount}`} s={next ? t('Next at {time}', { time: L.fmtTime(next.plan.time) }) : t('Plan done')} />
          <Stat k={t('Claimed this month')} v={rm0(sum(monthClaims, claimTotal))} s={waiting ? t('{amount} waiting', { amount: rm0(waiting) }) : t('Nothing waiting')} sTone={waiting ? 'amber-ink' : null} />
        </div>
        <div className="split">
          <div className="stack" style={{ gap: 22 }}>
            <div className="list">
              <div className="row between pad" style={{ borderBottom: '1px solid var(--line)' }}><h2 style={{ fontSize: 18 }}>{t("Today's plan")}</h2><Link to="/s/week" className="btn ghost sm"><Plus size={16} /> {t('Add to plan')}</Link></div>
              {rows.map((r) => <PlanRow key={r.plan.id} r={r} />)}
            </div>
            <div className="card pad">
              <h2 style={{ fontSize: 18 }}>{t('Visits by day')}</h2>
              <div className="bar light" style={{ margin: '14px 0 4px' }}><i style={{ width: weekPct + '%' }} /></div>
              <Bars data={days.map((d) => ({ label: L.dayShort(d), v: wk.filter((v) => v.date === d).length, on: d === today, tone: d === today ? 'amber' : '' }))} />
            </div>
          </div>
          <div className="stack" style={{ gap: 22 }}>
            <div className="card pad">
              <h2 style={{ fontSize: 18, marginBottom: 12 }}>{t("Today's route")}</h2>
              <MapView points={rows.map((r) => ({ lat: r.c.lat, lng: r.c.lng, label: r.c.name.split(' ').slice(0, 2).join(' '), color: r.status === 'visited' ? '#12786a' : r.status === 'next' ? '#f59e0b' : '#98a2b3' }))} aspect={0.62} />
              <div className="small muted" style={{ marginTop: 10 }}>{n(rows.length, 'stop')} · {t('green visited, amber next')}</div>
            </div>
            <div className="card pad" style={{ background: 'var(--amber-soft)', borderColor: '#fbe3bb' }}>
              <div className="row"><ReceiptText size={22} style={{ color: 'var(--amber-ink)' }} /><div><b>{t("Today's claim")}</b><div className="small muted">{t('{n} added so far', { n: n(visits.length, 'visit') })} · {todayClaim?.items.length ? rm(todayTotal) : t('no expenses yet')}</div></div></div>
              <Link to="/s/claim" className="btn block" style={{ marginTop: 12 }}>{t("Open today's claim")}</Link>
            </div>
            <div className="card pad">
              <h2 style={{ fontSize: 18, marginBottom: 8 }}>{t('My recent claims')}</h2>
              {recent.map((c) => (
                <Link key={c.id} to={`/s/claims/${c.id}`} className="row between small" style={{ padding: '7px 0' }}><span className="muted">{L.fmtDate(c.date)}</span><span className="semi">{rm(claimTotal(c))} · {t(STATUS[c.status][0])}</span></Link>
              ))}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

function NextCard({ r }) {
  const nav = useNavigate();
  const L = useI18n();
  const { t } = L;
  return (
    <div className="card pad stack" style={{ gap: 12 }}>
      <div className="row" style={{ alignItems: 'flex-start' }}>
        <div className="avatar" style={{ borderRadius: 12, background: 'var(--teal-softer)' }}><MapPin size={20} /></div>
        <div style={{ flex: 1 }}>
          <div className="tiny semi" style={{ color: 'var(--teal)', letterSpacing: '0.04em' }}>{t('NEXT VISIT · {time}', { time: L.fmtTime(r.plan.time) })}</div>
          <div className="semi" style={{ fontSize: 16 }}>{r.c.name}</div>
          <div className="small muted">{r.c.address}</div>
        </div>
      </div>
      <div className="btn-row">
        <button className="btn primary" onClick={() => nav(`/s/checkin/${r.c.id}`)}><MapPin size={18} /> {t('Check in')}</button>
        <a className="btn" href={directionsUrl(r.c)} target="_blank" rel="noreferrer" style={{ flex: '0 0 auto' }}><MapIcon size={18} /> {t('Directions')}</a>
      </div>
    </div>
  );
}

// ---------- Customers ----------
export function SCustomers() {
  const { state } = useStore();
  const me = useMe();
  const nav = useNavigate();
  const L = useI18n();
  const { t, n } = L;
  const [q, setQ] = useState('');
  const [f, setF] = useState('all');
  const mine = state.customers.filter((c) => c.ownerId === me.id);
  const last = (c) => state.visits.filter((v) => v.customerId === c.id && v.saved !== false).reduce((m, v) => (v.date > m ? v.date : m), '');
  const list = mine.filter((c) => (f === 'all' || c.type === f) && (c.name + ' ' + c.area + ' ' + t(c.area)).toLowerCase().includes(q.toLowerCase())).sort((a, b) => a.name.localeCompare(b.name));
  return (
    <div className="stack">
      <PageHeader title={t('Customers')} sub={`${n(mine.length, 'customer')} · ${t('{n} potential', { n: mine.filter((c) => c.type === 'potential').length })}`} actions={<><button className="btn sm" onClick={() => nav('/s/customers/import')}><FileSpreadsheet size={16} /> {t('Import')}</button><button className="btn primary sm" onClick={() => nav('/s/customers/new')}><Plus size={16} /> {t('Add')}</button></>} />
      <div className="search"><Search size={18} /><input className="input" placeholder={t('Search name or area')} value={q} onChange={(e) => setQ(e.target.value)} /></div>
      <div className="chips">{[['all', 'All'], ['existing', 'Existing'], ['potential', 'Potential']].map(([k, l]) => <button key={k} className={'chip' + (f === k ? ' on' : '')} onClick={() => setF(k)}>{t(l)}</button>)}</div>
      {list.length ? (
        <div className="list">
          {list.map((c) => { const l = last(c); return (
            <button key={c.id} className="li" onClick={() => nav(`/s/customers/${c.id}`)}>
              <Avatar name={c.name} />
              <div className="main-t"><div className="t ellipsis">{c.name}</div><div className="s ellipsis">{t(c.area)} · {l ? t('last visit {when}', { when: L.relDay(l, todayIso()) }) : t('not visited yet')}</div></div>
              <TypePill type={c.type} />
              <ChevronRight size={18} className="chev" />
            </button>
          ); })}
        </div>
      ) : <Empty icon={Search}>{t('No customers match.')}</Empty>}
    </div>
  );
}

// Customer page, used by salesmen (with Check in) and the boss (history only).
export function CustomerPage({ boss }) {
  const { id } = useParams();
  const { state } = useStore();
  const nav = useNavigate();
  const L = useI18n();
  const { t, n } = L;
  const c = getCustomer(state, id);
  if (!c) return <Empty>{t('Customer not found.')}</Empty>;
  const visits = state.visits.filter((v) => v.customerId === c.id && v.saved !== false).sort((a, b) => (b.date + b.time).localeCompare(a.date + a.time));
  const orders = state.orders.filter((o) => o.customerId === c.id);
  const owner = getUser(state, c.ownerId);
  const since = addDays(todayIso(), -182);
  const base = boss ? '/b' : '/s';
  return (
    <div className="stack">
      <PageHeader back title={c.name} sub={`${t(c.area)} · ${boss ? t('looked after by {who}', { who: L.userName(owner) }) : c.contact}`} actions={<><TypePill type={c.type} /><Link className="iconbtn" to={`${base}/customers/${c.id}/edit`} aria-label={t('Edit customer')}><Pencil size={17} /></Link></>} />
      <div className="split">
        <div className="stack">
          <div className="grid g2 g3d">
            <Stat k={t('Visits · 6 mo')} v={visits.filter((v) => v.date >= since).length} s={visits[0] ? t('Last {when}', { when: L.relDay(visits[0].date, todayIso()) }) : t('None yet')} />
            <Stat k={t('Orders · 6 mo')} v={rm0(sum(orders.filter((o) => o.date >= since), (o) => o.amount))} s={n(orders.length, 'order')} />
          </div>
          {!boss && (
            <div className="btn-row">
              <button className="btn primary" onClick={() => nav(`/s/checkin/${c.id}`)}><MapPin size={18} /> {t('Check in')}</button>
              <a className="btn" href={directionsUrl(c)} target="_blank" rel="noreferrer"><MapIcon size={18} /> {t('Directions')}</a>
            </div>
          )}
          <div className="section-h"><h2>{t('Visit history')}</h2><span className="small muted">{n(visits.length, 'visit')}</span></div>
          {visits.length ? (
            <div className="stack" style={{ gap: 10 }}>
              {visits.slice(0, 25).map((v) => {
                const o = orders.filter((x) => x.visitId === v.id);
                return (
                  <Link key={v.id} to={`${base}/visit/${v.id}`} className="card pad stack" style={{ gap: 6 }}>
                    <div className="row between"><span className="small muted">{L.fmtDate(v.date)}, {L.fmtTime(v.time)} · {L.userName(getUser(state, v.userId))}</span>{o.length ? <Pill tone="green">{t('{amount} order', { amount: rm0(sum(o, (x) => x.amount)) })}</Pill> : <Pill tone="grey" nodot>{t(v.purpose)}</Pill>}</div>
                    {v.notes && <div>{t(v.notes)}</div>}
                    {v.nextStep && <div className="small" style={{ background: 'var(--grey-soft)', borderRadius: 8, padding: '6px 10px' }}><Pencil size={13} style={{ color: 'var(--teal)', verticalAlign: -2 }} /> {t('Next: {step}', { step: t(v.nextStep) })}</div>}
                    {!v.notes && <div className="small muted">{t('{purpose} visit', { purpose: t(v.purpose) })}</div>}
                  </Link>
                );
              })}
            </div>
          ) : <Empty>{t('No visits yet.')}</Empty>}
        </div>
        <div className="stack">
          <div className="card pad stack" style={{ gap: 8 }}>
            <MapView points={[{ lat: c.lat, lng: c.lng }]} aspect={0.5} />
            <div className="small">{c.address}</div>
            {c.phone && <div className="small muted"><Phone size={13} style={{ verticalAlign: -2 }} /> {c.contact} · {c.phone}</div>}
            {c.email && <div className="small muted">{c.email}</div>}
            {c.notes && <div className="small" style={{ background: 'var(--grey-soft)', borderRadius: 8, padding: '6px 10px' }}>{c.notes}</div>}
          </div>
          <div>
            <div className="section-h"><h2>{t('Orders')}</h2><span className="small muted">{n(orders.length, 'order')}</span></div>
            {orders.length ? <div className="list">{[...orders].sort((a, b) => b.date.localeCompare(a.date)).slice(0, 12).map((o) => (
              <Link key={o.id} to={`${base}/orders/${o.id}`} className="li"><ShoppingBag size={18} style={{ color: 'var(--teal)' }} /><div className="main-t"><div className="t">{o.number}</div><div className="s">{L.fmtDate(o.date)} · {L.userName(getUser(state, o.userId))}</div></div><b>{rm(o.amount)}</b><ChevronRight size={18} className="chev" /></Link>
            ))}</div> : <Empty icon={ShoppingBag}>{t('No orders yet.')}</Empty>}
          </div>
        </div>
      </div>
    </div>
  );
}

// ---------- Check in ----------
export function CheckIn() {
  const { customerId } = useParams();
  const { state, actions } = useStore();
  const me = useMe();
  const nav = useNavigate();
  const L = useI18n();
  const { t } = L;
  const c = getCustomer(state, customerId);
  const [geo, locate] = useGeo();
  const [photo, setPhoto] = useState(null);
  const [busy, setBusy] = useState(false);
  if (!c) return <Empty>{t('Customer not found.')}</Empty>;
  const already = state.visits.find((v) => v.customerId === c.id && v.userId === me.id && v.date === todayIso());
  const go = async () => {
    setBusy(true);
    const g = geo.status === 'ok' ? geo : await locate();
    const id = actions.checkIn({ userId: me.id, customerId: c.id, lat: g ? g.lat : c.lat, lng: g ? g.lng : c.lng, locSource: g ? 'gps' : 'customer', photo: photo || 'sample' });
    nav(`/s/visit/${id}`, { replace: true });
  };
  const locText = geo.status === 'ok' ? t('Found, accurate to about {m} m', { m: geo.acc }) : geo.status === 'finding' ? t('Finding where you are…') : geo.status === 'denied' ? t("Location is off or blocked, so the customer's address is used") : geo.status === 'none' ? t("This browser can't share location, so the customer's address is used") : t('Saved once, when you check in');
  return (
    <div className="stack" style={{ maxWidth: 720 }}>
      <PageHeader back title={t('Check in')} sub={c.name} />
      {already && <div className="alert amber small"><Info size={16} /><div>{t('You already checked in here today at {time}.', { time: L.fmtTime(already.time) })} <Link to={`/s/visit/${already.id}`} style={{ textDecoration: 'underline' }}>{t('Open that visit')}</Link></div></div>}
      <div className="card pad stack">
        <MapView points={[{ lat: c.lat, lng: c.lng, label: c.name.split(' ').slice(0, 3).join(' ') }, ...(geo.status === 'ok' ? [{ lat: geo.lat, lng: geo.lng, color: '#2563eb', label: t('You') }] : [])]} aspect={0.5} />
        <div className="small muted">{c.address}</div>
      </div>
      <div className="card pad stack">
        <div className="row"><Navigation size={18} style={{ color: 'var(--teal)' }} /><div style={{ flex: 1 }}><b>{t('Location')}</b><div className="small muted">{locText}</div></div>{geo.status === 'ok' && <Check size={18} style={{ color: 'var(--green)' }} />}</div>
        <div className="row"><Camera size={18} style={{ color: 'var(--teal)' }} /><div style={{ flex: 1 }}><b>{t('Photo of the shop')}</b><div className="small muted">{photo ? t('Photo ready') : t('Optional in this demo; a sample picture is used if you skip it')}</div></div>{photo && <Photo src={photo} size="sm" />}</div>
        <PhotoButton onPhoto={(p) => { setPhoto(p); if (!p) actions.toast(t("That photo couldn't be read")); }} className="btn"><Camera size={18} /> {photo ? t('Retake photo') : t('Take photo')}</PhotoButton>
      </div>
      <div className="sticky-foot"><div className="inner"><button className="btn primary block" disabled={busy} onClick={go}><MapPin size={18} /> {busy ? t('Checking in…') : t('Check in now')}</button></div></div>
      <div className="has-foot mobile-only" />
    </div>
  );
}

// ---------- Visit form ----------
const PURPOSES = ['Follow-up', 'New product', 'Collect payment', 'Complaint'];
export function VisitForm() {
  const { id } = useParams();
  const { state, actions } = useStore();
  const me = useMe();
  const nav = useNavigate();
  const L = useI18n();
  const { t } = L;
  const loc = useLocation();
  const bossView = loc.pathname.startsWith('/b/');
  const v = state.visits.find((x) => x.id === id);
  // Sample notes are shown in the chosen language; anything typed stays as typed.
  const [form, setForm] = useState(() => v && { purpose: v.purpose, notes: t(v.notes), customerType: v.customerType, nextStep: t(v.nextStep), followUp: v.followUp || addDays(todayIso(), 3) });
  const [view, setView] = useState(null);
  if (!v) return <Empty>{t('Visit not found.')}</Empty>;
  const c = getCustomer(state, v.customerId);
  const mine = !bossView && v.userId === me.id;
  const orders = state.orders.filter((o) => o.visitId === v.id);
  const save = (then) => { actions.updateVisit(v.id, { ...form, saved: true }); if (!then) { actions.toast(t('Visit saved')); nav('/s/today'); } else then(); };
  const set = (k) => (e) => setForm({ ...form, [k]: e.target.value });
  return (
    <div className="stack" style={{ maxWidth: 760 }}>
      <PageHeader back={bossView ? true : '/s/today'} title={t('Visit · {name}', { name: c.name })} sub={`${L.fmtDate(v.date)}, ${t('checked in {time}', { time: L.fmtTime(v.time) })}`} />
      <div className="card pad row">
        <Photo src={v.photo} size="lg" onClick={() => setView(v.photo)} />
        <div style={{ flex: 1 }}><b>{t('Checked in {time}', { time: L.fmtTime(v.time) })}</b><div className="small muted">{v.locSource === 'gps' ? t('Location and photo saved') : t("Photo saved · location from the customer's address")}</div></div>
        {mine && <PhotoButton className="btn ghost sm" onPhoto={(p) => p && actions.updateVisit(v.id, { photo: p })}><Camera size={16} /> {t('Retake')}</PhotoButton>}
      </div>
      <div className="card pad stack">
        <div className="field"><span>{t('Purpose of visit')}</span><div className="chips">{PURPOSES.map((p) => <button key={p} disabled={!mine} className={'chip' + (form.purpose === p ? ' on' : '')} onClick={() => setForm({ ...form, purpose: p })}>{t(p)}</button>)}</div></div>
        <label className="field"><span>{t('Notes')}</span><textarea className="input" disabled={!mine} value={form.notes} onChange={set('notes')} placeholder={t('Who you met, what they said, what they need')} /></label>
        {mine && <div className="row wrap" style={{ gap: 8, alignItems: 'flex-start' }}>
          <DictateButton onText={(x) => setForm((f) => ({ ...f, notes: (f.notes ? f.notes.trimEnd() + ' ' : '') + x }))} />
          <VisitAssist customer={c} form={form} onApply={(sg) => setForm((f) => ({ ...f, notes: sg.notes, purpose: sg.purpose, customerType: sg.customerType, nextStep: sg.nextStep || f.nextStep, followUp: sg.days ? addDays(todayIso(), sg.days) : f.followUp }))} />
        </div>}
        <div className="field"><span>{t('Customer type')}</span><div className="segment">{[['existing', 'Existing'], ['potential', 'Potential']].map(([k, l]) => <button key={k} disabled={!mine} className={form.customerType === k ? 'on' : ''} onClick={() => setForm({ ...form, customerType: k })}>{t(l)}</button>)}</div></div>
        <label className="field"><span>{t('Next step')}</span><input className="input" disabled={!mine} value={form.nextStep} onChange={set('nextStep')} placeholder={t('e.g. Send quotation for tile adhesive')} /></label>
        <label className="field"><span>{t('Follow-up date')}</span><input className="input" type="date" disabled={!mine} value={form.followUp} onChange={set('followUp')} /></label>
      </div>
      {orders.length > 0 && (
        <div className="list">{orders.map((o) => <Link key={o.id} to={`${bossView ? '/b' : '/s'}/orders/${o.id}`} className="li"><ShoppingBag size={20} style={{ color: 'var(--teal)' }} /><div className="main-t"><div className="t">{o.number}</div><div className="s">{t('Order from this visit')}</div></div><b>{rm(o.amount)}</b><ChevronRight size={18} className="chev" /></Link>)}</div>
      )}
      {mine && <div className="sticky-foot"><div className="inner">
        <button className="btn" onClick={() => save(() => nav(`/s/visit/${v.id}/order`))}><ShoppingBag size={18} /> {t('New order')}</button>
        <button className="btn primary" style={{ flex: 1 }} onClick={() => save()}><Check size={18} /> {t('Save visit')}</button>
      </div></div>}
      <div className="has-foot mobile-only" />
      <PhotoViewer src={view} onClose={() => setView(null)} />
    </div>
  );
}

export function NewOrder() {
  const { id } = useParams();
  const { state, actions } = useStore();
  const nav = useNavigate();
  const { t } = useI18n();
  const v = state.visits.find((x) => x.id === id);
  const [number, setNumber] = useState('');
  const [amount, setAmount] = useState('');
  if (!v) return <Empty>{t('Visit not found.')}</Empty>;
  const c = getCustomer(state, v.customerId);
  const ok = number.trim() && Number(amount) > 0;
  const save = () => {
    actions.addOrder({ visitId: v.id, customerId: c.id, userId: v.userId, date: v.date, number: number.trim(), amount: Math.round(Number(amount) * 100) / 100 });
    actions.toast(t('Order linked to the visit'));
    nav(`/s/visit/${v.id}`, { replace: true });
  };
  return (
    <div className="stack" style={{ maxWidth: 640 }}>
      <PageHeader back title={t('New order')} sub={`${c.name} · ${t("from today's visit")}`} />
      <div className="card pad stack">
        <label className="field"><span>{t('Order or invoice number')}</span><input className="input" value={number} onChange={(e) => setNumber(e.target.value)} placeholder={t('e.g. INV-26114')} autoFocus /></label>
        <label className="field"><span>{t('Amount (RM)')}</span><input className="input" inputMode="decimal" value={amount} onChange={(e) => setAmount(e.target.value.replace(/[^0-9.]/g, ''))} placeholder="0.00" /></label>
        <div className="small muted">{t('The number comes from the system that issues the invoice. The app only records it against this visit.')}</div>
      </div>
      <button className="btn primary block" disabled={!ok} onClick={save}><Check size={18} /> {t('Save order')}</button>
    </div>
  );
}

// ---------- Claims ----------
export function ClaimEditor({ claimId }) {
  const { state, actions } = useStore();
  const me = useMe();
  const nav = useNavigate();
  const L = useI18n();
  const { t, n } = L;
  const params = useParams();
  const id = claimId || params.id;
  const today = todayIso();
  const claim = id ? state.claims.find((c) => c.id === id) : state.claims.find((c) => c.userId === me.id && c.date === today);
  const date = claim ? claim.date : today;
  const owner = claim ? claim.userId : me.id;
  const [sheet, setSheet] = useState(null);
  const [view, setView] = useState(null);
  const visits = visitsFor(state, owner, date);
  const orders = ordersForVisits(state, visits);
  const items = claim?.items || [];
  const total = sum(items, (i) => i.amount);
  const editable = owner === me.id && (!claim || claim.status === 'draft' || claim.status === 'rejected');
  const status = claim?.status || 'draft';
  const rejection = claim?.status === 'rejected' ? [...claim.log].reverse().find((l) => l.decision === 'rejected') : null;
  const receipts = items.filter((i) => i.receipt).length;
  const submit = () => { actions.submitClaim(claim.id); actions.toast(t('Claim sent to the accountant')); nav('/s/claims'); };
  return (
    <div className="stack" style={{ maxWidth: 1100 }}>
      <PageHeader back title={date === today ? t("Today's claim") : t('Claim')} sub={`${L.fmtDate(date)} · ${t(STATUS[status][0])}`} actions={!editable ? <StatusPill s={status} /> : null} />
      {rejection && <div className="alert red"><TriangleAlert size={18} /><div><b>{t('Accountant')}:</b> {rejection.comment ? t(rejection.comment) : t('Rejected.')} {t('Fix it below and send again.')}</div></div>}
      <div className="split">
        <div className="stack">
          <div className="hero">
            <div className="label">{t('Total to claim')}</div>
            <div className="big xl">{rm(total)}</div>
            <div className="chips-dark"><span>{n(visits.length, 'visit')}</span><span>{n(orders.length, 'order')}</span><span>{n(receipts, 'receipt')}</span></div>
          </div>
          <div>
            <div className="section-h"><h2>{t('Expenses')}</h2>{editable && <button onClick={() => setSheet({ type: 'petrol' })}>{t('Add receipt')}</button>}</div>
            <div className="list">
              {['petrol', 'toll', 'meal'].map((type) => {
                const its = items.filter((i) => i.type === type);
                const [label, Icon] = ITEM[type];
                if (!its.length) return (
                  <div key={type} className="li"><div className="avatar" style={{ borderRadius: 12, background: 'var(--teal-softer)' }}><Icon size={20} /></div><div className="main-t"><div className="t">{t(label)}</div><div className="s">{t('None claimed')}</div></div><b className="muted">{rm(0)}</b></div>
                );
                return its.map((i) => {
                  const needs = !i.receipt && (type !== 'meal' || i.amount > MEAL_NO_RECEIPT_LIMIT);
                  return (
                    <button key={i.id} className="li" onClick={() => (editable ? setSheet({ item: i }) : i.receipt && setView(i.receipt))}>
                      <div className="avatar" style={{ borderRadius: 12, background: 'var(--teal-softer)' }}><Icon size={20} /></div>
                      <div className="main-t"><div className="t">{t(label)}</div><div className="s" style={{ color: needs ? 'var(--amber-ink)' : i.receipt ? 'var(--green)' : undefined }}>{i.receipt ? <><Check size={13} style={{ verticalAlign: -2 }} /> {t('Receipt attached')}</> : needs ? <><TriangleAlert size={13} style={{ verticalAlign: -2 }} /> {t('Receipt needed')}</> : t('No receipt (under RM {n})', { n: MEAL_NO_RECEIPT_LIMIT })}</div></div>
                      {i.receipt && <Photo src={i.receipt} kind="receipt" size="sm" />}
                      <b>{rm(i.amount)}</b>
                    </button>
                  );
                });
              })}
            </div>
            {editable && <div className="btn-row" style={{ marginTop: 12 }}>{['petrol', 'toll', 'meal'].map((k) => <button key={k} className="btn" onClick={() => setSheet({ type: k })}><Plus size={17} /> {t(ITEM[k][0])}</button>)}</div>}
          </div>
        </div>
        <div className="stack">
          <div className="section-h" style={{ marginTop: 0 }}><h2>{date === today ? t('Visits today · added for you') : t('Visits that day · added for you')}</h2><span className="small muted">{visits.length}</span></div>
          {visits.length ? (
            <div className="list">{visits.map((v) => {
              const c = getCustomer(state, v.customerId); const o = orders.filter((x) => x.visitId === v.id);
              return (
                <Link key={v.id} to={`/s/visit/${v.id}`} className="li"><Avatar name={c.name} /><div className="main-t"><div className="t ellipsis">{c.name}</div><div className="s">{L.fmtTime(v.time)} · {t(c.area)}</div></div>{o.length > 0 && <Pill tone="green">{n(o.length, 'order')}</Pill>}</Link>
              );
            })}</div>
          ) : <div className="alert amber small"><TriangleAlert size={16} /><div>{t('No visits are logged for this day. The accountant will see this claim as having no visits.')}</div></div>}
          {claim?.log?.length > 0 && (
            <div className="card pad small stack" style={{ gap: 6 }}>
              <b>{t('History')}</b>
              {claim.submittedAt && <div className="muted">{t('Submitted {when}', { when: `${L.fmtDate(claim.submittedAt.slice(0, 10))}, ${L.fmtTime(claim.submittedAt.slice(11, 16))}` })}</div>}
              {claim.log.map((l, k) => <LogLine key={k} l={l} />)}
            </div>
          )}
        </div>
      </div>
      {editable && <div className="sticky-foot"><div className="inner">
        <div style={{ flex: '0 0 auto', marginRight: 'auto' }}><div className="tiny muted">{t('Total')}</div><b style={{ fontSize: 18 }}>{rm(total)}</b></div>
        <button className="btn primary" style={{ flex: 1, maxWidth: 260 }} disabled={!claim || !items.length} onClick={submit}><Check size={18} /> {claim?.status === 'rejected' ? t('Send again') : t('Submit claim')}</button>
      </div></div>}
      <div className="has-foot mobile-only" />
      <ItemSheet key={sheet ? (sheet.item?.id || sheet.type) : 'none'} sheet={sheet} onClose={() => setSheet(null)} claim={claim} owner={owner} date={date} />
      <PhotoViewer src={view} kind="receipt" onClose={() => setView(null)} />
    </div>
  );
}

export function LogLine({ l }) {
  const { state } = useStore();
  const L = useI18n();
  const { t } = L;
  return <div>{t('{decision} by {who} · {date}', { decision: t(STATUS[l.decision]?.[0] || l.decision), who: L.userName(getUser(state, l.by)), date: L.fmtDate(l.at.slice(0, 10)) })}{l.comment ? `: “${t(l.comment)}”` : ''}</div>;
}

function ItemSheet({ sheet, onClose, claim, owner, date }) {
  const { actions } = useStore();
  const { t } = useI18n();
  const editing = sheet?.item;
  const [type, setType] = useState(editing?.type || sheet?.type || 'petrol');
  const [amount, setAmount] = useState(editing ? String(editing.amount) : '');
  const [receipt, setReceipt] = useState(editing?.receipt || null);
  if (!sheet) return null;
  const num = Number(amount);
  const save = () => {
    const item = { type, amount: Math.round(num * 100) / 100, receipt };
    if (editing) actions.updateItem(claim.id, editing.id, item); else actions.addItemToDay(owner, date, item);
    onClose();
  };
  return (
    <Sheet open onClose={onClose} title={editing ? t('Edit expense') : t('Add expense')}>
      <div className="stack">
        <div className="segment">{Object.entries(ITEM).map(([k, [l]]) => <button key={k} className={type === k ? 'on' : ''} onClick={() => setType(k)}>{t(l)}</button>)}</div>
        <label className="field"><span>{t('Amount (RM)')}</span><input className="input" inputMode="decimal" autoFocus value={amount} onChange={(e) => setAmount(e.target.value.replace(/[^0-9.]/g, ''))} placeholder="0.00" /></label>
        <div className="field"><span>{t('Receipt')}</span>
          <div className="row">
            {receipt ? <Photo src={receipt} kind="receipt" size="lg" /> : null}
            <div className="stack" style={{ flex: 1, gap: 8 }}>
              <PhotoButton className="btn" onPhoto={(p) => setReceipt(p)}><Camera size={18} /> {receipt ? t('Retake') : t('Take photo of receipt')}</PhotoButton>
              {!receipt && <button className="btn ghost sm" onClick={() => setReceipt('sample')}>{t('Use a sample receipt')}</button>}
              {receipt && <button className="btn ghost sm" onClick={() => setReceipt(null)}>{t('Remove receipt')}</button>}
            </div>
          </div>
          <ReceiptAssist receipt={receipt} onRead={({ amount: a, type: ty }) => { if (a) setAmount(String(a)); if (ty) setType(ty); }} />
          {type === 'meal' && <span className="tiny muted">{t("Meals up to RM {n} don't need a receipt.", { n: MEAL_NO_RECEIPT_LIMIT })}</span>}
        </div>
        <div className="btn-row">
          {editing && <button className="btn danger" style={{ flex: '0 0 auto' }} onClick={() => { actions.removeItem(claim.id, editing.id); onClose(); }} aria-label={t('Delete expense')}><Trash2 size={18} /></button>}
          <button className="btn primary" disabled={!(num > 0)} onClick={save}><Check size={18} /> {editing ? t('Save') : t('Add')}</button>
        </div>
      </div>
    </Sheet>
  );
}

export function MyClaims() {
  const { state } = useStore();
  const me = useMe();
  const nav = useNavigate();
  const L = useI18n();
  const { t, n } = L;
  const [f, setF] = useState('all');
  const [more, setMore] = useState(false);
  const today = todayIso();
  const mine = state.claims.filter((c) => c.userId === me.id && (c.status !== 'draft' || c.items.length)).sort((a, b) => b.date.localeCompare(a.date));
  const month = monthKey(today);
  const paid = mine.filter((c) => c.status === 'paid' && c.log.some((l) => l.decision === 'paid' && l.at.slice(0, 7) === month));
  const waiting = mine.filter((c) => c.status === 'submitted' || c.status === 'approved');
  const shown = mine.filter((c) => f === 'all' || c.status === f || (f === 'approved' && c.status === 'paid'));
  return (
    <div className="stack">
      <PageHeader title={t('My claims')} sub={L.monthName(month)} actions={<Link className="btn primary sm" to="/s/claim"><Plus size={16} /> {t("Today's claim")}</Link>} />
      <div className="grid g2">
        <Stat k={t('Paid this month')} v={rm0(sum(paid, claimTotal))} s={n(paid.length, 'claim')} />
        <Stat k={t('Waiting')} v={rm0(sum(waiting, claimTotal))} s={n(waiting.length, 'claim')} sTone="amber-ink" />
      </div>
      <div className="chips">{[['all', 'All'], ['submitted', 'Submitted'], ['approved', 'Approved'], ['rejected', 'Rejected']].map(([k, l]) => <button key={k} className={'chip' + (f === k ? ' on' : '')} onClick={() => setF(k)}>{t(l)}</button>)}</div>
      <div className="grid g3d">
        {(more ? shown : shown.slice(0, 12)).map((c) => {
          const v = visitsFor(state, c.userId, c.date); const o = ordersForVisits(state, v);
          const rej = c.status === 'rejected' ? [...c.log].reverse().find((l) => l.decision === 'rejected') : null;
          return (
            <button key={c.id} className="card pad stack" style={{ gap: 8, textAlign: 'left' }} onClick={() => nav(c.date === today && c.status === 'draft' ? '/s/claim' : `/s/claims/${c.id}`)}>
              <div className="row between"><span className="small muted">{c.date === today ? t('Today') : L.fmtDate(c.date)}</span><StatusPill s={c.status} /></div>
              <div className="row between"><b style={{ fontSize: 18 }}>{rm(claimTotal(c))}</b><span className="small muted">{n(v.length, 'visit')} · {n(o.length, 'order')}</span></div>
              {rej && <div className="alert red small"><TriangleAlert size={16} /><div>{t('Accountant')}: {t(rej.comment)}</div></div>}
            </button>
          );
        })}
      </div>
      {!more && shown.length > 12 && <button className="btn block" onClick={() => setMore(true)}>{t('Show {n} older claims', { n: shown.length - 12 })}</button>}
      {!shown.length && <Empty icon={ReceiptText}>{t('No claims here.')}</Empty>}
    </div>
  );
}

// ---------- This week ----------
export function Week() {
  const { state, actions } = useStore();
  const me = useMe();
  const nav = useNavigate();
  const L = useI18n();
  const { t, n } = L;
  const [adding, setAdding] = useState(false);
  const today = todayIso();
  const days = weekDays(today);
  const wk = weekVisits(state, me.id, today);
  const TARGET = targetOf(me);
  const plans = state.plans.filter((p) => p.userId === me.id && p.date >= days[0] && p.date <= days[5]);
  const daysLeft = days.filter((d) => d >= today).length;
  const byCustomer = {};
  plans.forEach((p) => { (byCustomer[p.customerId] ||= { days: new Set() }).days.add(p.date); });
  wk.forEach((v) => { (byCustomer[v.customerId] ||= { days: new Set() }).days.add(v.date); });
  const rows = Object.entries(byCustomer).map(([cid, x]) => {
    const c = getCustomer(state, cid);
    const cnt = wk.filter((v) => v.customerId === cid).length;
    const ds = [...x.days].sort();
    const status = cnt ? ['green', cnt > 1 ? t('Visited ×{n}', { n: cnt }) : t('Visited')] : ds.includes(today) ? ['teal', t('Today')] : ds.some((d) => d > today) ? ['grey', t('Planned')] : ['red', t('Missed')];
    return { c, cnt, ds, status, first: ds.find((d) => d >= today) || ds[0] };
  }).sort((a, b) => (a.cnt ? 0 : 1) - (b.cnt ? 0 : 1) || a.first.localeCompare(b.first));
  return (
    <div className="stack">
      <PageHeader title={t('This week')} sub={`${L.fmtDayMonth(days[0])} – ${L.fmtDayMonth(days[5])} · ${t('target {n} visits', { n: TARGET })}`} />
      <div className="split-even">
        <div className="card pad">
          <div className="row between"><span className="small muted">{t('Visits done')}</span><Pill tone="amber">{t('{n} left', { n: n(daysLeft, 'day') })}</Pill></div>
          <div style={{ fontSize: 34, fontWeight: 700 }}>{wk.length} <span className="muted" style={{ fontSize: 20, fontWeight: 500 }}>/ {TARGET}</span></div>
          <div className="bar light" style={{ margin: '10px 0 0' }}><i style={{ width: Math.min(100, (wk.length / TARGET) * 100) + '%' }} /></div>
          <Bars data={days.map((d) => ({ label: L.dayShort(d), v: wk.filter((v) => v.date === d).length, on: d === today, tone: d === today ? 'amber' : '' }))} />
        </div>
        <div>
          <div className="section-h" style={{ marginTop: 0 }}><h2>{t('Planned customers')}</h2><button onClick={() => setAdding(true)}>{t('Add')}</button></div>
          <div className="list">
            {rows.map(({ c, ds, status }) => (
              <button key={c.id} className="li" onClick={() => nav(`/s/customers/${c.id}`)}>
                <Avatar name={c.name} />
                <div className="main-t"><div className="t ellipsis">{c.name}</div><div className="s ellipsis">{t(c.area)} · {ds.map(L.dayShort).join(L.zh ? '、' : ' & ')}</div></div>
                <Pill tone={status[0]}>{status[1]}</Pill>
                <ChevronRight size={18} className="chev" />
              </button>
            ))}
          </div>
        </div>
      </div>
      <AddPlan open={adding} onClose={() => setAdding(false)} days={days.filter((d) => d >= today)} onAdd={(p) => { actions.addPlan({ ...p, userId: me.id }); actions.toast(t('Added to your plan')); setAdding(false); }} />
    </div>
  );
}

function AddPlan({ open, onClose, days, onAdd }) {
  const { state } = useStore();
  const me = useMe();
  const L = useI18n();
  const { t } = L;
  const mine = state.customers.filter((c) => c.ownerId === me.id).sort((a, b) => a.name.localeCompare(b.name));
  const [cid, setCid] = useState(mine[0]?.id);
  const [date, setDate] = useState(days[0]);
  const [time, setTime] = useState('10:00');
  return (
    <Sheet open={open} onClose={onClose} title={t("Add to this week's plan")}>
      <div className="stack">
        <label className="field"><span>{t('Customer')}</span><select className="input select" value={cid} onChange={(e) => setCid(e.target.value)}>{mine.map((c) => <option key={c.id} value={c.id}>{c.name} · {t(c.area)}</option>)}</select></label>
        <div className="grid g2">
          <label className="field"><span>{t('Day')}</span><select className="input select" value={date} onChange={(e) => setDate(e.target.value)}>{days.map((d) => <option key={d} value={d}>{L.fmtDate(d)}</option>)}</select></label>
          <label className="field"><span>{t('Time')}</span><input className="input" type="time" value={time} onChange={(e) => setTime(e.target.value)} /></label>
        </div>
        <button className="btn primary block" disabled={!days.length} onClick={() => onAdd({ customerId: cid, date, time })}><Calendar size={18} /> {t('Add to plan')}</button>
      </div>
    </Sheet>
  );
}
