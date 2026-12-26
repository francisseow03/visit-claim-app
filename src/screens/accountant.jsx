import { useMemo, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { Search, Check, X, ChevronRight, TriangleAlert, Download, Copy, Printer, CircleCheck, Banknote } from 'lucide-react';
import { useStore, useMe, claimChecks, claimTotal, user as getUser, customer as getCustomer, salesmen, onMap, MEAL_NO_RECEIPT_LIMIT, HIGH_PER_VISIT } from '../data/store.jsx';
import { todayIso, monthKey, lastMonths } from '../lib/dates.js';
import { rm, rm0, sum } from '../lib/format.js';
import { useI18n } from '../lib/i18n.jsx';
import { UserAvatar, Pill, PageHeader, Stat, Photo, PhotoViewer, MapView, Empty, Proof, OffMap } from '../components/ui.jsx';
import { ReadReceipts, issueText, ITEM_NAME } from '../components/receipts.jsx';
import { StatusPill, LogLine } from './salesman.jsx';
import { downloadBlob } from '../lib/sheet.js';

function FlagPills({ chk }) {
  const { t } = useI18n();
  return chk.flags.length ? chk.flags.map((f) => <Pill key={f.key} tone={f.tone}>{t(f.label, f.vars)}</Pill>) : <Pill tone="green">{t('Looks good')}</Pill>;
}

export function Review() {
  const { state, actions } = useStore();
  const me = useMe();
  const nav = useNavigate();
  const L = useI18n();
  const { t, n } = L;
  const today = todayIso();
  const [f, setF] = useState('all');
  const [q, setQ] = useState('');
  const [who, setWho] = useState('all');
  const [sel, setSel] = useState(() => new Set());
  const waiting = useMemo(() => state.claims.filter((c) => c.status === 'submitted').sort((a, b) => a.date.localeCompare(b.date)).map((c) => ({ c, chk: claimChecks(state, c), u: getUser(state, c.userId) })), [state]);
  const look = waiting.filter((x) => !x.chk.ok);
  const good = waiting.filter((x) => x.chk.ok);
  const month = monthKey(today);
  const approvedMonth = state.claims.filter((c) => (c.status === 'approved' || c.status === 'paid') && c.log.some((l) => l.decision === 'approved' && l.at.slice(0, 7) === month));
  const monthVisits = sum(approvedMonth, (c) => claimChecks(state, c).visits.length);
  const submitted = (c) => (c.submittedAt ? `${L.relDay(c.submittedAt.slice(0, 10), today)} ${L.fmtTime(c.submittedAt.slice(11, 16))}` : '');
  const shown = waiting.filter((x) => (f === 'all' || (f === 'look' ? !x.chk.ok : x.chk.ok)) && (who === 'all' || x.c.userId === who) && (L.userName(x.u) + ' ' + L.fmtDate(x.c.date)).toLowerCase().includes(q.toLowerCase()));
  const toggle = (id) => { const s = new Set(sel); s.has(id) ? s.delete(id) : s.add(id); setSel(s); };
  const selIds = [...sel].filter((id) => waiting.some((x) => x.c.id === id));
  const approveSel = () => { actions.decide(selIds, me.id, 'approved'); actions.toast(t('{n} approved', { n: n(selIds.length, 'claim') })); setSel(new Set()); };
  return (
    <div className="stack" style={{ gap: 18 }}>
      <PageHeader title={t('Claims to review')} sub={t('{n} waiting · oldest first · every claim shows the visits behind it', { n: n(waiting.length, 'claim') })}
        actions={<>
          <div className="search desktop-only" style={{ width: 260 }}><Search size={18} /><input className="input" placeholder={t('Search salesman or date')} value={q} onChange={(e) => setQ(e.target.value)} /></div>
          <button className="btn primary" disabled={!selIds.length} onClick={approveSel}><Check size={18} /> {t('Approve selected ({n})', { n: selIds.length })}</button>
        </>} />
      <div className="grid g2 g4d" data-tour="a-stats">
        <Stat k={t('Waiting')} v={rm(sum(waiting, (x) => x.chk.total))} s={t('{claims} from {people}', { claims: n(waiting.length, 'claim'), people: n(new Set(waiting.map((x) => x.c.userId)).size, 'salesman') })} />
        <Stat k={t('Needs a look')} v={look.length} s={look.length ? t('Proof, receipts or amount to check') : t('Nothing flagged')} sTone={look.length ? 'red' : null} />
        <Stat k={t('Approved this month')} v={rm0(sum(approvedMonth, claimTotal))} s={n(approvedMonth.length, 'claim')} sTone="green" />
        <Stat k={t('Cost per visit')} v={monthVisits ? rm(sum(approvedMonth, claimTotal) / monthVisits) : '–'} s={t('{month} average', { month: L.monthOnly(month) })} />
      </div>
      <div className="row between wrap" style={{ gap: 10 }}>
        <div className="chips" data-tour="a-filter">{[['all', 'All', waiting.length], ['look', 'Needs a look', look.length], ['good', 'Looks good', good.length]].map(([k, l, c]) => <button key={k} className={'chip' + (f === k ? ' on' : '')} onClick={() => setF(k)}>{t(l)} {c}</button>)}</div>
        <select className="input select" style={{ width: 'auto', height: 40, fontSize: 14 }} value={who} onChange={(e) => setWho(e.target.value)} aria-label={t('Salesman')}>
          <option value="all">{t('All salesmen')}</option>{salesmen(state).map((u) => <option key={u.id} value={u.id}>{L.userName(u)}</option>)}
        </select>
      </div>
      <div className="search mobile-only"><Search size={18} /><input className="input" placeholder={t('Search salesman or date')} value={q} onChange={(e) => setQ(e.target.value)} /></div>
      {!shown.length ? <Empty icon={CircleCheck}>{t('Nothing waiting here. New claims show up as salesmen submit them.')}</Empty> : (
        <>
          <div className="card desktop-only" data-tour="a-list" style={{ overflow: 'hidden' }}>
            <table className="table review">
              <thead><tr><th style={{ width: 44 }}></th><th>{t('Salesman')}</th><th>{t('Claim date')}</th><th className="num-c">{t('Visits')}</th><th className="num-c">{t('Orders')}</th><th className="num-c">{t('Amount')}</th><th>{t('Checks')}</th><th>{t('Submitted')}</th><th></th></tr></thead>
              <tbody>
                {shown.map(({ c, chk, u }) => (
                  <tr key={c.id} className={'click' + (sel.has(c.id) ? ' sel' : '')} onClick={() => nav(`/a/claims/${c.id}`)}>
                    <td onClick={(e) => e.stopPropagation()}><input type="checkbox" className="check" checked={sel.has(c.id)} onChange={() => toggle(c.id)} aria-label={`${L.userName(u)} ${L.fmtDate(c.date)}`} /></td>
                    <td><div className="row"><UserAvatar u={u} sm /><b className="semi">{L.userName(u)}</b></div></td>
                    <td>{L.fmtDate(c.date)}</td>
                    <td className="num-c">{chk.visits.length}</td>
                    <td className="num-c">{chk.orders.length}</td>
                    <td className="num-c bold">{rm(chk.total)}</td>
                    <td><div className="row" style={{ gap: 4, flexWrap: 'wrap' }}><FlagPills chk={chk} /></div></td>
                    <td className="muted">{submitted(c)}</td>
                    <td><ChevronRight size={18} className="chev" /></td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <div className="stack mobile-only" data-tour="a-list" style={{ gap: 10 }}>
            {shown.map(({ c, chk, u }) => (
              <div key={c.id} className="card pad row" style={{ alignItems: 'flex-start', background: sel.has(c.id) ? 'var(--teal-softer)' : undefined }}>
                <input type="checkbox" className="check" style={{ marginTop: 10 }} checked={sel.has(c.id)} onChange={() => toggle(c.id)} aria-label={L.userName(u)} />
                <button style={{ flex: 1, textAlign: 'left', border: 0, background: 'none', padding: 0 }} onClick={() => nav(`/a/claims/${c.id}`)}>
                  <div className="row between"><b>{L.userName(u)}</b><b>{rm(chk.total)}</b></div>
                  <div className="small muted">{L.fmtDate(c.date)} · {n(chk.visits.length, 'visit')} · {n(chk.orders.length, 'order')}</div>
                  <div className="row" style={{ gap: 4, flexWrap: 'wrap', marginTop: 8 }}><FlagPills chk={chk} /></div>
                </button>
              </div>
            ))}
          </div>
        </>
      )}
    </div>
  );
}

export function ClaimDetail() {
  const { id } = useParams();
  const { state, actions } = useStore();
  const me = useMe();
  const nav = useNavigate();
  const L = useI18n();
  const { t, n } = L;
  const [comment, setComment] = useState('');
  const [needComment, setNeedComment] = useState(false);
  const [view, setView] = useState(null);
  const c = state.claims.find((x) => x.id === id);
  if (!c) return <Empty>{t('Claim not found.')}</Empty>;
  const u = getUser(state, c.userId);
  const who = L.userName(u);
  const chk = claimChecks(state, c);
  const by = (type) => sum(c.items.filter((i) => i.type === type), (i) => i.amount);
  const receiptItems = c.items.filter((i) => i.receipt);
  const missing = c.items.filter((i) => !i.receipt);
  const needReceipt = chk.missing;
  const { proof } = chk;
  const list = (items) => [...new Set(items.map((i) => t(ITEM_NAME[i.type])))].join(L.zh ? '、' : ', ');
  const decide = (d) => {
    if (d === 'rejected' && !comment.trim()) { setNeedComment(true); return; }
    actions.decide([c.id], me.id, d, comment.trim());
    actions.toast(d === 'approved' ? t('Claim approved') : d === 'paid' ? t('Marked as paid') : t('Claim sent back to {who}', { who }));
    nav(d === 'paid' ? '/a/claims' : '/a/review');
  };
  const matched = receiptItems.filter((i) => i.read && i.read.amount && !chk.mismatches.some((x) => x.item === i)).length;
  const perVisit = chk.visits.length ? chk.total / chk.visits.length : 0;
  const checks = [
    chk.visits.length ? [true, t('{n} logged on the same day', { n: n(chk.visits.length, 'visit') })] : [false, t('No visits logged on this day')],
    needReceipt.length ? [false, t('Receipt missing for {items}', { items: list(needReceipt) })] : [true, receiptItems.length ? t('{n} attached ({items})', { n: n(receiptItems.length, 'receipt'), items: list(receiptItems) }) : t('{n} attached', { n: n(0, 'receipt') })],
    chk.visits.length ? (perVisit > HIGH_PER_VISIT ? [false, t('{amount} per visit is high', { amount: rm(perVisit) })] : [true, t('{amount} per visit', { amount: rm(perVisit) })]) : null,
    ...chk.usedReceipts.map(({ item, other }) => {
      const vars = { item: t(ITEM_NAME[item.type]), no: other.number, who: L.userName(getUser(state, other.claim.userId)), date: L.fmtDate(other.claim.date) };
      if (other.claim.id === c.id) return [false, other.photo ? t('The same receipt photo is used twice in this claim') : t('Receipt {no} is used twice in this claim', vars)];
      return [false, other.photo ? t('{item} receipt is the same photo as {who}, {date}', vars) : t('{item} receipt {no} was already claimed by {who}, {date}', vars), `/a/claims/${other.claim.id}`];
    }),
    ...chk.mismatches.map(({ item, issue }) => [false, issueText(L, item, issue, c.date)]),
    matched ? [true, t('{n} read: amount, date and type match', { n: n(matched, 'receipt') })] : null,
    ...chk.usedOrders.map(({ order, other }) => {
      const oc = state.claims.find((x) => x.userId === other.userId && x.date === other.date && x.status !== 'draft');
      return [false, t('Order {no} is also recorded by {who}, {date}', { no: order.number, who: L.userName(getUser(state, other.userId)), date: L.fmtDate(other.date) }), oc && oc.id !== c.id ? `/a/claims/${oc.id}` : null];
    }),
    proof.far ? [false, t('{n} far from the customer', { n: n(proof.far, 'checkin') })] : null,
    proof.none ? [false, t('{n} without a confirmed location', { n: n(proof.none, 'checkin') })] : null,
    chk.visits.length && !proof.far && !proof.none && !proof.nopin ? [true, t('Every check-in was at the customer')] : null,
    proof.nopin ? ['warn', t("{n} can't be checked: the customer's exact location wasn't set", { n: n(proof.nopin, 'checkin') })] : null,
    proof.noPhoto ? ['warn', t('{n} without a photo', { n: n(proof.noPhoto, 'checkin') })] : null,
    ...missing.filter((i) => i.type === 'meal' && i.amount <= MEAL_NO_RECEIPT_LIMIT).map((i) => ['warn', t('Meal {amount} has no receipt (under RM {n} limit)', { amount: rm0(i.amount), n: MEAL_NO_RECEIPT_LIMIT })]),
    c.km ? [true, t('About {n} km driven', { n: c.km })] : null,
  ].filter((x, i, all) => x && all.findIndex((y) => y && y[1] === x[1]) === i);
  const canDecide = c.status === 'submitted';
  return (
    <div className="stack" style={{ gap: 18 }}>
      <PageHeader back eyebrow={c.submittedAt ? t('Submitted {date} at {time}', { date: L.fmtDate(c.submittedAt.slice(0, 10)), time: L.fmtTime(c.submittedAt.slice(11, 16)) }) : null} title={`${who} · ${L.fmtDate(c.date)}`} sub={`${t(u.team)} · ${t('claim #{id}', { id: c.id.toUpperCase().slice(-6) })}`}
        actions={canDecide ? <span className="desktop-only row"><button className="btn danger" onClick={() => decide('rejected')}><X size={18} /> {t('Reject')}</button><button className="btn primary" onClick={() => decide('approved')}><Check size={18} /> {t('Approve claim')}</button></span>
          : c.status === 'approved' ? <span className="row"><StatusPill s={c.status} /><button className="btn primary sm" onClick={() => decide('paid')}><Banknote size={16} /> {t('Mark paid')}</button></span> : <StatusPill s={c.status} />} />
      <div className="split">
        <div className="card" style={{ overflow: 'hidden' }}>
          <div className="row between pad"><h2 style={{ fontSize: 18 }}>{t('Proof of visits')}</h2><Pill tone={chk.visits.length ? 'green' : 'red'}>{n(chk.visits.length, 'visit')} · {n(chk.orders.length, 'order')}</Pill></div>
          {chk.visits.length > 0 && <div style={{ padding: '0 16px 12px' }}><MapView points={onMap(state, chk.visits).map((v) => ({ lat: v.lat, lng: v.lng, n: chk.visits.indexOf(v) + 1 }))} aspect={0.42} labels={false} /><OffMap state={state} visits={chk.visits} /></div>}
          {chk.visits.length ? chk.visits.map((v, i) => {
            const cu = getCustomer(state, v.customerId);
            const o = chk.orders.filter((x) => x.visitId === v.id);
            return (
              <div key={v.id} className="li" style={{ borderTop: '1px solid var(--line)' }}>
                <span className="num">{i + 1}</span>
                <div className="main-t"><div className="t ellipsis">{cu.name}</div><div className="s ellipsis">{t(cu.area)} · {t(v.purpose)}{o.length ? ` · ${t('order {amount}', { amount: rm0(sum(o, (x) => x.amount)) })}` : ''}</div><div className="s"><Proof v={v} /></div></div>
                <span className="small muted">{L.fmtTime(v.time)}</span>
                <Photo src={v.photo} size="sm" onClick={() => setView({ src: v.photo, kind: 'shop' })} alt={t('Check-in photo')} />
              </div>
            );
          }) : <div className="pad"><div className="alert red"><TriangleAlert size={18} /><div>{t('{who} logged no customer visits on {date}.', { who, date: L.fmtDate(c.date) })}</div></div></div>}
        </div>
        <div className="stack" style={{ gap: 18 }}>
          <div className="card pad">
            <div className="small muted">{t('Claim total')}</div>
            <div style={{ fontSize: 34, fontWeight: 700, borderBottom: '1px solid var(--line)', paddingBottom: 10, marginBottom: 8 }}>{rm(chk.total)}</div>
            {['petrol', 'toll', 'meal'].map((k) => <div key={k} className="row between small" style={{ padding: '5px 0' }}><span className="muted">{t(ITEM_NAME[k])}</span><b>{rm(by(k))}</b></div>)}
            {receiptItems.length > 0 && <div className="row" style={{ marginTop: 10, gap: 8 }}>{receiptItems.map((i) => <Photo key={i.id} src={i.receipt} kind="receipt" size="sm" onClick={() => setView({ src: i.receipt, kind: 'receipt' })} />)}</div>}
          </div>
          <div className="card pad stack" style={{ gap: 10 }}>
            <b>{t('Automatic checks')}</b>
            <ReadReceipts claim={c} />
            {checks.map(([ok, label, to], k) => (
              <div key={k} className="row small">
                <span className="avatar sm" style={{ width: 26, height: 26, background: ok === true ? 'var(--green-soft)' : ok === 'warn' ? 'var(--amber-soft)' : 'var(--red-soft)', color: ok === true ? 'var(--green)' : ok === 'warn' ? 'var(--amber-ink)' : 'var(--red)' }}>{ok === true ? <Check size={14} /> : <TriangleAlert size={14} />}</span><span>{label}{to && <> <Link to={to} style={{ textDecoration: 'underline', fontWeight: 600 }}>{t('Open it')}</Link></>}</span>
              </div>
            ))}
          </div>
          {canDecide ? (
            <div className="card pad stack" style={{ gap: 8 }}>
              <b>{t('Comment to salesman')}</b><span className="tiny muted">{t('Needed if you reject')}</span>
              <textarea className="input" style={{ minHeight: 70 }} value={comment} onChange={(e) => { setComment(e.target.value); setNeedComment(false); }} placeholder={t('Add a note if you reject or adjust')} />
              {needComment && <span className="small" style={{ color: 'var(--red)' }}>{t('Write what needs fixing, so {who} knows what to change.', { who })}</span>}
            </div>
          ) : (
            <div className="card pad small stack" style={{ gap: 6 }}>
              <b>{t('History')}</b>
              {c.log.map((l, k) => <LogLine key={k} l={l} />)}
              {!c.log.length && <div className="muted">{t('No decisions yet.')}</div>}
            </div>
          )}
        </div>
      </div>
      {canDecide && <div className="sticky-foot mobile-only"><div className="inner"><button className="btn danger" onClick={() => decide('rejected')}><X size={18} /> {t('Reject')}</button><button className="btn primary" style={{ flex: 1 }} onClick={() => decide('approved')}><Check size={18} /> {t('Approve claim')}</button></div></div>}
      <div className="has-foot mobile-only" />
      <PhotoViewer src={view?.src} kind={view?.kind} onClose={() => setView(null)} />
    </div>
  );
}

export function AllClaims() {
  const { state, actions } = useStore();
  const me = useMe();
  const nav = useNavigate();
  const L = useI18n();
  const { t, n } = L;
  const [f, setF] = useState('all');
  const [who, setWho] = useState('all');
  const [limit, setLimit] = useState(40);
  const list = state.claims.filter((c) => c.status !== 'draft' && (f === 'all' || c.status === f) && (who === 'all' || c.userId === who)).sort((a, b) => b.date.localeCompare(a.date) || a.userId.localeCompare(b.userId));
  const approved = state.claims.filter((c) => c.status === 'approved');
  return (
    <div className="stack" style={{ gap: 18 }}>
      <PageHeader title={t('All claims')} sub={`${n(list.length, 'claim')} · ${t('last 6 months')}`} actions={approved.length ? <button className="btn" onClick={() => { actions.decide(approved.map((c) => c.id), me.id, 'paid'); actions.toast(t('{n} marked as paid', { n: n(approved.length, 'claim') })); }}>{t('Mark {n} approved as paid', { n: approved.length })}</button> : null} />
      <div className="row between wrap" style={{ gap: 10 }}>
        <div className="chips">{[['all', 'All'], ['submitted', 'Submitted'], ['approved', 'Approved'], ['paid', 'Paid'], ['rejected', 'Rejected']].map(([k, l]) => <button key={k} className={'chip' + (f === k ? ' on' : '')} onClick={() => setF(k)}>{t(l)}</button>)}</div>
        <select className="input select" style={{ width: 'auto', height: 40, fontSize: 14 }} value={who} onChange={(e) => setWho(e.target.value)} aria-label={t('Salesman')}><option value="all">{t('All salesmen')}</option>{salesmen(state).map((u) => <option key={u.id} value={u.id}>{L.userName(u)}</option>)}</select>
      </div>
      <div className="list" data-tour="a-all">
        {list.slice(0, limit).map((c) => { const u = getUser(state, c.userId); return (
          <button key={c.id} className="li" onClick={() => nav(`/a/claims/${c.id}`)}>
            <UserAvatar u={u} sm />
            <div className="main-t"><div className="t ellipsis">{L.userName(u)}</div><div className="s">{L.fmtDate(c.date)}</div></div>
            <div className="end"><b>{rm(claimTotal(c))}</b><StatusPill s={c.status} /></div>
            <ChevronRight size={18} className="chev" />
          </button>
        ); })}
      </div>
      {list.length > limit && <button className="btn block" onClick={() => setLimit(limit + 60)}>{t('Show more')}</button>}
    </div>
  );
}

export function ExportPage() {
  const { state } = useStore();
  const L = useI18n();
  const { t, n } = L;
  const today = todayIso();
  const months = lastMonths(today, 6).reverse();
  const [m, setM] = useState(months[0]);
  const [copied, setCopied] = useState(false);
  const rows = state.claims.filter((c) => (c.status === 'approved' || c.status === 'paid') && monthKey(c.date) === m).sort((a, b) => a.date.localeCompare(b.date) || a.userId.localeCompare(b.userId));
  const lines = rows.map((c) => {
    const chk = claimChecks(state, c); const u = getUser(state, c.userId);
    const by = (k) => sum(c.items.filter((i) => i.type === k), (i) => i.amount).toFixed(2);
    return [c.date, L.userName(u), by('petrol'), by('toll'), by('meal'), chk.total.toFixed(2), chk.visits.length, chk.orders.length, sum(chk.orders, (o) => o.amount).toFixed(2), t({ approved: 'Approved', paid: 'Paid' }[c.status]), chk.visits.map((v) => getCustomer(state, v.customerId).name).join('; ')];
  });
  const head = ['Date', 'Salesman', 'Petrol', 'Toll', 'Meal', 'Total RM', 'Visits', 'Orders', 'Order value RM', 'Status', 'Customers visited'].map((h) => t(h));
  const csv = [head, ...lines].map((r) => r.map((x) => { const s = String(x); return /[",;\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s; }).join(',')).join('\n');
  const download = () => downloadBlob(new Blob(['\ufeff' + csv], { type: 'text/csv;charset=utf-8' }), `claims-${m}.csv`);
  const copy = async () => { try { await navigator.clipboard.writeText(csv); setCopied(true); setTimeout(() => setCopied(false), 2000); } catch { setCopied(false); } };
  const byRep = salesmen(state).map((u) => { const mine = rows.filter((c) => c.userId === u.id); return { u, cnt: mine.length, total: sum(mine, claimTotal), visits: sum(mine, (c) => claimChecks(state, c).visits.length) }; });
  const totalVisits = sum(byRep, (x) => x.visits);
  return (
    <div className="stack" style={{ gap: 18 }}>
      <PageHeader title={t('Month-end export')} sub={t('Approved and paid claims, with the visits behind each one')} actions={<span className="row no-print" data-tour="a-download"><button className="btn" onClick={() => { try { window.print(); } catch { /* blocked */ } }}><Printer size={18} /> PDF</button><button className="btn primary" onClick={download}><Download size={18} /> CSV</button></span>} />
      <div className="row wrap no-print" data-tour="a-month" style={{ gap: 10 }}>
        <select className="input select" style={{ width: 'auto' }} value={m} onChange={(e) => setM(e.target.value)} aria-label={t('Month')}>{months.map((x) => <option key={x} value={x}>{L.monthName(x)}</option>)}</select>
        <button className="btn" onClick={copy}><Copy size={18} /> {copied ? t('Copied') : t('Copy CSV')}</button>
      </div>
      <div className="grid g2 g4d">
        <Stat k={t('Claims')} v={rows.length} s={L.monthName(m)} />
        <Stat k={t('Total')} v={rm0(sum(rows, claimTotal))} s={t('Petrol, toll and meals')} />
        <Stat k={t('Visits behind them')} v={totalVisits} s={rows.length ? t('{amount} per visit', { amount: rm(sum(rows, claimTotal) / Math.max(1, totalVisits)) }) : '–'} />
        <Stat k={t('Still unpaid')} v={rows.filter((c) => c.status === 'approved').length} s={t('Approved, not yet paid')} />
      </div>
      <div className="card" style={{ overflowX: 'auto' }}>
        <table className="table">
          <thead><tr><th>{t('Salesman')}</th><th className="num-c">{t('Claims')}</th><th className="num-c">{t('Visits')}</th><th className="num-c">{t('Total')}</th></tr></thead>
          <tbody>{byRep.map((x) => <tr key={x.u.id}><td><b className="semi">{L.userName(x.u)}</b></td><td className="num-c">{x.cnt}</td><td className="num-c">{x.visits}</td><td className="num-c bold">{rm(x.total)}</td></tr>)}</tbody>
        </table>
      </div>
      <details className="card pad">
        <summary className="semi" style={{ cursor: 'pointer' }}>{t('Preview the CSV ({n})', { n: n(rows.length, 'row') })}</summary>
        <pre style={{ fontSize: 12, overflowX: 'auto', marginTop: 12, whiteSpace: 'pre' }}>{csv.split('\n').slice(0, 15).join('\n')}{rows.length > 14 ? '\n…' : ''}</pre>
      </details>
    </div>
  );
}
