import { useMemo, useState } from 'react';
import { Link, useNavigate, useParams, useLocation, useSearchParams } from 'react-router-dom';
import { Bell, MapPin, Map as MapIcon, ChevronRight, Plus, Search, Camera, Check, Fuel, Utensils, Milestone, ShoppingBag, Pencil, Calendar, TriangleAlert, Trash2, Navigation, Phone, ReceiptText, Info } from 'lucide-react';
import { useStore, useMe, visitsFor, ordersForVisits, claimTotal, weekVisits, customer as getCustomer, MEAL_NO_RECEIPT_LIMIT, MAP_M, CLAIM_DAYS, user as getUser, proofOf, distanceTo, metres, unfinished, unclaimedDays, claimDays, claimChecks, needsReceipt, photoKey, receiptUsed, orderUsed, toFollowUp } from '../data/store.jsx';
import { todayIso, weekDays, addDays, monthKey, daysBetween } from '../lib/dates.js';
import { rm, rm0, sum } from '../lib/format.js';
import { useI18n } from '../lib/i18n.jsx';
import { Avatar, Pill, PageHeader, Stat, Sheet, Photo, PhotoButton, PhotoViewer, MapView, Bars, useGeo, directionsUrl, Empty, Proof } from '../components/ui.jsx';
import { VisitAssist, VisitBrief, NoteText, DictateButton, useAI } from '../components/ai.jsx';
import { ReceiptReader, issueText } from '../components/receipts.jsx';
import { sampleReceipt } from '../lib/sample-receipt.js';
import { FileSpreadsheet } from 'lucide-react';

const greet = () => { const h = new Date().getHours(); return h < 12 ? 'Good morning' : h < 18 ? 'Good afternoon' : 'Good evening'; };
export const STATUS = {
  draft: ['Draft', 'grey'], submitted: ['Submitted', 'blue'], approved: ['Approved', 'green'], rejected: ['Rejected', 'red'], paid: ['Paid', 'teal'],
};
export const StatusPill = ({ s }) => { const { t } = useI18n(); return <Pill tone={STATUS[s][1]}>{t(STATUS[s][0])}</Pill>; };
export const TypePill = ({ type }) => { const { t } = useI18n(); return <Pill tone="grey" nodot>{t(type === 'potential' ? 'Potential' : 'Existing')}</Pill>; };
const ITEM = { petrol: ['Petrol', Fuel], toll: ['Toll', Milestone], meal: ['Meal', Utensils] };

