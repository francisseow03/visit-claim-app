import { useMemo, useRef, useState } from 'react';
import { useNavigate, useParams, Link } from 'react-router-dom';
import { Check, Navigation, TriangleAlert, Upload, Download, FileSpreadsheet, Trash2, ShoppingBag, ChevronRight, Plus, UserPlus, Info, Pencil, RotateCcw } from 'lucide-react';
import { useStore, useMe, customer as getCustomer, user as getUser, salesmen, targetOf, weekVisits } from '../data/store.jsx';
import { todayIso } from '../lib/dates.js';
import { rm } from '../lib/format.js';
import { useI18n } from '../lib/i18n.jsx';
import { ZH } from '../lib/zh.js';
import { areaCenter, AREA_LIST } from '../data/seed.js';
import { Avatar, UserAvatar, Pill, PageHeader, Sheet, Empty, useGeo } from '../components/ui.jsx';
import { readSheetFile, makeXlsx, toCsv, downloadBlob } from '../lib/sheet.js';
import { TypePill } from './salesman.jsx';

// ---------- Matching helpers shared by the customer form and the import ----------
const normName = (s) => String(s || '').toLowerCase().replace(/\b(sdn\.?\s*bhd\.?|bhd\.?|plt|enterprise|ent\.?)\b/g, '').replace(/[^a-z0-9\u4e00-\u9fff]/g, '');
const digits = (s) => String(s || '').replace(/\D/g, '');
export function findDuplicate(customers, { name, phone }, exceptId) {
  const n = normName(name), d = digits(phone);
  return customers.find((c) => c.id !== exceptId && ((n && normName(c.name) === n) || (d.length >= 7 && digits(c.phone) === d)));
}
const AREA_BY_TEXT = new Map(AREA_LIST.flatMap((a) => [[a.toLowerCase(), a], [ZH[a], a]]));
export function matchArea(text, address) {
  const s = String(text || '').trim();
  if (AREA_BY_TEXT.has(s.toLowerCase())) return AREA_BY_TEXT.get(s.toLowerCase());
  const hay = `${s} ${address || ''}`.toLowerCase();
  const hit = AREA_LIST.find((a) => hay.includes(a.toLowerCase()) || hay.includes(ZH[a]));
  return hit || s;
}
const locFor = (area) => { const [lat, lng] = areaCenter(AREA_LIST.includes(area) ? area : 'Johor Bahru'); return [+(lat + (Math.random() - 0.5) * 0.01).toFixed(5), +(lng + (Math.random() - 0.5) * 0.01).toFixed(5)]; };

