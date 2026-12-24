import { useMemo, useState } from 'react';
import { useNavigate, useParams, Link, useSearchParams } from 'react-router-dom';
import { Bell, ChevronRight, TriangleAlert, Download, Phone, Pencil, Search, Copy, Plus, FileSpreadsheet, UserCog } from 'lucide-react';
import { TeamSummary } from '../components/ai.jsx';
import { claimChecks } from '../data/store.jsx';
import { useStore, visitsFor, claimTotal, weekVisits, targetOf, user as getUser, customer as getCustomer, salesmen, ordersForVisits } from '../data/store.jsx';
import { todayIso, nowTime, lastMonths, monthKey, addDays, parse } from '../lib/dates.js';
import { rm, rm0, rmK, sum } from '../lib/format.js';
import { useI18n } from '../lib/i18n.jsx';
import { Avatar, UserAvatar, Pill, PageHeader, Stat, MapView, Bars, Empty } from '../components/ui.jsx';
import { StatusPill, TypePill } from './salesman.jsx';
import { downloadBlob } from '../lib/sheet.js';

const COLORS = { u_jason: '#12786a', u_nurul: '#2563eb', u_weiling: '#c2410c', u_kumar: '#7c3aed' };

function pace(state, u, today) {
  const wk = weekVisits(state, u.id, today).length;
  const tv = visitsFor(state, u.id, today);
  const dayIdx = Math.min(5, (parse(today).getDay() + 6) % 7);
  const expected = (targetOf(u) * (dayIdx + 0.5)) / 6;
  let status = wk >= expected + 2 ? ['teal', 'Ahead'] : wk >= expected - 2.5 ? ['green', 'On track'] : ['amber', 'Behind'];
  if (!tv.length) status = ['red', 'No visits'];
  return { wk, tv, status };
}

export function BToday() {
  const { state } = useStore();
  const nav = useNavigate();
  const L = useI18n();
  const { t, n } = L;
  const today = todayIso();
  const team = salesmen(state).map((u) => ({ u, ...pace(state, u, today) }));
  const allToday = team.flatMap((x) => x.tv);
  const ordersToday = ordersForVisits(state, allToday);
  const out = team.filter((x) => x.tv.length);
  const weekTotal = sum(team, (x) => x.wk);
  const target = sum(team, (x) => targetOf(x.u));
  const silent = team.filter((x) => !x.tv.length);
  return (
    <div className="stack">
      <PageHeader eyebrow={`${L.fmtLong(today)} · ${L.fmtTime(nowTime())}`} title={t('Team today')} actions={<button className="iconbtn" aria-label={t('Notifications')} onClick={() => nav('/b/map')}><Bell size={19} /></button>} />
      <div className="split">
        <div className="stack">
          <div className="hero">
            <div className="grid" style={{ gridTemplateColumns: 'repeat(3, minmax(0,1fr))', gap: 8 }}>
              <div><div className="label">{t('Visits today')}</div><div className="big" style={{ margin: '2px 0 0' }}>{allToday.length}</div></div>
              <div><div className="label">{t('Orders today')}</div><div className="big" style={{ margin: '2px 0 0' }}>{ordersToday.length}</div></div>
              <div><div className="label">{t('Out now')}</div><div className="big" style={{ margin: '2px 0 0' }}>{t('{a} of {b}', { a: out.length, b: team.length })}</div></div>
            </div>
            <div className="row between small" style={{ margin: '12px 0 8px', opacity: 0.9 }}><span>{t('Team week · {a} of {b} visits', { a: weekTotal, b: target })}</span><span>{Math.round((weekTotal / target) * 100)}%</span></div>
            <div className="bar"><i style={{ width: Math.min(100, (weekTotal / target) * 100) + '%' }} /></div>
          </div>
          <TeamSummary facts={summaryFacts(state, team, today)} />
          {silent.map((x) => <div key={x.u.id} className="alert red"><TriangleAlert size={18} /><div>{t('{who} has not checked in at any customer yet today.', { who: L.userName(x.u) })}</div></div>)}
          <div>
            <div className="section-h"><h2>{t('Salesmen')}</h2><Link to="/b/map">{t('See map')}</Link></div>
            <div className="list">
              {team.map(({ u, wk, tv, status }) => {
                const lastV = tv[tv.length - 1];
                return (
                  <button key={u.id} className="li" onClick={() => nav(`/b/team/${u.id}`)}>
                    <UserAvatar u={u} />
                    <div className="main-t"><div className="t">{L.userName(u)}</div><div className="s ellipsis">{tv.length ? `${n(tv.length, 'visit')} · ${t('last at {place}', { place: getCustomer(state, lastV.customerId).name })}` : t('No check-in yet today')}</div></div>
                    <div className="end"><span className="small muted">{t('{a}/{b} week', { a: wk, b: targetOf(u) })}</span><Pill tone={status[0]}>{t(status[1])}</Pill></div>
                    <ChevronRight size={18} className="chev" />
                  </button>
                );
              })}
            </div>
          </div>
        </div>
        <div className="stack desktop-only">
          <div className="card pad">
            <h2 style={{ fontSize: 18, marginBottom: 12 }}>{t('Check-ins today')}</h2>
            <MapView points={allToday.map((v) => ({ lat: v.lat, lng: v.lng, color: COLORS[v.userId] }))} aspect={0.75} labels={false} />
            <Legend team={team} />
          </div>
          <LatestVisits visits={allToday} />
        </div>
      </div>
    </div>
  );
}

