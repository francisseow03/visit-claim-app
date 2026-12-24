import { createContext, useContext, useEffect, useMemo, useState, useCallback } from 'react';
import { makeSeed } from './seed.js';
import { todayIso, nowTime, addDays, weekStart } from '../lib/dates.js';
import { uid, sum } from '../lib/format.js';

const KEY = 'visit-claim-demo-v4';
const Ctx = createContext(null);

// localStorage can be missing or full (for example inside a preview frame), so every access is guarded.
function load() {
  try { const raw = localStorage.getItem(KEY); return raw ? JSON.parse(raw) : null; } catch { return null; }
}
function save(state) {
  try { localStorage.setItem(KEY, JSON.stringify(state)); return true; } catch { return false; }
}

function fresh(prev) {
  const s = makeSeed(todayIso());
  return { ...s, session: prev?.session || null, lang: prev?.lang === 'zh' ? 'zh' : 'en' };
}

export function StoreProvider({ children }) {
  const [state, setState] = useState(() => {
    const s = load();
    // Sample data is rebuilt each new day so "today" always has a plan.
    if (!s || s.version !== 4 || s.seededOn !== todayIso()) return fresh(s);
    return s;
  });
  const [saveFailed, setSaveFailed] = useState(false);
  const [toast, setToast] = useState(null);

  useEffect(() => { setSaveFailed(!save(state)); }, [state]);
  useEffect(() => { try { document.documentElement.lang = state.lang === 'zh' ? 'zh-Hans' : 'en'; } catch { /* no document */ } }, [state.lang]);
  useEffect(() => { if (!toast) return; const t = setTimeout(() => setToast(null), 2600); return () => clearTimeout(t); }, [toast]);

  const update = useCallback((fn) => setState((s) => ({ ...s, ...fn(s) })), []);

  const actions = useMemo(() => ({
    login: (userId) => update(() => ({ session: { userId } })),
    logout: () => update(() => ({ session: null })),
    setLang: (lang) => update(() => ({ lang })),
    reset: () => setState((s) => fresh(s)),
    toast: (msg) => setToast(msg),

    addCustomer: (c) => { const id = uid('c'); update((s) => ({ customers: [...s.customers, { ...c, id }] })); return id; },
    updateCustomer: (id, patch) => update((s) => ({ customers: s.customers.map((c) => (c.id === id ? { ...c, ...patch } : c)) })),
    // Bulk import: adds new customers and updates the ones matched as duplicates.
    importCustomers: (adds, updates) => update((s) => {
      const up = new Map(updates.map((u) => [u.id, u.patch]));
      return { customers: [...s.customers.map((c) => (up.has(c.id) ? { ...c, ...up.get(c.id) } : c)), ...adds.map((c) => ({ ...c, id: uid('c') }))] };
    }),
    updateOrder: (id, patch) => update((s) => ({ orders: s.orders.map((o) => (o.id === id ? { ...o, ...patch } : o)) })),
    removeOrder: (id) => update((s) => ({ orders: s.orders.filter((o) => o.id !== id) })),
    addUser: (u) => { const id = uid('u'); update((s) => ({ users: [...s.users, { ...u, id }] })); return id; },
    updateUser: (id, patch) => update((s) => ({ users: s.users.map((u) => (u.id === id ? { ...u, ...patch } : u)) })),
    addPlans: (list) => update((s) => ({ plans: [...s.plans, ...list.map((p) => ({ ...p, id: uid('p') }))] })),
    updatePlan: (id, patch) => update((s) => ({ plans: s.plans.map((p) => (p.id === id ? { ...p, ...patch } : p)) })),
    removePlan: (id) => update((s) => ({ plans: s.plans.filter((p) => p.id !== id) })),

    checkIn: ({ userId, customerId, lat, lng, locSource, photo }) => {
      const id = uid('v');
      update((s) => {
        const c = s.customers.find((x) => x.id === customerId);
        return { visits: [...s.visits, { id, userId, customerId, date: todayIso(), time: nowTime(), lat, lng, locSource, photo, purpose: 'Follow-up', customerType: c?.type || 'existing', notes: '', nextStep: '', followUp: '', saved: false }] };
      });
      return id;
    },
    updateVisit: (id, patch) => update((s) => {
      const v = s.visits.find((x) => x.id === id);
      const customers = patch.customerType && v ? s.customers.map((c) => (c.id === v.customerId ? { ...c, type: patch.customerType } : c)) : s.customers;
      return { visits: s.visits.map((x) => (x.id === id ? { ...x, ...patch } : x)), customers };
    }),
    addOrder: (o) => update((s) => ({ orders: [...s.orders, { ...o, id: uid('o') }] })),

    // Adds an expense to the salesman's claim for that day, creating the draft claim if needed.
    addItemToDay: (userId, date, item) => update((s) => {
      const it = { ...item, id: uid('i') };
      const ex = s.claims.find((c) => c.userId === userId && c.date === date);
      if (ex) return { claims: s.claims.map((c) => (c.id === ex.id ? { ...c, items: [...c.items, it] } : c)) };
      return { claims: [...s.claims, { id: uid('cl'), userId, date, status: 'draft', items: [it], km: 0, submittedAt: null, log: [] }] };
    }),
    addItem: (claimId, item) => update((s) => ({ claims: s.claims.map((c) => (c.id === claimId ? { ...c, items: [...c.items, { ...item, id: uid('i') }] } : c)) })),
    updateItem: (claimId, itemId, patch) => update((s) => ({ claims: s.claims.map((c) => (c.id === claimId ? { ...c, items: c.items.map((i) => (i.id === itemId ? { ...i, ...patch } : i)) } : c)) })),
    removeItem: (claimId, itemId) => update((s) => ({ claims: s.claims.map((c) => (c.id === claimId ? { ...c, items: c.items.filter((i) => i.id !== itemId) } : c)) })),
    submitClaim: (claimId) => update((s) => ({ claims: s.claims.map((c) => (c.id === claimId ? { ...c, status: 'submitted', submittedAt: `${todayIso()}T${nowTime()}` } : c)) })),
    decide: (claimIds, by, decision, comment = '') => update((s) => ({
      claims: s.claims.map((c) => (claimIds.includes(c.id)
        ? { ...c, status: decision, log: [...c.log, { by, decision, comment, at: `${todayIso()}T${nowTime()}` }] }
        : c)),
    })),
  }), [update]);

  const value = useMemo(() => ({ state, actions, saveFailed, toast }), [state, actions, saveFailed, toast]);
  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}