// ---------- Add or edit a customer ----------
export function CustomerForm({ boss }) {
  const { id } = useParams();
  const { state, actions } = useStore();
  const me = useMe();
  const nav = useNavigate();
  const L = useI18n();
  const { t } = L;
  const editing = id ? getCustomer(state, id) : null;
  const base = boss ? '/b/customers' : '/s/customers';
  const [geo, locate] = useGeo();
  const [form, setForm] = useState(() => editing
    ? { name: editing.name, area: editing.area, address: editing.address || '', contact: editing.contact || '', phone: editing.phone || '', email: editing.email || '', type: editing.type, ownerId: editing.ownerId, notes: editing.notes || '' }
    : { name: '', area: 'Skudai', address: '', contact: '', phone: '', email: '', type: 'potential', ownerId: boss ? salesmen(state)[0]?.id : me.id, notes: '' });
  const [tried, setTried] = useState(false);
  if (id && !editing) return <Empty>{t('Customer not found.')}</Empty>;
  const set = (k) => (e) => setForm({ ...form, [k]: e.target.value });
  const dup = findDuplicate(state.customers, form, editing?.id);
  const missing = !form.name.trim();
  const save = () => {
    setTried(true);
    if (missing) return;
    const patch = { ...form, name: form.name.trim(), address: form.address.trim() || t(form.area) };
    if (geo.status === 'ok') Object.assign(patch, { lat: geo.lat, lng: geo.lng });
    if (editing) {
      if (patch.area !== editing.area && geo.status !== 'ok') { const [lat, lng] = locFor(patch.area); Object.assign(patch, { lat, lng }); }
      actions.updateCustomer(editing.id, patch); actions.toast(t('Customer saved')); nav(`${base}/${editing.id}`, { replace: true });
    } else {
      if (geo.status !== 'ok') { const [lat, lng] = locFor(patch.area); Object.assign(patch, { lat, lng }); }
      const nid = actions.addCustomer(patch); actions.toast(t('Customer added')); nav(`${base}/${nid}`, { replace: true });
    }
  };
  const areas = AREA_LIST.includes(form.area) ? AREA_LIST : [form.area, ...AREA_LIST];
  return (
    <div className="stack" style={{ maxWidth: 900 }}>
      <PageHeader back title={editing ? t('Edit customer') : t('Add customer')} sub={editing ? editing.name : t('Fill in what you know. Only the company name is needed.')} />
      <div className="split">
        <div className="stack">
          <div className="card pad stack">
            <b>{t('Company')}</b>
            <label className="field"><span>{t('Company name')} *</span><input className="input" value={form.name} onChange={set('name')} placeholder={t('e.g. Kedai Hardware Maju')} />{tried && missing && <span className="small" style={{ color: 'var(--red)' }}>{t('Company name is needed.')}</span>}</label>
            <div className="field"><span>{t('Customer type')}</span><div className="segment">{[['existing', 'Existing'], ['potential', 'Potential']].map(([k, l]) => <button key={k} className={form.type === k ? 'on' : ''} onClick={() => setForm({ ...form, type: k })}>{t(l)}</button>)}</div></div>
            {boss && <label className="field"><span>{t('Looked after by')}</span><select className="input select" value={form.ownerId} onChange={set('ownerId')}>{salesmen(state).map((u) => <option key={u.id} value={u.id}>{L.userName(u)}</option>)}</select></label>}
          </div>
          <div className="card pad stack">
            <b>{t('Contact')}</b>
            <div className="grid g2">
              <label className="field"><span>{t('Contact person')}</span><input className="input" value={form.contact} onChange={set('contact')} /></label>
              <label className="field"><span>{t('Phone')}</span><input className="input" inputMode="tel" value={form.phone} onChange={set('phone')} /></label>
            </div>
            <label className="field"><span>{t('Email')}</span><input className="input" type="email" inputMode="email" value={form.email} onChange={set('email')} /></label>
          </div>
          <div className="card pad stack">
            <b>{t('Location')}</b>
            <label className="field"><span>{t('Area')}</span><select className="input select" value={form.area} onChange={set('area')}>{areas.map((a) => <option key={a} value={a}>{t(a)}</option>)}</select></label>
            <label className="field"><span>{t('Address')}</span><textarea className="input" style={{ minHeight: 70 }} value={form.address} onChange={set('address')} /></label>
            <button className="btn" onClick={locate}><Navigation size={16} /> {geo.status === 'ok' ? t('Location saved (±{m} m)', { m: geo.acc }) : geo.status === 'finding' ? t('Finding location…') : t("I'm at the shop: use my location")}</button>
            {(geo.status === 'denied' || geo.status === 'none') && <p className="tiny muted">{t("Location isn't available here, so the pin goes in the middle of {area}.", { area: t(form.area) })}</p>}
          </div>
          <div className="card pad stack">
            <label className="field"><span>{t('Notes')}</span><textarea className="input" style={{ minHeight: 70 }} value={form.notes} onChange={set('notes')} placeholder={t('e.g. Opens 9 AM, ask for the store manager')} /></label>
          </div>
        </div>
        <div className="stack">
          {dup && <div className="alert amber"><TriangleAlert size={18} /><div>{t('This looks like {name}, already in your list.', { name: dup.name })} <Link to={`${base}/${dup.id}`} style={{ textDecoration: 'underline' }}>{t('Open it')}</Link></div></div>}
          <div className="card pad stack" style={{ gap: 6 }}>
            <span className="tiny muted">{t('Preview')}</span>
            <div className="row"><Avatar name={form.name || '?'} /><div style={{ flex: 1 }}><b>{form.name || t('Company name')}</b><div className="small muted">{t(form.area)}{form.contact ? ' · ' + form.contact : ''}</div></div><TypePill type={form.type} /></div>
            {form.phone && <div className="small muted">{form.phone}</div>}
            {form.email && <div className="small muted">{form.email}</div>}
          </div>
          {!editing && <Link to={`${base}/import`} className="card pad row"><FileSpreadsheet size={22} style={{ color: 'var(--teal)' }} /><div style={{ flex: 1 }}><b>{t('Have a list?')}</b><div className="small muted">{t('Import many customers at once from Excel or CSV')}</div></div><ChevronRight size={18} className="chev" /></Link>}
        </div>
      </div>
      <div className="sticky-foot"><div className="inner"><button className="btn" onClick={() => nav(-1)}>{t('Cancel')}</button><button className="btn primary" style={{ flex: 1 }} onClick={save}><Check size={18} /> {editing ? t('Save changes') : t('Save customer')}</button></div></div>
      <div className="has-foot mobile-only" />
    </div>
  );
}