function Legend({ team }) {
  const L = useI18n();
  return (
    <div className="row wrap small" style={{ gap: 12, marginTop: 12 }}>
      {team.map(({ u, tv }) => <span key={u.id} className="row" style={{ gap: 6 }}><i style={{ width: 10, height: 10, borderRadius: 5, background: COLORS[u.id], display: 'inline-block' }} />{L.userName(u)} · {tv.length}</span>)}
    </div>
  );
}

function LatestVisits({ visits }) {
  const { state } = useStore();
  const nav = useNavigate();
  const L = useI18n();
  const { t } = L;
  const list = [...visits].sort((a, b) => b.time.localeCompare(a.time));
  return (
    <div>
      <div className="section-h"><h2>{t('Latest check-ins')}</h2><span className="small muted">{list.length}</span></div>
      {list.length ? <div className="list">{list.map((v) => { const c = getCustomer(state, v.customerId); const u = getUser(state, v.userId); return (
        <button key={v.id} className="li" onClick={() => nav(`/b/customers/${c.id}`)}>
          <i style={{ width: 10, height: 10, borderRadius: 5, background: COLORS[v.userId], flex: 'none' }} />
          <div className="main-t"><div className="t ellipsis">{c.name}</div><div className="s ellipsis">{L.userName(u)} · {t(v.purpose)}</div></div>
          <span className="small muted">{L.fmtTime(v.time)}</span>
        </button>
      ); })}</div> : <Empty>{t('No check-ins yet today.')}</Empty>}
    </div>
  );
}

export function BMap() {
  const { state } = useStore();
  const L = useI18n();
  const { t, n } = L;
  const today = todayIso();
  const team = salesmen(state).map((u) => ({ u, tv: visitsFor(state, u.id, today) }));
  const all = team.flatMap((x) => x.tv);
  return (
    <div className="stack">
      <PageHeader title={t('Today map')} sub={`${n(all.length, 'checkin')} · ${t('location is saved only at check-in')}`} />
      <div className="split">
        <div className="card pad">
          <MapView points={all.map((v) => ({ lat: v.lat, lng: v.lng, color: COLORS[v.userId] }))} aspect={0.9} labels={false} />
          <Legend team={team} />
        </div>
        <LatestVisits visits={all} />
      </div>
    </div>
  );
}

function summaryFacts(state, team, today) {
  const waiting = state.claims.filter((c) => c.status === 'submitted').map((c) => ({ c, chk: claimChecks(state, c) }));
  return {
    today,
    salesmen: team.map(({ u, wk, tv }) => {
      const ws = weekVisits(state, u.id, today);
      const ord = ordersForVisits(state, ws);
      const cl = state.claims.filter((c) => c.userId === u.id && ws.some((v) => v.date === c.date) && c.status !== 'draft');
      return { name: `Salesman ${u.num}`, weekVisits: wk, weeklyTarget: targetOf(u), visitsToday: tv.length, ordersThisWeek: ord.length, salesThisWeekRM: Math.round(sum(ord, (o) => o.amount)), claimedThisWeekRM: Math.round(sum(cl, claimTotal)) };
    }),
    claimsWaitingForReview: waiting.length,
    flaggedClaims: waiting.filter((x) => !x.chk.ok).map((x) => ({ salesman: `Salesman ${getUser(state, x.c.userId).num}`, date: x.c.date, amountRM: x.chk.total, visits: x.chk.visits.length, flags: x.chk.flags.map((f) => f.label.replace('{n}', f.vars?.n)) })),
  };
}