export const useStore = () => useContext(Ctx);
export const useMe = () => { const { state } = useStore(); return state.users.find((u) => u.id === state.session?.userId) || null; };

// ---------- Derived figures ----------
export const claimTotal = (c) => sum(c.items, (i) => i.amount);
export const visitsFor = (state, userId, date) => state.visits.filter((v) => v.userId === userId && v.date === date && v.saved !== false).sort((a, b) => a.time.localeCompare(b.time));
export const ordersForVisits = (state, visits) => { const ids = new Set(visits.map((v) => v.id)); return state.orders.filter((o) => ids.has(o.visitId)); };
export const customer = (state, id) => state.customers.find((c) => c.id === id);
export const user = (state, id) => state.users.find((u) => u.id === id);
export const salesmen = (state, all) => state.users.filter((u) => u.role === 'salesman' && (all || u.active !== false));

export const MEAL_NO_RECEIPT_LIMIT = 15;
// Automatic checks the accountant sees on each claim.
export function claimChecks(state, c) {
  const visits = visitsFor(state, c.userId, c.date);
  const total = claimTotal(c);
  const flags = [];
  if (visits.length === 0) flags.push({ key: 'novisits', label: 'No visits', tone: 'red' });
  const missing = c.items.filter((i) => !i.receipt && (i.type !== 'meal' || i.amount > MEAL_NO_RECEIPT_LIMIT));
  if (missing.length) flags.push({ key: 'receipt', label: 'Missing receipt', tone: 'amber' });
  if (visits.length > 0 && total / visits.length > 45) flags.push({ key: 'high', label: visits.length === 1 ? 'High for 1 visit' : 'High for {n} visits', vars: { n: visits.length }, tone: 'amber' });
  return { visits, orders: ordersForVisits(state, visits), total, flags, ok: flags.length === 0 };
}

export function weekVisits(state, userId, date) {
  const ws = weekStart(date);
  const we = addDays(ws, 6);
  return state.visits.filter((v) => v.userId === userId && v.date >= ws && v.date <= we && v.saved !== false);
}