// ---------- Order detail ----------
export function OrderDetail({ boss }) {
  const { id } = useParams();
  const { state, actions } = useStore();
  const me = useMe();
  const nav = useNavigate();
  const L = useI18n();
  const { t } = L;
  const o = state.orders.find((x) => x.id === id);
  const [form, setForm] = useState(() => o && { number: o.number, amount: String(o.amount) });
  const [confirm, setConfirm] = useState(false);
  if (!o) return <Empty>{t('Order not found.')}</Empty>;
  const c = getCustomer(state, o.customerId);
  const v = state.visits.find((x) => x.id === o.visitId);
  const mine = !boss && o.userId === me.id;
  const changed = form.number.trim() !== o.number || Number(form.amount) !== o.amount;
  const ok = form.number.trim() && Number(form.amount) > 0;
  return (
    <div className="stack" style={{ maxWidth: 720 }}>
      <PageHeader back title={t('Order {no}', { no: o.number })} sub={`${c.name} · ${L.fmtDate(o.date)}`} />
      <div className="hero"><div className="label">{t('Order amount')}</div><div className="big xl">{rm(o.amount)}</div><div className="chips-dark"><span>{L.userName(getUser(state, o.userId))}</span><span>{L.fmtDate(o.date)}</span></div></div>
      <div className="list">
        <Link to={`${boss ? '/b' : '/s'}/customers/${c.id}`} className="li"><Avatar name={c.name} /><div className="main-t"><div className="t ellipsis">{c.name}</div><div className="s">{t('Customer')} · {t(c.area)}</div></div><ChevronRight size={18} className="chev" /></Link>
        {v && <Link to={`${boss ? '/b' : '/s'}/visit/${v.id}`} className="li"><span className="avatar" style={{ borderRadius: 12 }}><ShoppingBag size={18} /></span><div className="main-t"><div className="t">{t('From the visit on {date}', { date: L.fmtDate(v.date) })}</div><div className="s">{t('checked in {time}', { time: L.fmtTime(v.time) })} · {t(v.purpose)}</div></div><ChevronRight size={18} className="chev" /></Link>}
      </div>
      {mine ? (
        <div className="card pad stack">
          <b>{t('Edit order')}</b>
          <label className="field"><span>{t('Order or invoice number')}</span><input className="input" value={form.number} onChange={(e) => setForm({ ...form, number: e.target.value })} /></label>
          <label className="field"><span>{t('Amount (RM)')}</span><input className="input" inputMode="decimal" value={form.amount} onChange={(e) => setForm({ ...form, amount: e.target.value.replace(/[^0-9.]/g, '') })} /></label>
          <div className="btn-row">
            <button className="btn danger" style={{ flex: '0 0 auto' }} onClick={() => setConfirm(true)} aria-label={t('Delete order')}><Trash2 size={18} /></button>
            <button className="btn primary" disabled={!changed || !ok} onClick={() => { actions.updateOrder(o.id, { number: form.number.trim(), amount: Math.round(Number(form.amount) * 100) / 100 }); actions.toast(t('Order saved')); }}><Check size={18} /> {t('Save changes')}</button>
          </div>
        </div>
      ) : <div className="alert grey small"><Info size={16} /><div>{t('Only the salesman who made this order can change it.')}</div></div>}
      <Sheet open={confirm} onClose={() => setConfirm(false)} title={t('Delete this order?')}>
        <p className="muted" style={{ marginBottom: 16 }}>{t('It comes off the visit and out of the sales figures.')}</p>
        <div className="btn-row"><button className="btn" onClick={() => setConfirm(false)}>{t('Cancel')}</button><button className="btn danger" onClick={() => { actions.removeOrder(o.id); actions.toast(t('Order deleted')); nav(-1); }}><Trash2 size={18} /> {t('Delete')}</button></div>
      </Sheet>
    </div>
  );
}