function sixMonth(state, userId, since) {
  const visits = state.visits.filter((v) => v.userId === userId && v.date >= since && v.saved !== false);
  const claims = state.claims.filter((c) => c.userId === userId && c.date >= since && c.status !== 'draft' && c.status !== 'rejected');
  const orders = state.orders.filter((o) => o.userId === userId && o.date >= since);
  const claimed = sum(claims, claimTotal);
  return { visits, claims, orders, claimed, sales: sum(orders, (o) => o.amount), potential: visits.filter((v) => v.customerType === 'potential').length };
}

export function Team() {
  const { state } = useStore();
  const nav = useNavigate();
  const L = useI18n();
  const { t, n } = L;
  const today = todayIso();
  const [params] = useSearchParams();
  const [tab, setTab] = useState(params.get('tab') === 'cust' ? 'cust' : 'team');
  const [q, setQ] = useState('');
  const since = addDays(today, -182);
  const team = salesmen(state).map((u) => ({ u, ...pace(state, u, today), six: sixMonth(state, u.id, since) }));
  const customers = state.customers.filter((c) => (c.name + c.area + t(c.area)).toLowerCase().includes(q.toLowerCase())).sort((a, b) => a.name.localeCompare(b.name));
  return (
    <div className="stack">
      <PageHeader title={t('Team')} sub={`${n(team.length, 'salesman')} · ${n(state.customers.length, 'customer')}`} actions={tab === 'team'
        ? <button className="btn sm" onClick={() => nav('/b/users')}><UserCog size={16} /> {t('Manage team')}</button>
        : <><button className="btn sm" onClick={() => nav('/b/customers/import')}><FileSpreadsheet size={16} /> {t('Import')}</button><button className="btn primary sm" onClick={() => nav('/b/customers/new')}><Plus size={16} /> {t('Add')}</button></>} />
      <div className="segment" style={{ maxWidth: 420 }}><button className={tab === 'team' ? 'on' : ''} onClick={() => setTab('team')}>{t('Salesmen')}</button><button className={tab === 'cust' ? 'on' : ''} onClick={() => setTab('cust')}>{t('Customers')}</button></div>
      {tab === 'team' ? (
        <div className="grid" style={{ gridTemplateColumns: 'repeat(auto-fill, minmax(280px, 1fr))' }}>
          {team.map(({ u, wk, status, six }) => (
            <button key={u.id} className="card pad stack" style={{ textAlign: 'left', gap: 10 }} onClick={() => nav(`/b/team/${u.id}`)}>
              <div className="row"><UserAvatar u={u} /><div style={{ flex: 1 }}><b>{L.userName(u)}</b><div className="small muted">{t(u.team)}</div></div><Pill tone={status[0]}>{t(status[1])}</Pill></div>
              <div className="bar light"><i style={{ width: Math.min(100, (wk / targetOf(u)) * 100) + '%' }} /></div>
              <div className="row between small"><span className="muted">{t('This week')}</span><b>{wk} / {targetOf(u)}</b></div>
              <div className="row between small"><span className="muted">{t('6 months')}</span><b>{t('{a} claimed · {b} sales', { a: rm0(six.claimed), b: rmK(six.sales) })}</b></div>
            </button>
          ))}
        </div>
      ) : (
        <>
          <div className="search"><Search size={18} /><input className="input" placeholder={t('Search customer or area')} value={q} onChange={(e) => setQ(e.target.value)} /></div>
          <div className="list">{customers.map((c) => (
            <button key={c.id} className="li" onClick={() => nav(`/b/customers/${c.id}`)}>
              <Avatar name={c.name} />
              <div className="main-t"><div className="t ellipsis">{c.name}</div><div className="s ellipsis">{t(c.area)} · {L.userName(getUser(state, c.ownerId))}</div></div>
              <TypePill type={c.type} /><ChevronRight size={18} className="chev" />
            </button>
          ))}</div>
        </>
      )}
    </div>
  );
}

