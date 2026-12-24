import { useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { Calendar, Check, ChevronRight, Pencil, Search, Trash2 } from 'lucide-react';
import { useStore, useMe, visitsFor, customer as getCustomer, salesmen, toFollowUp } from '../data/store.jsx';
import { todayIso, nowTime, weekDays, addDays, parse, pad } from '../lib/dates.js';
import { useI18n } from '../lib/i18n.jsx';
import { UserAvatar, Pill, PageHeader, Sheet, Empty } from '../components/ui.jsx';
import { usePlan, dueText } from './salesman.jsx';

const GAP = 90; // minutes between visits when several are added at once
const LAST = 18 * 60; // suggested times stop at 6 PM
const toMin = (tm) => { const [h, m] = tm.split(':').map(Number); return h * 60 + m; };
const toTime = (min) => `${pad(Math.floor(min / 60))}:${pad(min % 60)}`;

// Suggested times: 90 minutes apart, after the last planned visit, and never earlier than now.
export function suggestTimes(taken, count, date) {
  let at = taken.length ? Math.max(...taken.map(toMin)) + GAP : 9 * 60;
  if (date === todayIso()) at = Math.max(at, Math.ceil(toMin(nowTime()) / 30) * 30);
  return Array.from({ length: count }, (_, i) => toTime(Math.min(at + i * GAP, Math.max(LAST, Math.min(at, 23 * 60 + 30)))));
}

// This week or next week, then the day, with the number of planned visits on each.
function DayPicker({ date, onPick, count, from }) {
  const L = useI18n();
  const { t, n } = L;
  const today = todayIso();
  const thisWeek = weekDays(today), nextWeek = weekDays(addDays(today, 7));
  const isNext = nextWeek.includes(date);
  const open = (d) => !from || d >= from;
  const pickWeek = (days) => onPick(days.includes(today) ? today : days.find(open));
  return (
    <div className="stack" style={{ gap: 10 }}>
      <div className="segment" style={{ maxWidth: 420 }}>
        <button className={isNext ? '' : 'on'} aria-pressed={!isNext} disabled={!thisWeek.some(open)} onClick={() => pickWeek(thisWeek)}>{t('This week')}</button>
        <button className={isNext ? 'on' : ''} aria-pressed={isNext} onClick={() => pickWeek(nextWeek)}>{t('Next week')}</button>
      </div>
      <div className="days">
        {(isNext ? nextWeek : thisWeek).map((d) => (
          <button key={d} className={'day' + (d === date ? ' on' : '')} aria-pressed={d === date} aria-label={`${L.fmtLong(d)}, ${n(count(d), 'visit')}`} disabled={!open(d)} onClick={() => onPick(d)}>
            <span>{L.dayShort(d)}</span><b>{parse(d).getDate()}</b><i>{count(d) || '–'}</i>
          </button>
        ))}
      </div>
    </div>
  );
}

// ---------- Salesman: plan visits ----------
export function PlanVisits() {
  const { state, actions } = useStore();
  const me = useMe();
  const L = useI18n();
  const { t, n } = L;
  const [params] = useSearchParams();
  const today = todayIso();
  const days = [...weekDays(today), ...weekDays(addDays(today, 7))].filter((d) => d >= today);
  const mine = state.customers.filter((c) => c.ownerId === me.id);
  const [date, setDate] = useState(() => (days.includes(params.get('date')) ? params.get('date') : days[0]));
  const [picked, setPicked] = useState(() => mine.filter((c) => c.id === params.get('add')).map((c) => c.id));
  const [q, setQ] = useState('');
  const [area, setArea] = useState('');
  const [editing, setEditing] = useState(null);

  const myPlans = state.plans.filter((p) => p.userId === me.id);
  const dayPlans = myPlans.filter((p) => p.date === date).sort((a, b) => a.time.localeCompare(b.time));
  const visited = new Set(visitsFor(state, me.id, date).map((v) => v.customerId));
  const planned = new Set(dayPlans.map((p) => p.customerId));
  const toAdd = picked.filter((id) => !planned.has(id));
  const last = {};
  state.visits.forEach((v) => { if (v.saved !== false && v.date > (last[v.customerId] || '')) last[v.customerId] = v.date; });
  const areas = [...new Set(mine.map((c) => c.area))].sort();
  const due = new Map(toFollowUp(state, me.id, date).map((x) => [x.c.id, x]));
  const list = mine
    .filter((c) => (!area || c.area === area) && `${c.name} ${c.area} ${t(c.area)}`.toLowerCase().includes(q.trim().toLowerCase()))
    .sort((a, b) => (due.has(b.id) ? 1 : 0) - (due.has(a.id) ? 1 : 0) || (last[a.id] || '').localeCompare(last[b.id] || '') || a.name.localeCompare(b.name));

  const toggle = (id) => setPicked((s) => (s.includes(id) ? s.filter((x) => x !== id) : [...s, id]));
  const add = () => {
    const times = suggestTimes(dayPlans.map((p) => p.time), toAdd.length, date);
    actions.addPlans(toAdd.map((customerId, i) => ({ userId: me.id, customerId, date, time: times[i] })));
    actions.toast(t('{n} added to {day}', { n: n(toAdd.length, 'customer'), day: L.fmtDate(date) }));
    setPicked([]);
  };

  return (
    <div className={'stack' + (toAdd.length ? ' has-foot' : '')}>
      <PageHeader back title={t('Plan visits')} sub={t('Choose a day, then tick who to visit.')} />
      <DayPicker date={date} onPick={setDate} from={today} count={(d) => myPlans.filter((p) => p.date === d).length} />
      <div className="split-even">
        <div>
          <div className="section-h" style={{ marginTop: 0 }}><h2>{L.fmtLong(date)}</h2><span className="small muted">{n(dayPlans.length, 'visit')}</span></div>
          {dayPlans.length ? (
            <div className="list">
              {dayPlans.map((p) => {
                const c = getCustomer(state, p.customerId);
                const body = <><b className="plan-time">{L.fmtTime(p.time)}</b><div className="main-t"><div className="t ellipsis">{c.name}</div><div className="s ellipsis">{t(c.area)}</div></div></>;
                return visited.has(p.customerId)
                  ? <div key={p.id} className="li">{body}<Pill tone="green">{t('Visited')}</Pill></div>
                  : <button key={p.id} className="li" aria-label={t('Change visit to {name}', { name: c.name })} onClick={() => setEditing(p)}>{body}<Pencil size={16} className="chev" /></button>;
              })}
            </div>
          ) : <Empty icon={Calendar}>{t('Nothing planned for this day yet.')}</Empty>}
        </div>
        <div className="stack" style={{ gap: 10 }}>
          <div className="section-h" style={{ margin: '0 2px' }}><h2>{t('Add customers')}</h2><span className="small muted">{t(due.size ? 'Follow-ups first' : 'Longest since last visit first')}</span></div>
          <div className="row">
            <div className="search" style={{ flex: 1.5 }}><Search size={18} /><input className="input" aria-label={t('Search name or area')} placeholder={t('Search')} value={q} onChange={(e) => setQ(e.target.value)} /></div>
            <select className="input select" style={{ flex: 1 }} aria-label={t('Area')} value={area} onChange={(e) => setArea(e.target.value)}><option value="">{t('All areas')}</option>{areas.map((a) => <option key={a} value={a}>{t(a)}</option>)}</select>
          </div>
          {list.length ? (
            <div className="list">
              {list.map((c) => {
                const has = planned.has(c.id);
                const f = due.get(c.id);
                return (
                  <label key={c.id} className="li" style={{ cursor: has ? 'default' : 'pointer' }}>
                    <input type="checkbox" className="check" style={{ flex: 'none', margin: 0 }} checked={has || picked.includes(c.id)} disabled={has} onChange={() => toggle(c.id)} />
                    <div className="main-t"><div className="t ellipsis">{c.name}</div><div className="s ellipsis">{t(c.area)} · {last[c.id] ? t('last visit {when}', { when: L.relDay(last[c.id], today) }) : t('not visited yet')}</div>{f && <div className="s warn-t">{[f.complaint ? t('Open complaint') : dueText(L, f.due, today), t(f.v.nextStep)].filter(Boolean).join(' · ')}</div>}</div>
                    {has ? <Pill tone="teal">{t('Planned')}</Pill> : c.type === 'potential' ? <Pill tone="grey" nodot>{t('Potential')}</Pill> : null}
                  </label>
                );
              })}
            </div>
          ) : <Empty icon={Search}>{t('No customers match.')}</Empty>}
        </div>
      </div>
      {toAdd.length > 0 && (
        <div className="sticky-foot plan-foot"><div className="inner">
          <button className="btn" onClick={() => setPicked([])}>{t('Clear')}</button>
          <button className="btn primary" style={{ flex: 1 }} onClick={add}><Check size={18} /> {t('Add {n} to {day}', { n: toAdd.length, day: L.fmtDate(date) })}</button>
        </div></div>
      )}
      {editing && <EditPlan key={editing.id} plan={editing} days={days} onClose={() => setEditing(null)} />}
    </div>
  );
}

function EditPlan({ plan, days, onClose }) {
  const { state, actions } = useStore();
  const L = useI18n();
  const { t } = L;
  const [date, setDate] = useState(plan.date);
  const [time, setTime] = useState(plan.time);
  const c = getCustomer(state, plan.customerId);
  const clash = state.plans.some((p) => p.id !== plan.id && p.userId === plan.userId && p.customerId === plan.customerId && p.date === date);
  return (
    <Sheet open onClose={onClose} title={c.name}>
      <div className="stack">
        <div className="grid g2">
          <label className="field"><span>{t('Day')}</span><select className="input select" value={date} onChange={(e) => setDate(e.target.value)}>{days.map((d) => <option key={d} value={d}>{L.fmtDate(d)}</option>)}</select></label>
          <label className="field"><span>{t('Time')}</span><input className="input" type="time" value={time} onChange={(e) => setTime(e.target.value)} /></label>
        </div>
        {clash && <div className="alert amber small">{t('This customer is already planned for that day.')}</div>}
        <div className="btn-row">
          <button className="btn danger" onClick={() => { actions.removePlan(plan.id); actions.toast(t('Removed from your plan')); onClose(); }}><Trash2 size={18} /> {t('Remove')}</button>
          <button className="btn primary" disabled={!time || clash} onClick={() => { actions.updatePlan(plan.id, { date, time }); actions.toast(t('Saved')); onClose(); }}><Check size={18} /> {t('Save')}</button>
        </div>
      </div>
    </Sheet>
  );
}

// ---------- Boss: everyone's plan, view only ----------
export function TeamPlans() {
  const { state } = useStore();
  const L = useI18n();
  const { t } = L;
  const today = todayIso();
  const both = [...weekDays(today), ...weekDays(addDays(today, 7))];
  const [date, setDate] = useState(both.find((d) => d >= today));
  const team = salesmen(state);
  const ids = new Set(team.map((u) => u.id));
  return (
    <div className="stack">
      <PageHeader back="/b/today" title={t('Visit plans')} sub={t('Salesmen plan their own visits. You can view them here.')} />
      <DayPicker date={date} onPick={setDate} count={(d) => state.plans.filter((p) => ids.has(p.userId) && p.date === d).length} />
      <div className="section-h" style={{ marginBottom: 0 }}><h2>{L.fmtLong(date)}</h2></div>
      <div className="grid" style={{ gridTemplateColumns: 'repeat(auto-fill, minmax(min(100%, 340px), 1fr))', alignItems: 'start' }}>
        {team.map((u) => <SalesmanPlan key={u.id} u={u} date={date} />)}
      </div>
    </div>
  );
}

function SalesmanPlan({ u, date }) {
  const { state } = useStore();
  const nav = useNavigate();
  const L = useI18n();
  const { t, n } = L;
  const { rows } = usePlan(state, u.id, date);
  const past = date < todayIso();
  const mark = (r) => (r.status === 'visited' ? ['green', r.unplanned ? 'Visited · extra' : 'Visited'] : r.status === 'open' ? ['amber', 'Checked in'] : past ? ['red', 'Missed'] : ['grey', 'Planned']);
  return (
    <div className="list">
      <div className="li"><UserAvatar u={u} /><div className="main-t"><div className="t">{L.userName(u)}</div><div className="s">{t('{n} planned', { n: n(rows.filter((r) => !r.unplanned).length, 'visit') })}</div></div></div>
      {rows.length ? rows.map((r) => (
        <button key={r.plan.id} className="li" onClick={() => nav(`/b/customers/${r.c.id}`)}>
          <b className="plan-time">{L.fmtTime(r.plan.time)}</b>
          <div className="main-t"><div className="t">{r.c.name}</div><div className="s ellipsis">{t(r.c.area)}</div></div>
          <Pill tone={mark(r)[0]}>{t(mark(r)[1])}</Pill>
          <ChevronRight size={18} className="chev" />
        </button>
      )) : <div className="li small muted">{t('Nothing planned for this day yet.')}</div>}
    </div>
  );
}