// Today's plan for one salesman, with each stop marked visited, open (checked in, form not saved), next or planned.
export function usePlan(state, userId, date) {
  return useMemo(() => {
    const visits = visitsFor(state, userId, date);
    const plans = state.plans.filter((p) => p.userId === userId && p.date === date).sort((a, b) => a.time.localeCompare(b.time));
    const open = unfinished(state, userId).filter((v) => v.date === date);
    let nextSet = false;
    const rows = plans.map((p) => {
      const done = visits.find((x) => x.customerId === p.customerId);
      const v = done || open.find((x) => x.customerId === p.customerId);
      let status = 'planned';
      if (done) status = 'visited'; else if (v) status = 'open'; else if (!nextSet) { status = 'next'; nextSet = true; }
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
  const tone = { visited: 'green', open: 'amber', next: 'teal' }[r.status] || 'grey';
  const label = r.status === 'visited' ? t(r.unplanned ? 'Visited · extra' : 'Visited') : t({ open: 'Not finished', next: 'Next' }[r.status] || 'Planned');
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

// "2 days overdue", "Due today" or "Due Sat, 26 Dec".
export function dueText(L, due, today) {
  const k = daysBetween(due, today);
  if (k > 1) return L.t('{n} days overdue', { n: k });
  return k === 1 ? L.t('Due yesterday') : k === 0 ? L.t('Due today') : L.t('Due {date}', { date: L.fmtDate(due) });
}

// Follow-ups that are due and complaints still open, on the salesman's Today page.
function FollowUps() {
  const { state, actions } = useStore();
  const me = useMe();
  const L = useI18n();
  const { t } = L;
  const [all, setAll] = useState(false);
  const today = todayIso();
  const rows = toFollowUp(state, me.id, today);
  if (!rows.length) return null;
  const close = ({ v, complaint }) => {
    const before = { resolvedAt: v.resolvedAt || null, followUpDone: v.followUpDone || null };
    actions.updateVisit(v.id, { followUpDone: today, ...(complaint ? { resolvedAt: today } : {}) });
    actions.toast(t(complaint ? 'Complaint resolved' : 'Follow-up done'), () => actions.updateVisit(v.id, before));
  };
  return (
    <div data-tour="s-follow">
      <div className="section-h" style={{ marginTop: 0 }}><h2>{t('To follow up')}</h2><span className="small muted">{rows.length}</span></div>
      <div className="list">
        {(all ? rows : rows.slice(0, 3)).map((r) => {
          const plan = state.plans.filter((p) => p.userId === me.id && p.customerId === r.c.id && p.date >= today).sort((a, b) => a.date.localeCompare(b.date))[0];
          return (
            <div key={r.v.id} className="li todo">
              <Link to={`/s/visit/${r.v.id}`} className="todo-t">
                <div className="row between"><span className="t ellipsis">{r.c.name}</span><Pill tone={r.complaint || r.due < today ? 'red' : 'amber'}>{r.complaint ? t('Open complaint') : dueText(L, r.due, today)}</Pill></div>
                <div className="s">{t(r.v.nextStep || r.v.notes) || t('{purpose} visit', { purpose: t(r.v.purpose) })}</div>
              </Link>
              <div className="row todo-a">
                {plan ? <span className="small muted">{plan.date === today ? t('Planned for today') : t('Planned for {date}', { date: L.fmtDate(plan.date) })}</span> : <Link className="btn sm" to={`/s/plan?add=${r.c.id}`}><Calendar size={15} /> {t('Plan a visit')}</Link>}
                <button className="btn sm" onClick={() => close(r)}><Check size={15} /> {t(r.complaint ? 'Resolved' : 'Done')}</button>
              </div>
            </div>
          );
        })}
        {!all && rows.length > 3 && <button className="li more" onClick={() => setAll(true)}>{t('Show all {n}', { n: rows.length })}</button>}
      </div>
    </div>
  );
}

// Things the salesman started and left: check-ins without a saved form, and days with visits but no claim.
function Unfinished() {
  const { state } = useStore();
  const me = useMe();
  const L = useI18n();
  const { t } = L;
  const today = todayIso();
  return unfinished(state, me.id).map((v) => (
    <Link key={v.id} to={`/s/visit/${v.id}`} className="alert amber">
      <TriangleAlert size={18} />
      <div style={{ flex: 1 }}><b>{t('Finish your visit')}</b><div>{getCustomer(state, v.customerId).name} · {v.date === today ? '' : L.fmtDate(v.date) + ', '}{t('checked in {time}', { time: L.fmtTime(v.time) })}</div></div>
      <ChevronRight size={18} />
    </Link>
  ));
}
function NotClaimed() {
  const { state } = useStore();
  const me = useMe();
  const L = useI18n();
  const { t } = L;
  const days = unclaimedDays(state, me.id, todayIso());
  if (!days.length) return null;
  return (
    <Link to={days.length === 1 ? `/s/claim?date=${days[0].date}` : '/s/claims?new=1'} className="card pad row">
      <Calendar size={22} style={{ color: 'var(--amber-ink)' }} />
      <div style={{ flex: 1 }}><b>{t('Not claimed yet')}</b><div className="small muted">{days.map((d) => L.fmtDate(d.date)).join(L.zh ? '、' : '; ')}</div></div>
      <ChevronRight size={18} className="chev" />
    </Link>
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
  const days = weekDays(today);
  const myClaims = state.claims.filter((c) => c.userId === me.id);
  const monthClaims = myClaims.filter((c) => monthKey(c.date) === monthKey(today) && c.status !== 'draft');
  const waiting = sum(myClaims.filter((c) => c.status === 'submitted'), claimTotal);
  const todayClaim = myClaims.find((c) => c.date === today);
  const recent = myClaims.filter((c) => c.status !== 'draft').sort((a, b) => b.date.localeCompare(a.date)).slice(0, 4);
  const plannedCount = rows.filter((r) => !r.unplanned).length;
  const visitedPlanned = rows.filter((r) => r.status === 'visited' && !r.unplanned).length;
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
          <button className="btn primary desktop-only" data-tour="s-checkin" onClick={() => nav(next ? `/s/checkin/${next.c.id}` : '/s/customers')}><MapPin size={18} /> {t('Check in')}</button>
        </div>
      </div>

      {/* Phone layout */}
      <div className="stack mobile-only">
        <div className="hero" data-tour="s-week">
          <div className="row between"><span className="label">{t('This week')}</span></div>
          <div className="big">{n(wk.length, 'visit')}</div>
          <div className="small" style={{ marginTop: 10, opacity: 0.9 }}>{t('{done} of {total} customers visited today', { done: visitedPlanned, total: plannedCount })}</div>
        </div>
        <Unfinished />
        {next ? <NextCard r={next} /> : plannedCount > 0 && visitedPlanned === plannedCount && <div className="alert teal"><Check size={18} /><div>{t("All of today's planned customers are visited. You can claim today's petrol and toll now.")}</div></div>}
        <FollowUps />
        <div>
          <div className="section-h"><h2>{t("Today's plan")}</h2><Link to="/s/plan" data-tour="s-addplan">{t('Add to plan')}</Link></div>
          {rows.length ? <div className="list">{rows.map((r) => <PlanRow key={r.plan.id} r={r} />)}</div> : <Empty>{t('No customers planned for today. Tap Add to plan.')}</Empty>}
        </div>
        <Link to="/s/claim" data-tour="s-todayclaim" className="card pad row" style={{ background: 'var(--amber-soft)', borderColor: '#fbe3bb' }}>
          <ReceiptText size={22} style={{ color: 'var(--amber-ink)' }} />
          <div style={{ flex: 1 }}><b>{t("Today's claim")}</b><div className="small muted">{t('{n} added', { n: n(visits.length, 'visit') })} · {claimLine}</div></div>
          <ChevronRight size={18} className="chev" />
        </Link>
        <NotClaimed />
      </div>

      {/* Desktop layout */}
      <div className="desktop-only stack" style={{ gap: 22 }}>
        <Unfinished />
        <div className="grid g3d" data-tour="s-week">
          <Stat k={t('Visits this week')} v={wk.length} s={L.fmtDayMonth(days[0]) + ' – ' + L.fmtDayMonth(days[5])} />
          <Stat k={t('Visited today')} v={`${visitedPlanned} / ${plannedCount}`} s={next ? t('Next at {time}', { time: L.fmtTime(next.plan.time) }) : t('Plan done')} />
          <Stat k={t('Claimed this month')} v={rm0(sum(monthClaims, claimTotal))} s={waiting ? t('{amount} waiting', { amount: rm0(waiting) }) : t('Nothing waiting')} sTone={waiting ? 'amber-ink' : null} />
        </div>
        <div className="split">
          <div className="stack" style={{ gap: 22 }}>
            <div className="list">
              <div className="row between pad" style={{ borderBottom: '1px solid var(--line)' }}><h2 style={{ fontSize: 18 }}>{t("Today's plan")}</h2><Link to="/s/plan" className="btn ghost sm" data-tour="s-addplan"><Plus size={16} /> {t('Add to plan')}</Link></div>
              {rows.map((r) => <PlanRow key={r.plan.id} r={r} />)}
            </div>
            <FollowUps />
            <div className="card pad">
              <h2 style={{ fontSize: 18 }}>{t('Visits by day')}</h2>
              <Bars data={days.map((d) => ({ label: L.dayShort(d), v: wk.filter((v) => v.date === d).length, on: d === today, tone: d === today ? 'amber' : '' }))} />
            </div>
          </div>
          <div className="stack" style={{ gap: 22 }}>
            <div className="card pad">
              <h2 style={{ fontSize: 18, marginBottom: 12 }}>{t("Today's route")}</h2>
              <MapView points={rows.map((r) => ({ lat: r.c.lat, lng: r.c.lng, label: r.c.name.split(' ').slice(0, 2).join(' '), color: r.status === 'visited' ? '#12786a' : ['next', 'open'].includes(r.status) ? '#f59e0b' : '#98a2b3' }))} aspect={0.62} />
              <div className="small muted" style={{ marginTop: 10 }}>{n(rows.length, 'stop')} · {t('green visited, amber next')}</div>
            </div>
            <div className="card pad" data-tour="s-todayclaim" style={{ background: 'var(--amber-soft)', borderColor: '#fbe3bb' }}>
              <div className="row"><ReceiptText size={22} style={{ color: 'var(--amber-ink)' }} /><div><b>{t("Today's claim")}</b><div className="small muted">{t('{n} added so far', { n: n(visits.length, 'visit') })} · {todayClaim?.items.length ? rm(todayTotal) : t('no expenses yet')}</div></div></div>
              <Link to="/s/claim" className="btn block" style={{ marginTop: 12 }}>{t("Open today's claim")}</Link>
            </div>
            <NotClaimed />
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
        <button className="btn primary" data-tour="s-checkin" onClick={() => nav(`/s/checkin/${r.c.id}`)}><MapPin size={18} /> {t('Check in')}</button>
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
      <div className="search" data-tour="s-search"><Search size={18} /><input className="input" placeholder={t('Search name or area')} value={q} onChange={(e) => setQ(e.target.value)} /></div>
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
          {!boss && <Link className="btn block" to={`/s/plan?add=${c.id}`}><Calendar size={18} /> {t('Add to plan')}</Link>}
          {!boss && <VisitBrief customer={c} />}
          <div className="section-h"><h2>{t('Visit history')}</h2><span className="small muted">{n(visits.length, 'visit')}</span></div>
          {visits.length ? (
            <div className="stack" style={{ gap: 10 }}>
              {visits.slice(0, 25).map((v) => {
                const o = orders.filter((x) => x.visitId === v.id);
                return (
                  <Link key={v.id} to={`${base}/visit/${v.id}`} className="card pad stack" style={{ gap: 6 }}>
                    <div className="row between"><span className="small muted">{L.fmtDate(v.date)}, {L.fmtTime(v.time)} · {L.userName(getUser(state, v.userId))}</span>{o.length ? <Pill tone="green">{t('{amount} order', { amount: rm0(sum(o, (x) => x.amount)) })}</Pill> : v.purpose === 'Complaint' && !v.resolvedAt ? <Pill tone="red">{t('Open complaint')}</Pill> : <Pill tone="grey" nodot>{t(v.purpose)}</Pill>}</div>
                    {v.notes && <div><NoteText text={v.notes} /></div>}
                    {v.nextStep && <div className="small" style={{ background: 'var(--grey-soft)', borderRadius: 8, padding: '6px 10px' }}><Pencil size={13} style={{ color: 'var(--teal)', verticalAlign: -2 }} /> {t('Next: {step}', { step: t(v.nextStep) })}{v.followUp ? ` · ${L.fmtDate(v.followUp)}` : ''}</div>}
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
  const [ask, setAsk] = useState(false); // the location doesn't back up this check-in, so ask before going on
  const [savePin, setSavePin] = useState(true);
  if (!c) return <Empty>{t('Customer not found.')}</Empty>;
  const already = state.visits.filter((v) => v.customerId === c.id && v.userId === me.id && v.date === todayIso()).pop();
  const judge = (g) => proofOf({ locSource: g ? 'gps' : 'none', acc: g?.acc, dist: g ? distanceTo(c, g) : null, photo });
  const weak = (g) => ['far', 'none'].includes(judge(g).loc);
  const here = geo.status === 'ok' ? geo : null;
  const proof = judge(here);
  const finish = (g) => {
    const id = actions.checkIn({ userId: me.id, customerId: c.id, geo: g, photo, savePin: !!c.approx && savePin && g?.acc <= 100 });
    nav(`/s/visit/${id}`, { replace: true });
  };
  const find = async () => { setAsk(false); setBusy(true); const g = await locate(); setBusy(false); setAsk(weak(g)); return g; };
  const go = async () => {
    if (ask) return finish(here);
    const g = here || await find();
    if (weak(g)) setAsk(true); else finish(g);
  };
  const locText = here ? (proof.dist != null ? t('{d} from customer', { d: L.dist(proof.dist) }) : t('Found, accurate to about {d}', { d: L.dist(here.acc) })) : t({ finding: 'Finding where you are…', denied: 'Location is off or blocked', none: "This browser can't share location" }[geo.status] || 'Saved once, when you check in');
  return (
    <div className="stack" style={{ maxWidth: 720 }}>
      <PageHeader back title={t('Check in')} sub={c.name} />
      {already && <div className="alert amber small"><Info size={16} /><div>{t('You already checked in here today at {time}.', { time: L.fmtTime(already.time) })} <Link to={`/s/visit/${already.id}`} style={{ textDecoration: 'underline' }}>{t(already.saved === false ? 'Finish that visit' : 'Open that visit')}</Link></div></div>}
      <VisitBrief customer={c} />
      <div className="card pad stack">
        <MapView points={[{ lat: c.lat, lng: c.lng, label: c.name.split(' ').slice(0, 3).join(' ') }, ...(here && metres(here, c) <= MAP_M ? [{ lat: here.lat, lng: here.lng, color: '#2563eb', label: t('You') }] : [])]} aspect={0.5} />
        <div className="small muted">{c.address}</div>
      </div>
      <div className="card pad stack">
        <div className="row"><Navigation size={18} style={{ color: 'var(--teal)' }} /><div style={{ flex: 1 }}><b>{t('Location')}</b><div className="small muted">{locText}</div></div>{here && !weak(here) && <Check size={18} style={{ color: 'var(--green)' }} />}</div>
        {ask && (
          <div className="alert amber small"><TriangleAlert size={16} /><div>
            {proof.loc === 'far' ? t("You're {d} from this customer. You can still check in, and the accountant will see the distance.", { d: L.dist(proof.dist) }) : t("Your location couldn't be confirmed. Turn on location and try again, or check in anyway and the accountant will see that it isn't confirmed.")}
            <button className="btn sm" style={{ marginTop: 10, display: 'flex' }} disabled={busy} onClick={find}><Navigation size={15} /> {t('Try again')}</button>
          </div></div>
        )}
        {c.approx && <label className="row small" style={{ alignItems: 'flex-start' }}><input type="checkbox" className="check" style={{ flex: 'none', margin: 0 }} checked={savePin} onChange={(e) => setSavePin(e.target.checked)} /><span>{t("This customer's exact location isn't set yet. Save this spot as their location.")}</span></label>}
        <div className="row"><Camera size={18} style={{ color: 'var(--teal)' }} /><div style={{ flex: 1 }}><b>{t('Photo of the shop')}</b><div className="small muted">{photo ? t('Photo ready') : t('Optional. The accountant sees “No photo” if you skip it.')}</div></div>{photo && <Photo src={photo} size="sm" />}</div>
        <PhotoButton onPhoto={(p) => { setPhoto(p); if (!p) actions.toast(t("That photo couldn't be read")); }} className="btn"><Camera size={18} /> {photo ? t('Retake photo') : t('Take photo')}</PhotoButton>
      </div>
      <div className="sticky-foot"><div className="inner"><button className="btn primary block" disabled={busy} onClick={go}><MapPin size={18} /> {busy ? t('Finding where you are…') : t(ask ? 'Check in anyway' : 'Check in now')}</button></div></div>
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
  const [form, setForm] = useState(() => v && { purpose: v.purpose, notes: t(v.notes), customerType: v.customerType, nextStep: t(v.nextStep), followUp: v.followUp || '' });
  const [view, setView] = useState(null);
  const [removing, setRemoving] = useState(false);
  if (!v) return <Empty>{t('Visit not found.')}</Empty>;
  const c = getCustomer(state, v.customerId);
  const mine = !bossView && v.userId === me.id;
  const orders = state.orders.filter((o) => o.visitId === v.id);
  const open = v.saved === false;
  const today = todayIso();
  const canResolve = !bossView && (v.userId === me.id || c.ownerId === me.id);
  // A new follow-up date opens the reminder again.
  const save = (then) => { actions.updateVisit(v.id, { ...form, saved: true, followUpDone: form.followUp === v.followUp ? v.followUpDone || null : null }); if (!then) { actions.toast(t('Visit saved')); nav('/s/today'); } else then(); };
  const set = (k) => (e) => setForm({ ...form, [k]: e.target.value });
  return (
    <div className="stack" style={{ maxWidth: 760 }}>
      <PageHeader back={bossView ? true : '/s/today'} title={t('Visit · {name}', { name: c.name })} sub={`${L.fmtDate(v.date)}, ${t('checked in {time}', { time: L.fmtTime(v.time) })}`} />
      {open && mine && <div className="alert amber small"><Info size={16} /><div style={{ flex: 1 }}>{t('This visit only counts after you save it.')} <button className="linkbtn" onClick={() => setRemoving(true)}>{t('Remove this check-in')}</button></div></div>}
      {!open && v.purpose === 'Complaint' && (
        <div className={'alert ' + (v.resolvedAt ? 'grey' : 'red')} style={{ alignItems: 'center' }}>
          {v.resolvedAt ? <Check size={18} /> : <TriangleAlert size={18} />}
          <div style={{ flex: 1 }}>{v.resolvedAt ? t('Complaint resolved on {date}', { date: L.fmtDate(v.resolvedAt) }) : t('This complaint is still open.')}</div>
          {canResolve && <button className="btn sm" onClick={() => actions.updateVisit(v.id, { resolvedAt: v.resolvedAt ? null : today })}>{t(v.resolvedAt ? 'Open again' : 'Mark resolved')}</button>}
        </div>
      )}
      <div className="card pad row">
        <Photo src={v.photo} size="lg" onClick={() => setView(v.photo)} />
        <div style={{ flex: 1 }}><b>{t('Checked in {time}', { time: L.fmtTime(v.time) })}</b><div className="small muted"><Proof v={v} /></div>
        {mine && v.date === today && <PhotoButton className="linkbtn photo-link" onPhoto={(p) => p && actions.updateVisit(v.id, { photo: p })}><Camera size={16} /> {t(v.photo ? 'Retake photo' : 'Add photo')}</PhotoButton>}</div>
      </div>
      <div className="card pad stack">
        <div className="field"><span>{t('Purpose of visit')}</span><div className="chips">{PURPOSES.map((p) => <button key={p} disabled={!mine} className={'chip' + (form.purpose === p ? ' on' : '')} onClick={() => setForm({ ...form, purpose: p })}>{t(p)}</button>)}</div></div>
        <label className="field"><span>{t('Notes')}</span><textarea className="input" disabled={!mine} value={form.notes} onChange={set('notes')} placeholder={t('Who you met, what they said, what they need')} /></label>
        {!mine && <OtherLanguage text={v.notes} />}
        {mine && <div className="row wrap" style={{ gap: 8, alignItems: 'flex-start' }}>
          <DictateButton onText={(x) => setForm((f) => ({ ...f, notes: (f.notes ? f.notes.trimEnd() + ' ' : '') + x }))} />
          <VisitAssist customer={c} form={form} onApply={(sg) => setForm((f) => ({ ...f, notes: sg.notes, purpose: sg.purpose, customerType: sg.customerType, nextStep: sg.nextStep || f.nextStep, followUp: sg.days ? addDays(todayIso(), sg.days) : f.followUp }))} />
        </div>}
        <div className="field"><span>{t('Customer type')}</span><div className="segment">{[['existing', 'Existing'], ['potential', 'Potential']].map(([k, l]) => <button key={k} disabled={!mine} className={form.customerType === k ? 'on' : ''} onClick={() => setForm({ ...form, customerType: k })}>{t(l)}</button>)}</div></div>
        <label className="field"><span>{t('Next step')}</span><input className="input" disabled={!mine} value={form.nextStep} onChange={set('nextStep')} placeholder={t('e.g. Send quotation for tile adhesive')} /></label>
        <div className="field"><span>{t('Follow-up date')}</span>
          {mine && <div className="chips">{[[0, 'None'], [3, 'In 3 days'], [7, 'In 1 week'], [14, 'In 2 weeks']].map(([k, l]) => { const d = k ? addDays(today, k) : ''; return <button key={k} type="button" className={'chip' + (form.followUp === d ? ' on' : '')} onClick={() => setForm({ ...form, followUp: d })}>{t(l)}</button>; })}</div>}
          <input className="input" type="date" aria-label={t('Follow-up date')} disabled={!mine} value={form.followUp} onChange={set('followUp')} />
          {mine && <span className="tiny muted">{v.followUpDone && form.followUp === v.followUp ? t('Marked done on {date}', { date: L.fmtDate(v.followUpDone) }) : t("It shows on your Today page when it's due.")}</span>}
        </div>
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
      <Sheet open={removing} onClose={() => setRemoving(false)} title={t('Remove this check-in?')}>
        <p className="muted" style={{ marginBottom: 16 }}>{t('Use this if you checked in at the wrong customer. It can’t be undone.')}</p>
        <div className="btn-row"><button className="btn" onClick={() => setRemoving(false)}>{t('Cancel')}</button><button className="btn danger" onClick={() => { nav('/s/today', { replace: true }); actions.removeVisit(v.id); actions.toast(t('Check-in removed')); }}><Trash2 size={18} /> {t('Remove')}</button></div>
      </Sheet>
    </div>
  );
}

// Under a note box that can't be edited: the translation, when the note is in another language.
function OtherLanguage({ text }) {
  const { t } = useI18n();
  return text && t(text) === text ? <div className="small"><NoteText text={text} onlyTranslation /></div> : null;
}

// Warns when an order or invoice number is already recorded somewhere else.
export function OrderUsed({ number, exceptId }) {
  const { state } = useStore();
  const L = useI18n();
  const o = orderUsed(state, number, exceptId);
  return o ? <div className="alert amber small"><TriangleAlert size={16} /><div>{L.t('{no} is already recorded by {who} on {date}. Check the number before you save.', { no: o.number, who: L.userName(getUser(state, o.userId)), date: L.fmtDate(o.date) })}</div></div> : null;
}

export function NewOrder() {
  const { id } = useParams();
  const { state, actions } = useStore();
  const nav = useNavigate();
  const L = useI18n();
  const { t } = L;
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
      <PageHeader back title={t('New order')} sub={`${c.name} · ${v.date === todayIso() ? t("from today's visit") : t('From the visit on {date}', { date: L.fmtDate(v.date) })}`} />
      <div className="card pad stack">
        <label className="field"><span>{t('Order or invoice number')}</span><input className="input" value={number} onChange={(e) => setNumber(e.target.value)} placeholder={t('e.g. INV-26114')} autoFocus /></label>
        <OrderUsed number={number} />
        <label className="field"><span>{t('Amount (RM)')}</span><input className="input" inputMode="decimal" value={amount} onChange={(e) => setAmount(e.target.value.replace(/[^0-9.]/g, ''))} placeholder="0.00" /></label>
        <div className="small muted">{t('The number comes from the system that issues the invoice. The app only records it against this visit.')}</div>
      </div>
      <button className="btn primary block" disabled={!ok} onClick={save}><Check size={18} /> {t('Save order')}</button>
    </div>
  );
}

// ---------- Claims ----------
const itemNames = (L, items) => [...new Set(items.map((i) => L.t(ITEM[i.type][0])))].join(L.zh ? '、' : ', ');
// How a salesman reads "this receipt photo was used before".
function usedText(L, me, other, claimId) {
  if (!other.photo) {
    const no = other.number;
    if (other.claim.id === claimId) return L.t('Receipt {no} is used twice in this claim', { no });
    return other.claim.userId === me.id ? L.t('Receipt {no} is already in your claim for {date}', { no, date: L.fmtDate(other.claim.date) }) : L.t("Receipt {no} is already in another salesman's claim", { no });
  }
  if (other.claim.id === claimId) return L.t('The same receipt photo is used twice in this claim');
  return other.claim.userId === me.id ? L.t('This receipt photo is already in your claim for {date}', { date: L.fmtDate(other.claim.date) }) : L.t("This receipt photo is already in another salesman's claim");
}

export function ClaimEditor({ claimId }) {
  const { state, actions } = useStore();
  const me = useMe();
  const nav = useNavigate();
  const L = useI18n();
  const { t, n } = L;
  const params = useParams();
  const [query] = useSearchParams();
  const id = claimId || params.id;
  const today = todayIso();
  const asked = query.get('date');
  const day = asked && asked <= today && asked >= addDays(today, -CLAIM_DAYS) ? asked : today;
  const claim = id ? state.claims.find((c) => c.id === id) : state.claims.find((c) => c.userId === me.id && c.date === day);
  const date = claim ? claim.date : day;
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
  const open = unfinished(state, owner).filter((v) => v.date === date);
  const chk = claim && claimChecks(state, claim);
  const [warn, setWarn] = useState(false);
  // What the accountant would send back, said before sending instead of after.
  const problems = !chk ? [] : [...new Set([
    chk.missing.length && t('Receipt missing for {items}', { items: itemNames(L, chk.missing) }),
    ...chk.usedReceipts.map((x) => usedText(L, me, x.other, claim.id)),
    ...chk.mismatches.map((x) => issueText(L, x.item, x.issue, claim.date)),
    ...chk.usedOrders.map((x) => t('Order number {no} is also recorded on {date}', { no: x.order.number, date: L.fmtDate(x.other.date) })),
    !visits.length && t('No visits logged on this day'),
    open.length && t('{n} not finished, so not counted', { n: n(open.length, 'visit') }),
  ].filter(Boolean))];
  const submit = () => { actions.submitClaim(claim.id); actions.toast(t('Claim sent to the accountant')); nav('/s/claims'); };
  return (
    <div className="stack" style={{ maxWidth: 1100 }}>
      <PageHeader back title={date === today ? t("Today's claim") : t('Claim')} sub={`${L.fmtDate(date)} · ${t(STATUS[status][0])}`} actions={!editable ? <StatusPill s={status} /> : null} />
      {rejection && <div className="alert red"><TriangleAlert size={18} /><div><b>{t('Accountant')}:</b> {rejection.comment ? <NoteText text={rejection.comment} /> : t('Rejected.')} {t('Fix it below and send again.')}</div></div>}
      <div className="split">
        <div className="stack">
          <div className="hero">
            <div className="label">{t('Total to claim')}</div>
            <div className="big xl">{rm(total)}</div>
            <div className="chips-dark"><span>{n(visits.length, 'visit')}</span><span>{n(orders.length, 'order')}</span><span>{n(receipts, 'receipt')}</span></div>
          </div>
          <div>
            <div className="section-h"><h2>{t('Expenses')}</h2>{editable && <button onClick={() => setSheet({ type: 'petrol', any: true })}>{t('Add receipt')}</button>}</div>
            <div className="list">
              {['petrol', 'toll', 'meal'].map((type) => {
                const its = items.filter((i) => i.type === type);
                const [label, Icon] = ITEM[type];
                if (!its.length) return (
                  <div key={type} className="li"><div className="avatar" style={{ borderRadius: 12, background: 'var(--teal-softer)' }}><Icon size={20} /></div><div className="main-t"><div className="t">{t(label)}</div><div className="s">{t('None claimed')}</div></div><b className="muted">{rm(0)}</b></div>
                );
                return its.map((i) => {
                  const needs = needsReceipt(i);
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
          {editable && open.map((v) => <Link key={v.id} to={`/s/visit/${v.id}`} className="alert amber small"><Info size={16} /><div style={{ flex: 1 }}>{t('Finish your visit to {name} so it counts here.', { name: getCustomer(state, v.customerId).name })}</div><ChevronRight size={16} /></Link>)}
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
        <button className="btn primary" style={{ flex: 1, maxWidth: 260 }} disabled={!claim || !items.length} onClick={() => (problems.length ? setWarn(true) : submit())}><Check size={18} /> {claim?.status === 'rejected' ? t('Send again') : t('Submit claim')}</button>
      </div></div>}
      <div className="has-foot mobile-only" />
      <ItemSheet key={sheet ? (sheet.item?.id || sheet.type) : 'none'} sheet={sheet} onClose={() => setSheet(null)} claim={claim} owner={owner} date={date} />
      <PhotoViewer src={view} kind="receipt" onClose={() => setView(null)} />
      <Sheet open={warn} onClose={() => setWarn(false)} title={t('Check before you send')}>
        <div className="stack">
          {problems.map((p) => <div key={p} className="alert amber small"><TriangleAlert size={16} /><div>{p}</div></div>)}
          <p className="small muted">{t('The accountant may send the claim back if this stays.')}</p>
          <div className="btn-row"><button className="btn" onClick={submit}>{t('Send anyway')}</button><button className="btn primary" onClick={() => setWarn(false)}>{t('Go back and fix')}</button></div>
        </div>
      </Sheet>
    </div>
  );
}

export function LogLine({ l }) {
  const { state } = useStore();
  const L = useI18n();
  const { t } = L;
  return <div>{t('{decision} by {who} · {date}', { decision: t(STATUS[l.decision]?.[0] || l.decision), who: L.userName(getUser(state, l.by)), date: L.fmtDate(l.at.slice(0, 10)) })}{l.comment ? <>: “<NoteText text={l.comment} />”</> : ''}</div>;
}

function ItemSheet({ sheet, onClose, claim, owner, date }) {
  const { state, actions } = useStore();
  const me = useMe();
  const L = useI18n();
  const { t } = L;
  const editing = sheet?.item;
  const [type, setType] = useState(editing?.type || sheet?.type || 'petrol');
  const [amount, setAmount] = useState(editing ? String(editing.amount) : '');
  const [receipt, setReceiptOnly] = useState(editing?.receipt || null);
  const [photo, setPhoto] = useState(null); // the larger copy AI reads; never saved
  const [read, setRead] = useState(editing?.read || null);
  const [picked, setPicked] = useState(!sheet?.any); // the kind of expense was chosen by hand
  const ai = useAI();
  const setReceipt = (small, big = null) => { setReceiptOnly(small); setPhoto(big); setRead(null); };
  const fp = useMemo(() => (editing && receipt === editing.receipt ? editing.fp : photoKey(receipt)) || null, [receipt, editing]);
  if (!sheet) return null;
  // With AI the photo comes first, because it fills in the amount.
  const amountField = <label className="field"><span>{t('Amount (RM)')}</span><input className="input" inputMode="decimal" autoFocus={!ai} value={amount} onChange={(e) => setAmount(e.target.value.replace(/[^0-9.]/g, ''))} placeholder="0.00" /></label>;
  const trySample = () => { if (ai) { const p = sampleReceipt(type, date); setReceipt(p, p); } else setReceipt('sample'); };
  const used = receiptUsed(state, { fp, read }, claim?.id, editing?.id);
  const num = Number(amount);
  const asTyped = (a) => a.toFixed(2);
  // An empty amount is filled in from the receipt. Anything already typed stays, with a warning if it differs.
  const onRead = (v) => { setRead(v); if (v.isReceipt && v.amount) setAmount((a) => a || asTyped(v.amount)); if (v.isReceipt && v.type !== 'other' && !picked) setType(v.type); };
  const save = () => {
    const item = { type, amount: Math.round(num * 100) / 100, receipt, fp, read: receipt ? read : null };
    if (editing) actions.updateItem(claim.id, editing.id, item); else actions.addItemToDay(owner, date, item);
    onClose();
  };
  return (
    <Sheet open onClose={onClose} title={editing ? t('Edit expense') : t('Add expense')}>
      <div className="stack">
        <div className="segment">{Object.entries(ITEM).map(([k, [l]]) => <button key={k} className={type === k ? 'on' : ''} onClick={() => { setType(k); setPicked(true); }}>{t(l)}</button>)}</div>
        {!ai && amountField}
        <div className="field"><span>{t('Receipt')}</span>
          <div className="row">
            {receipt ? <Photo src={receipt} kind="receipt" size="lg" /> : null}
            <div className="stack" style={{ flex: 1, gap: 8 }}>
              <PhotoButton className="btn" detail={!!ai} onPhoto={(p, big) => (p ? setReceipt(p, big) : actions.toast(t("That photo couldn't be read")))}><Camera size={18} /> {receipt ? t('Retake') : t('Take photo of receipt')}</PhotoButton>
              {!receipt && <button className="btn ghost sm" onClick={trySample}>{t('Use a sample receipt')}</button>}
              {receipt && <button className="btn ghost sm" onClick={() => setReceipt(null)}>{t('Remove receipt')}</button>}
            </div>
          </div>
          {used && <div className="alert amber small"><TriangleAlert size={16} /><div>{usedText(L, me, used, claim?.id)}</div></div>}
          {ai && !receipt && <span className="tiny muted">{t('AI reads the photo and fills in the amount for you.')}</span>}
          <ReceiptReader receipt={receipt} photo={photo} item={{ type, amount: num || 0, read }} date={date} onRead={onRead} onAmount={(a) => setAmount(asTyped(a))} onType={(k) => { setType(k); setPicked(true); }} />
          {type === 'meal' && <span className="tiny muted">{t("Meals up to RM {n} don't need a receipt.", { n: MEAL_NO_RECEIPT_LIMIT })}</span>}
        </div>
        {ai && amountField}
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
  const [query] = useSearchParams();
  const [pick, setPick] = useState(query.get('new') === '1');
  const today = todayIso();
  const mine = state.claims.filter((c) => c.userId === me.id && (c.status !== 'draft' || c.items.length)).sort((a, b) => b.date.localeCompare(a.date));
  const month = monthKey(today);
  const paid = mine.filter((c) => c.status === 'paid' && c.log.some((l) => l.decision === 'paid' && l.at.slice(0, 7) === month));
  const waiting = mine.filter((c) => c.status === 'submitted' || c.status === 'approved');
  const shown = mine.filter((c) => f === 'all' || c.status === f || (f === 'approved' && c.status === 'paid'));
  return (
    <div className="stack">
      <PageHeader title={t('My claims')} sub={L.monthName(month)} actions={<button className="btn primary sm" data-tour="s-newclaim" onClick={() => setPick(true)}><Plus size={16} /> {t('New claim')}</button>} />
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
      <Sheet open={pick} onClose={() => setPick(false)} title={t('Which day are you claiming for?')}>
        <p className="small muted" style={{ marginBottom: 12 }}>{t('You can claim for today and the past {n} days.', { n: CLAIM_DAYS })}</p>
        <div className="list">
          {claimDays(state, me.id, today).map(({ date, visits, claim }) => (
            <button key={date} className="li" onClick={() => nav(claim ? `/s/claims/${claim.id}` : `/s/claim?date=${date}`)}>
              <div className="main-t"><div className="t">{date === today ? t('Today') : L.fmtDate(date)}</div><div className="s">{visits.length ? n(visits.length, 'visit') : t('No visits')}</div></div>
              {claim ? <StatusPill s={claim.status} /> : visits.length > 0 && <Pill tone="amber">{t('Not claimed yet')}</Pill>}
              <ChevronRight size={18} className="chev" />
            </button>
          ))}
        </div>
      </Sheet>
    </div>
  );
}

// ---------- This week ----------
export function Week() {
  const { state, actions } = useStore();
  const me = useMe();
  const nav = useNavigate();
  const L = useI18n();
  const { t } = L;
  const today = todayIso();
  const days = weekDays(today);
  const wk = weekVisits(state, me.id, today);
  const plans = state.plans.filter((p) => p.userId === me.id && p.date >= days[0] && p.date <= days[5]);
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
      <PageHeader title={t('This week')} sub={`${L.fmtDayMonth(days[0])} – ${L.fmtDayMonth(days[5])}`} />
      <div className="split-even">
        <div className="card pad">
          <span className="small muted">{t('Visits done')}</span>
          <div style={{ fontSize: 34, fontWeight: 700 }}>{wk.length}</div>
          <Bars data={days.map((d) => ({ label: L.dayShort(d), v: wk.filter((v) => v.date === d).length, on: d === today, tone: d === today ? 'amber' : '' }))} />
        </div>
        <div>
          <div className="section-h" style={{ marginTop: 0 }}><h2>{t('Planned customers')}</h2><Link to="/s/plan" data-tour="s-planvisits">{t('Plan visits')}</Link></div>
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
    </div>
  );
}