export function Profile() {
  const { id } = useParams();
  const { state } = useStore();
  const nav = useNavigate();
  const L = useI18n();
  const { t, n } = L;
  const [tab, setTab] = useState('visits');
  const today = todayIso();
  const u = getUser(state, id);
  if (!u) return <Empty>{t('Salesman not found.')}</Empty>;
  const since = addDays(today, -182);
  const six = sixMonth(state, u.id, since);
  const team = salesmen(state).map((x) => sixMonth(state, x.id, since));
  const teamCpv = sum(team, (x) => x.claimed) / Math.max(1, sum(team, (x) => x.visits.length));
  const cpv = six.claimed / Math.max(1, six.visits.length);
  const { wk, status } = pace(state, u, today);
  const visits = [...six.visits].sort((a, b) => (b.date + b.time).localeCompare(a.date + a.time)).slice(0, 20);
  const claims = state.claims.filter((c) => c.userId === u.id && c.status !== 'draft').sort((a, b) => b.date.localeCompare(a.date)).slice(0, 20);
  const custs = state.customers.filter((c) => c.ownerId === u.id);
  return (
    <div className="stack">
      <PageHeader back title={L.userName(u)} sub={t(u.team)} actions={<a className="iconbtn" href={`tel:${u.login.replace(/\s/g, '')}`} aria-label={t('Call')}><Phone size={18} /></a>} />
      <div className="grid g2 g4d">
        <Stat k={t('This week')} v={`${wk} / ${targetOf(u)}`} s={t(status[1])} sTone={status[0] === 'red' ? 'red' : status[0] === 'amber' ? 'amber-ink' : 'green'} />
        <Stat k={t('Cost per visit')} v={rm(cpv)} s={t('Team {amount}', { amount: rm(teamCpv) })} sTone={cpv <= teamCpv ? 'green' : 'amber-ink'} />
        <Stat k={t('Claimed · 6 mo')} v={rm0(six.claimed)} s={n(six.visits.length, 'visit')} />
        <Stat k={t('Orders · 6 mo')} v={rmK(six.sales)} s={n(six.orders.length, 'order')} />
      </div>
      <div className="segment" style={{ maxWidth: 480 }}>{[['visits', 'Visits'], ['claims', 'Claims'], ['customers', 'Customers']].map(([k, l]) => <button key={k} className={tab === k ? 'on' : ''} onClick={() => setTab(k)}>{t(l)}</button>)}</div>
      {tab === 'visits' && <div className="grid" style={{ gridTemplateColumns: 'repeat(auto-fill, minmax(300px, 1fr))' }}>{visits.map((v) => {
        const c = getCustomer(state, v.customerId); const o = state.orders.filter((x) => x.visitId === v.id);
        return (
          <button key={v.id} className="card pad stack" style={{ gap: 6, textAlign: 'left' }} onClick={() => nav(`/b/visit/${v.id}`)}>
            <div className="row between"><span className="small muted">{L.relDay(v.date, today)}, {L.fmtTime(v.time)}</span>{o.length ? <Pill tone="green">{n(o.length, 'order')}</Pill> : v.customerType === 'potential' ? <Pill tone="grey">{t('Potential')}</Pill> : null}</div>
            <b>{c.name}</b>
            <div className="small" style={{ color: 'var(--ink-2)' }}>{v.notes ? t(v.notes) : t('{purpose} visit', { purpose: t(v.purpose) })}</div>
            {v.nextStep && <div className="small" style={{ background: 'var(--grey-soft)', borderRadius: 8, padding: '6px 10px' }}><Pencil size={13} style={{ color: 'var(--teal)', verticalAlign: -2 }} /> {t('Next: {step}', { step: t(v.nextStep) })}</div>}
          </button>
        );
      })}</div>}
      {tab === 'claims' && <div className="list">{claims.map((c) => (
        <div key={c.id} className="li"><div className="main-t"><div className="t">{L.fmtDate(c.date)}</div><div className="s">{n(visitsFor(state, c.userId, c.date).length, 'visit')}</div></div><div className="end"><b>{rm(claimTotal(c))}</b><StatusPill s={c.status} /></div></div>
      ))}</div>}
      {tab === 'customers' && <div className="list">{custs.map((c) => (
        <button key={c.id} className="li" onClick={() => nav(`/b/customers/${c.id}`)}><Avatar name={c.name} /><div className="main-t"><div className="t ellipsis">{c.name}</div><div className="s">{t(c.area)}</div></div><TypePill type={c.type} /><ChevronRight size={18} className="chev" /></button>
      ))}</div>}
    </div>
  );
}