// ---------- Boss: manage the team ----------
export function TeamAdmin() {
  const { state } = useStore();
  const nav = useNavigate();
  const L = useI18n();
  const { t } = L;
  const today = todayIso();
  const people = [...state.users].sort((a, b) => (a.role === 'salesman' ? 0 : 1) - (b.role === 'salesman' ? 0 : 1) || (a.num || 0) - (b.num || 0));
  return (
    <div className="stack" style={{ maxWidth: 900 }}>
      <PageHeader back="/b/team" title={t('Manage team')} sub={t('Logins, weekly targets and who can use the app')} actions={<button className="btn primary sm" onClick={() => nav('/b/users/new')}><UserPlus size={16} /> {t('Add salesman')}</button>} />
      <div className="list">
        {people.map((u) => (
          <button key={u.id} className="li" onClick={() => nav(`/b/users/${u.id}`)}>
            <UserAvatar u={u} />
            <div className="main-t"><div className="t">{L.userName(u)}</div><div className="s ellipsis">{u.login}{u.role === 'salesman' ? ` · ${t('target {n} visits', { n: targetOf(u) })} · ${t('{a} this week', { a: weekVisits(state, u.id, today).length })}` : ''}</div></div>
            {u.active === false ? <Pill tone="red">{t('Switched off')}</Pill> : <Pill tone="green">{t('Can log in')}</Pill>}
            <ChevronRight size={18} className="chev" />
          </button>
        ))}
      </div>
      <div className="alert grey small"><Info size={16} /><div>{t('In the real app, each person gets their own password by SMS or email. Here every account uses demo1234.')}</div></div>
    </div>
  );
}

export function UserForm() {
  const { id } = useParams();
  const { state, actions } = useStore();
  const me = useMe();
  const nav = useNavigate();
  const L = useI18n();
  const { t } = L;
  const u = id ? getUser(state, id) : null;
  const nextNum = Math.max(0, ...state.users.filter((x) => x.role === 'salesman').map((x) => x.num || 0)) + 1;
  const [form, setForm] = useState(() => (u ? { login: u.login, team: u.team, target: String(targetOf(u)), active: u.active !== false } : { login: '', team: 'Johor team', target: '20', active: true }));
  const [moveTo, setMoveTo] = useState('');
  if (id && !u) return <Empty>{t('Salesman not found.')}</Empty>;
  const isSales = !u || u.role === 'salesman';
  const taken = state.users.some((x) => x.id !== u?.id && x.login.replace(/[\s-]/g, '').toLowerCase() === form.login.replace(/[\s-]/g, '').toLowerCase());
  const ok = form.login.trim() && !taken && (!isSales || Number(form.target) > 0);
  const theirs = u ? state.customers.filter((c) => c.ownerId === u.id) : [];
  const save = () => {
    const patch = { login: form.login.trim(), team: form.team.trim() || 'Johor team', active: u?.id === me.id ? true : form.active };
    if (isSales) patch.target = Math.round(Number(form.target));
    if (u) { actions.updateUser(u.id, patch); actions.toast(t('Saved')); nav('/b/users'); } else { actions.addUser({ ...patch, role: 'salesman', num: nextNum }); actions.toast(t('{who} added', { who: L.userName({ role: 'salesman', num: nextNum }) })); nav('/b/users'); }
  };
  return (
    <div className="stack" style={{ maxWidth: 720 }}>
      <PageHeader back="/b/users" title={u ? L.userName(u) : t('Add salesman')} sub={u ? t(u.team) : t('They become {who}', { who: L.userName({ role: 'salesman', num: nextNum }) })} />
      <div className="card pad stack">
        <label className="field"><span>{t('Phone number or email')}</span><input className="input" value={form.login} onChange={(e) => setForm({ ...form, login: e.target.value })} placeholder="012-345 6789" />{taken && <span className="small" style={{ color: 'var(--red)' }}>{t('Another account already uses this login.')}</span>}</label>
        <label className="field"><span>{t('Team')}</span><input className="input" value={t(form.team) === form.team ? form.team : t(form.team)} onChange={(e) => setForm({ ...form, team: e.target.value })} /></label>
        {isSales && <label className="field"><span>{t('Weekly visit target')}</span><input className="input" inputMode="numeric" value={form.target} onChange={(e) => setForm({ ...form, target: e.target.value.replace(/\D/g, '') })} /></label>}
        {u && u.id !== me.id && <div className="row between"><div><b>{t('Can log in')}</b><div className="small muted">{t('Switch off when someone leaves. Their visits and claims stay.')}</div></div><button className={'toggle' + (form.active ? ' on' : '')} aria-pressed={form.active} aria-label={t('Can log in')} onClick={() => setForm({ ...form, active: !form.active })} /></div>}
      </div>
      {u && isSales && theirs.length > 0 && (
        <div className="card pad stack">
          <b>{t('Their customers ({n})', { n: theirs.length })}</b>
          <div className="small muted">{t('Move all of them to another salesman, for example when someone leaves.')}</div>
          <div className="row">
            <select className="input select" value={moveTo} onChange={(e) => setMoveTo(e.target.value)}><option value="">{t('Choose a salesman')}</option>{salesmen(state).filter((x) => x.id !== u.id).map((x) => <option key={x.id} value={x.id}>{L.userName(x)}</option>)}</select>
            <button className="btn" disabled={!moveTo} onClick={() => { theirs.forEach((c) => actions.updateCustomer(c.id, { ownerId: moveTo })); actions.toast(t('{n} moved', { n: L.n(theirs.length, 'customer') })); setMoveTo(''); }}>{t('Move')}</button>
          </div>
        </div>
      )}
      <button className="btn primary block" disabled={!ok} onClick={save}><Check size={18} /> {u ? t('Save changes') : t('Add salesman')}</button>
    </div>
  );
}

// ---------- Import a customer list ----------
const FIELDS = [
  { k: 'name', label: 'Company name', need: true, words: ['company name', 'company', 'customer name', 'customer', 'shop', 'name', '公司名称', '公司', '客户名称', '客户', '店名', 'nama syarikat', 'syarikat', 'nama'] },
  { k: 'area', label: 'Area', words: ['area', 'town', 'city', 'location', '地区', '地方', '城市', 'kawasan', 'bandar'] },
  { k: 'address', label: 'Address', words: ['address', '地址', 'alamat'] },
  { k: 'contact', label: 'Contact person', words: ['contact person', 'contact name', 'person', 'pic', '联系人', '负责人'] },
  { k: 'phone', label: 'Phone', words: ['phone', 'tel', 'mobile', 'hp', 'contact no', '电话', '手机', 'telefon'] },
  { k: 'email', label: 'Email', words: ['email', 'e-mail', '电邮', '邮箱', 'emel'] },
  { k: 'type', label: 'Customer type', words: ['customer type', 'type', 'status', '客户类型', '类型', 'jenis'] },
  { k: 'owner', label: 'Salesman', boss: true, words: ['salesman', 'sales rep', 'rep', 'assigned to', '业务员', 'jurujual'] },
];
const TEMPLATE = [
  ['Company name 公司名称', 'Area 地区', 'Address 地址', 'Contact person 联系人', 'Phone 电话', 'Email 电邮', 'Customer type 客户类型'],
  ['Kedai Hardware Maju', 'Skudai', '18, Jalan Ros 2, Skudai', 'Mr Lee', '07-556 1234', '', 'Existing'],
  ['Syarikat Cat Indah', 'Kulai', '5, Jalan Indah 1, Kulai', 'Encik Ali', '07-663 4455', '', 'Potential'],
];
const SAMPLE = [
  ['Company name', 'Area', 'Address', 'Contact person', 'Phone', 'Customer type'],
  ['Kedai Hardware Maju', 'Skudai', '18, Jalan Ros 2, Skudai', 'Mr Lee', '07-556 1234', 'Existing'],
  ['Syarikat Cat Indah', '古来', '5, Jalan Indah 1, Kulai', 'Encik Ali', '07-663 4455', 'Potential'],
  ['Tan Brothers Trading', 'Skudai', '', 'Mr Tan', '', 'Existing'],
  ['Jaya Tiles Centre', 'Senai', '22, Jalan Seroja 3, Senai', 'Ms Wong', '012-778 9900', ''],
  ['Kedai Hardware Maju', 'Skudai', '', 'Mr Lee', '', ''],
  ['', 'Tebrau', 'Jalan Harmoni 4', 'Mr Ng', '016-221 3344', 'Potential'],
  ['Indah Paint & Hardware', '', '9, Jalan Mutiara 1, Indahpura', 'Mr Ong', '07-660 1122', '潜在客户'],
];
const guessType = (s, fallback) => (/potential|prospect|lead|潜|bakal|baru/i.test(s) ? 'potential' : /exist|current|regular|active|现有|老|sedia/i.test(s) ? 'existing' : fallback);