export function Reports() {
  const { state } = useStore();
  const L = useI18n();
  const { t, n } = L;
  const today = todayIso();
  const months = lastMonths(today, 6);
  const since = months[0] + '-01';
  const [copied, setCopied] = useState(false);
  const data = useMemo(() => {
    const team = salesmen(state).map((u) => ({ u, ...sixMonth(state, u.id, since) }));
    const byMonth = months.map((m) => {
      const claimed = sum(state.claims.filter((c) => monthKey(c.date) === m && c.status !== 'draft' && c.status !== 'rejected'), claimTotal);
      const sales = sum(state.orders.filter((o) => monthKey(o.date) === m), (o) => o.amount);
      return { m, claimed, sales, ratio: claimed ? sales / claimed : 0 };
    });
    return { team, byMonth };
  }, [state, since]);
  const claimed = sum(data.team, (x) => x.claimed), sales = sum(data.team, (x) => x.sales), visits = sum(data.team, (x) => x.visits.length);
  const first = data.byMonth[0].ratio, last = data.byMonth[data.byMonth.length - 1].ratio;
  const head = ['Salesman', 'Claimed RM', 'Visits', 'Potential met', 'Orders', 'Sales RM', 'Cost per visit RM', 'Sales per RM 1 claimed'].map((h) => t(h));
  const csv = [head, ...data.team.map((x) => [L.userName(x.u), x.claimed.toFixed(2), x.visits.length, x.potential, x.orders.length, x.sales.toFixed(2), (x.claimed / Math.max(1, x.visits.length)).toFixed(2), (x.sales / Math.max(1, x.claimed)).toFixed(2)])].map((r) => r.join(',')).join('\n');
  const download = () => downloadBlob(new Blob(['\ufeff' + csv], { type: 'text/csv;charset=utf-8' }), `6-month-report-${today}.csv`);
  const copy = async () => { try { await navigator.clipboard.writeText(csv); setCopied(true); setTimeout(() => setCopied(false), 2000); } catch { /* blocked */ } };
  const range = `${L.monthShort(months[0])} – ${L.monthShort(months[5])} ${L.zh ? today.slice(0, 4) + '年' : today.slice(0, 4)}`;
  return (
    <div className="stack">
      <PageHeader title={t('6-month report')} sub={`${range} · ${n(data.team.length, 'salesman')} · ${t('sample figures')}`} actions={<><button className="iconbtn" aria-label={t('Copy CSV')} onClick={copy}><Copy size={18} /></button><button className="iconbtn" aria-label={t('Download CSV')} onClick={download}><Download size={18} /></button></>} />
      {copied && <div className="alert teal small">{t('Report copied as CSV.')}</div>}
      <div className="grid g2 g4d">
        <Stat k={t('Claimed')} v={rmK(claimed)} s={n(visits, 'visit')} />
        <Stat k={t('Sales')} v={rmK(sales)} s={t('RM {x} per RM 1 claimed', { x: (sales / Math.max(1, claimed)).toFixed(2) })} sTone="green" />
        <Stat k={t('Cost per visit')} v={rm(claimed / Math.max(1, visits))} s={t('Petrol, toll and meals')} />
        <Stat k={t('Potential met')} v={sum(data.team, (x) => x.potential)} s={t('Visits to potential customers')} />
      </div>
      <div className="card pad">
        <b style={{ fontSize: 16 }}>{t('Sales for every RM 1 claimed')}</b>
        <div className="small muted">{t('RM of sales from visits, per RM 1 of petrol, toll and meals')}</div>
        <Bars height={170} fmt={(v) => v.toFixed(2)} data={data.byMonth.map((x, i) => ({ label: L.monthShort(x.m), v: +x.ratio.toFixed(2), on: i === 5, tone: i === 5 ? '' : 'soft' }))} />
        <div className="small" style={{ color: last >= first ? 'var(--green)' : 'var(--amber-ink)', marginTop: 8 }}>
          {t(last >= first ? 'Up from RM {x} in {month}' : 'Down from RM {x} in {month}', { x: first.toFixed(2), month: L.monthShort(months[0]) })}{monthKey(today) === months[5] ? ` ${t('({month} is month to date)', { month: L.monthShort(months[5]) })}` : ''}
        </div>
      </div>
      <div className="grid" style={{ gridTemplateColumns: 'repeat(auto-fill, minmax(290px, 1fr))' }}>
        {[...data.team].sort((a, b) => b.visits.length - a.visits.length).map((x) => (
          <Link key={x.u.id} to={`/b/team/${x.u.id}`} className="card pad stack" style={{ gap: 12 }}>
            <div className="row"><UserAvatar u={x.u} /><div><b>{L.userName(x.u)}</b><div className="small muted">{n(x.visits.length, 'visit')} · {t('{n} potential met', { n: x.potential })}</div></div></div>
            <div className="grid" style={{ gridTemplateColumns: 'repeat(3, minmax(0,1fr))', gap: 8 }}>
              {[['Claimed', rm0(x.claimed)], ['Sales', rm0(x.sales)], ['Per visit', rm(x.claimed / Math.max(1, x.visits.length))]].map(([k, v]) => <div key={k} style={{ background: 'var(--grey-soft)', borderRadius: 10, padding: '8px', whiteSpace: 'nowrap' }}><div className="tiny muted">{t(k)}</div><b className="small">{v}</b></div>)}
            </div>
          </Link>
        ))}
      </div>
    </div>
  );
}