export function ImportCustomers({ boss }) {
  const { state, actions } = useStore();
  const me = useMe();
  const nav = useNavigate();
  const L = useI18n();
  const { t, n } = L;
  const fileRef = useRef(null);
  const base = boss ? '/b/customers' : '/s/customers';
  const [sheet, setSheet] = useState(null); // { name, rows }
  const [err, setErr] = useState('');
  const [map, setMap] = useState({});
  const [defType, setDefType] = useState('potential');
  const [defOwner, setDefOwner] = useState(boss ? salesmen(state)[0]?.id : me.id);
  const [dupMode, setDupMode] = useState('skip');
  const [off, setOff] = useState(() => new Set());
  const [done, setDone] = useState(null);
  const fields = FIELDS.filter((f) => !f.boss || boss);

  const load = (name, rows) => {
    setErr('');
    const head = (rows[0] || []).map((h) => String(h).trim().toLowerCase());
    if (rows.length < 2) { setErr(t('The file has no rows under the heading row.')); return; }
    const m = {}, used = new Set();
    // Exact column names first, then names that contain a known word.
    for (const exact of [true, false]) for (const f of fields) {
      if (m[f.k] != null) continue;
      let i = -1;
      for (const w of f.words) { i = head.findIndex((h, ix) => !used.has(ix) && (exact ? h === w : h.includes(w))); if (i >= 0) break; }
      if (i >= 0) { m[f.k] = i; used.add(i); }
    }
    if (m.name == null) m.name = 0;
    setMap(m); setSheet({ name, rows }); setOff(new Set()); setDone(null);
  };
  const pick = async (file) => {
    try { load(file.name, await readSheetFile(file)); } catch (e) { setErr(e.message === 'old-xls' ? t('Old .xls files can’t be read. Save it as .xlsx or CSV in Excel first.') : t('This file couldn’t be read. Use an .xlsx or .csv file.')); }
  };

  const rows = useMemo(() => {
    if (!sheet) return [];
    const get = (r, k) => (map[k] == null ? '' : String(r[map[k]] ?? '').trim());
    const seen = new Map();
    return sheet.rows.slice(1).map((r, i) => {
      const name = get(r, 'name'), address = get(r, 'address'), phone = get(r, 'phone');
      const ownerText = get(r, 'owner');
      let ownerId = defOwner;
      if (boss && ownerText) { const num = (ownerText.match(/\d+/) || [])[0]; const hit = salesmen(state).find((u) => String(u.num) === num || digits(u.login) === digits(ownerText)); if (hit) ownerId = hit.id; }
      const rec = { name, area: matchArea(get(r, 'area'), address) || 'Johor Bahru', address, contact: get(r, 'contact'), phone, email: get(r, 'email'), type: guessType(get(r, 'type'), defType), ownerId };
      let status = 'new', dup = null;
      const key = normName(name);
      if (!name) status = 'noname';
      else if (seen.has(key)) status = 'repeat';
      else { dup = findDuplicate(state.customers, rec); if (dup) status = 'dup'; }
      if (name) seen.set(key, i);
      return { i, rec, status, dup };
    });
  }, [sheet, map, defType, defOwner, state.customers, boss]);

  const willAdd = rows.filter((r) => r.status === 'new' && !off.has(r.i));
  const willUpdate = dupMode === 'update' ? rows.filter((r) => r.status === 'dup' && !off.has(r.i)) : [];
  const run = () => {
    const adds = willAdd.map(({ rec }) => { const [lat, lng] = locFor(rec.area); return { ...rec, address: rec.address || rec.area, lat, lng }; });
    const updates = willUpdate.map(({ rec, dup }) => ({ id: dup.id, patch: Object.fromEntries(Object.entries({ area: rec.area, address: rec.address, contact: rec.contact, phone: rec.phone, email: rec.email, type: map.type != null ? rec.type : undefined }).filter(([, v]) => v)) }));
    actions.importCustomers(adds, updates);
    setDone({ added: adds.length, updated: updates.length, skipped: rows.length - adds.length - updates.length });
  };
  const STATUS = { new: ['green', 'New'], dup: ['amber', 'Already in the list'], repeat: ['grey', 'Repeated in the file'], noname: ['red', 'No company name'] };

  if (done) return (
    <div className="stack" style={{ maxWidth: 720 }}>
      <PageHeader back={base === '/b/customers' ? '/b/team' : '/s/customers'} title={t('Import done')} />
      <div className="hero"><div className="label">{t('Customers added')}</div><div className="big xl">{done.added}</div><div className="chips-dark"><span>{t('{n} updated', { n: done.updated })}</span><span>{t('{n} skipped', { n: done.skipped })}</span></div></div>
      <div className="btn-row"><button className="btn" onClick={() => { setSheet(null); setDone(null); }}><RotateCcw size={18} /> {t('Import another file')}</button><button className="btn primary" onClick={() => nav(boss ? '/b/team?tab=cust' : '/s/customers')}>{t('See customers')}</button></div>
    </div>
  );

  return (
    <div className="stack" style={{ maxWidth: 1100 }}>
      <PageHeader back title={t('Import customers')} sub={t('From an Excel (.xlsx) or CSV file')} />
      {!sheet ? (
        <div className="split">
          <div className="stack">
            <button className="card pad stack" style={{ alignItems: 'center', textAlign: 'center', borderStyle: 'dashed', borderWidth: 2, padding: 30 }} onClick={() => fileRef.current?.click()}
              onDragOver={(e) => e.preventDefault()} onDrop={(e) => { e.preventDefault(); const f = e.dataTransfer.files?.[0]; if (f) pick(f); }}>
              <Upload size={30} style={{ color: 'var(--teal)' }} />
              <b style={{ fontSize: 17 }}>{t('Choose a file')}</b>
              <span className="small muted">{t('Excel (.xlsx) or CSV. The first row must be the column names.')}</span>
            </button>
            <input ref={fileRef} type="file" accept=".xlsx,.csv,.txt,text/csv,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet" hidden onChange={(e) => { const f = e.target.files?.[0]; e.target.value = ''; if (f) pick(f); }} />
            {err && <div className="alert red small"><TriangleAlert size={16} /><div>{err}</div></div>}
            <button className="btn" onClick={() => load(t('Sample list'), SAMPLE)}><FileSpreadsheet size={18} /> {t('Try it with a sample list')}</button>
          </div>
          <div className="card pad stack">
            <b>{t('Start from the template')}</b>
            <div className="small muted">{t('Column names can be in English or Chinese. Only the company name is needed; customer type can be Existing or Potential.')}</div>
            <div style={{ overflowX: 'auto' }}><table className="table" style={{ fontSize: 12 }}><thead><tr>{TEMPLATE[0].map((h) => <th key={h} style={{ textTransform: 'none', letterSpacing: 0 }}>{h}</th>)}</tr></thead><tbody>{TEMPLATE.slice(1).map((r, i) => <tr key={i}>{r.map((c, j) => <td key={j}>{c}</td>)}</tr>)}</tbody></table></div>
            <div className="btn-row">
              <button className="btn" onClick={() => downloadBlob(makeXlsx(TEMPLATE), 'customer-template.xlsx')}><Download size={18} /> Excel</button>
              <button className="btn" onClick={() => downloadBlob(new Blob(['\ufeff' + toCsv(TEMPLATE)], { type: 'text/csv;charset=utf-8' }), 'customer-template.csv')}><Download size={18} /> CSV</button>
            </div>
          </div>
        </div>
      ) : (
        <>
          <div className="card pad row wrap">
            <FileSpreadsheet size={22} style={{ color: 'var(--teal)' }} />
            <div style={{ flex: 1 }}><b>{sheet.name}</b><div className="small muted">{n(sheet.rows.length - 1, 'row')}</div></div>
            <button className="btn sm" onClick={() => setSheet(null)}>{t('Choose another file')}</button>
          </div>
          <div className="split">
            <div className="card pad stack">
              <b>{t('1. Match the columns')}</b>
              <div className="small muted">{t('We guessed from the column names. Change any that are wrong.')}</div>
              {fields.map((f) => (
                <label key={f.k} className="row" style={{ gap: 10 }}>
                  <span className="small" style={{ width: 120, flex: 'none' }}>{t(f.label)}{f.need ? ' *' : ''}</span>
                  <select className="input select" style={{ height: 42, fontSize: 14 }} value={map[f.k] ?? ''} onChange={(e) => setMap({ ...map, [f.k]: e.target.value === '' ? undefined : Number(e.target.value) })}>
                    <option value="">{t('Not in the file')}</option>
                    {sheet.rows[0].map((h, i) => <option key={i} value={i}>{String(h) || t('Column {n}', { n: i + 1 })}{sheet.rows[1]?.[i] ? ` · ${String(sheet.rows[1][i]).slice(0, 18)}` : ''}</option>)}
                  </select>
                </label>
              ))}
            </div>
            <div className="card pad stack">
              <b>{t('2. Choose what happens')}</b>
              <div className="field"><span>{t('When a row has no customer type')}</span><div className="segment">{[['existing', 'Existing'], ['potential', 'Potential']].map(([k, l]) => <button key={k} className={defType === k ? 'on' : ''} onClick={() => setDefType(k)}>{t(l)}</button>)}</div></div>
              <div className="field"><span>{t('When a customer is already in the list')}</span><div className="segment"><button className={dupMode === 'skip' ? 'on' : ''} onClick={() => setDupMode('skip')}>{t('Skip it')}</button><button className={dupMode === 'update' ? 'on' : ''} onClick={() => setDupMode('update')}>{t('Update it')}</button></div></div>
              {boss && <label className="field"><span>{t('Give them to')}</span><select className="input select" value={defOwner} onChange={(e) => setDefOwner(e.target.value)}>{salesmen(state).map((u) => <option key={u.id} value={u.id}>{L.userName(u)}</option>)}</select>{map.owner != null && <span className="tiny muted">{t('Rows with a salesman in the file go to that salesman.')}</span>}</label>}
            </div>
          </div>
          <div className="section-h"><h2>{t('3. Check the rows')}</h2><span className="small muted">{t('{a} new · {b} already in the list · {c} with problems', { a: rows.filter((r) => r.status === 'new').length, b: rows.filter((r) => r.status === 'dup').length, c: rows.filter((r) => r.status === 'repeat' || r.status === 'noname').length })}</span></div>
          <div className="list">
            {rows.map(({ i, rec, status, dup }) => {
              const can = status === 'new' || (status === 'dup' && dupMode === 'update');
              return (
                <div key={i} className="li" style={{ opacity: can && !off.has(i) ? 1 : 0.6 }}>
                  <input type="checkbox" className="check" disabled={!can} checked={can && !off.has(i)} onChange={() => { const s = new Set(off); s.has(i) ? s.delete(i) : s.add(i); setOff(s); }} aria-label={rec.name || t('Row {n}', { n: i + 2 })} />
                  <div className="main-t">
                    <div className="t ellipsis">{rec.name || <span className="muted">{t('Row {n}', { n: i + 2 })}</span>}</div>
                    <div className="s ellipsis">{[t(rec.area), rec.contact, rec.phone].filter(Boolean).join(' · ')}{boss ? ` · ${L.userName(getUser(state, rec.ownerId))}` : ''}</div>
                    {status === 'dup' && <div className="tiny" style={{ color: 'var(--amber-ink)' }}>{t('Matches {name}', { name: dup.name })}{dupMode === 'update' ? ` · ${t('will be updated')}` : ` · ${t('will be skipped')}`}</div>}
                  </div>
                  <TypePill type={rec.type} />
                  <Pill tone={STATUS[status][0]}>{t(STATUS[status][1])}</Pill>
                </div>
              );
            })}
          </div>
          <div className="sticky-foot"><div className="inner">
            <div style={{ flex: '0 0 auto', marginRight: 'auto' }} className="small"><b>{t('{a} to add, {b} to update', { a: willAdd.length, b: willUpdate.length })}</b></div>
            <button className="btn primary" style={{ flex: 1, maxWidth: 300 }} disabled={!willAdd.length && !willUpdate.length} onClick={run}><Check size={18} /> {t('Import customers')}</button>
          </div></div>
          <div className="has-foot mobile-only" />
        </>
      )}
    </div>
  );
}
