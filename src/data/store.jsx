import { createContext, useContext, useEffect, useMemo, useRef, useState, useCallback } from 'react';
import { makeSeed } from './seed.js';
import { distanceTo } from './derived.js';
import { todayIso, nowTime } from '../lib/dates.js';
import { uid } from '../lib/format.js';
import { practice } from '../lib/practice.js';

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
    if (!s || s.version !== 6 || s.seededOn !== todayIso()) return fresh(s);
    return s;
  });
  const [saveFailed, setSaveFailed] = useState(false);
  const [toast, setToast] = useState(null);

  const state0 = useRef(state); state0.current = state;
  const real = useRef(null); // the person's own data while a lesson runs on a practice copy

  useEffect(() => { if (!state.practice) setSaveFailed(!save(state)); }, [state]);
  useEffect(() => { try { document.documentElement.lang = state.lang === 'zh' ? 'zh-Hans' : 'en'; } catch { /* no document */ } }, [state.lang]);
  useEffect(() => { if (!toast) return; const t = setTimeout(() => setToast(null), toast.undo ? 6000 : 2600); return () => clearTimeout(t); }, [toast]);

  const update = useCallback((fn) => setState((s) => ({ ...s, ...fn(s) })), []);

  const actions = useMemo(() => ({
    login: (userId) => update(() => ({ session: { userId } })),
    logout: () => update(() => ({ session: null })),
    setLang: (lang) => update(() => ({ lang })),
    reset: () => setState((s) => fresh(s)),
    // A lesson works on fresh sample data that is never saved. Ending it brings back what was there before.
    startPractice: (userId, { ai, prep }) => {
      const f = fresh(state0.current);
      // The stand-in location is just outside the shop the check-in lesson goes to.
      const c = f.customers.find((x) => x.id === 'c2');
      Object.assign(practice, { on: true, ai: !!ai, geo: { lat: +(c.lat + 0.0003).toFixed(5), lng: c.lng, acc: 12 } });
      setState((s) => { if (!s.practice) real.current = s; return { ...(prep ? prep(f) : f), session: { userId }, practice: true }; });
    },
    endPractice: () => { Object.assign(practice, { on: false, ai: false, geo: null }); setState((s) => (s.practice ? { ...real.current, lang: s.lang } : s)); },
    // undo is optional: it adds an Undo button to the message.
    toast: (msg, undo) => setToast({ msg, undo }),
    closeToast: () => setToast(null),

    addCustomer: (c) => { const id = uid('c'); update((s) => ({ customers: [...s.customers, { addedOn: todayIso(), ...c, id }] })); return id; },
    updateCustomer: (id, patch) => update((s) => ({ customers: s.customers.map((c) => (c.id === id ? { ...c, ...patch } : c)) })),
    // Bulk import: adds new customers and updates the ones matched as duplicates.
    importCustomers: (adds, updates) => update((s) => {
      const up = new Map(updates.map((u) => [u.id, u.patch]));
      return { customers: [...s.customers.map((c) => (up.has(c.id) ? { ...c, ...up.get(c.id) } : c)), ...adds.map((c) => ({ addedOn: todayIso(), ...c, id: uid('c') }))] };
    }),
    updateOrder: (id, patch) => update((s) => ({ orders: s.orders.map((o) => (o.id === id ? { ...o, ...patch } : o)) })),
    removeOrder: (id) => update((s) => ({ orders: s.orders.filter((o) => o.id !== id) })),
    addUser: (u) => { const id = uid('u'); update((s) => ({ users: [...s.users, { ...u, id }] })); return id; },
    updateUser: (id, patch) => update((s) => ({ users: s.users.map((u) => (u.id === id ? { ...u, ...patch } : u)) })),
    addPlans: (list) => update((s) => ({ plans: [...s.plans, ...list.map((p) => ({ ...p, id: uid('p') }))] })),
    updatePlan: (id, patch) => update((s) => ({ plans: s.plans.map((p) => (p.id === id ? { ...p, ...patch } : p)) })),
    removePlan: (id) => update((s) => ({ plans: s.plans.filter((p) => p.id !== id) })),

    // geo is what the phone reported, or null when location is off. The distance is worked out now and kept,
    // so moving the customer's pin later doesn't change old proof.
    checkIn: ({ userId, customerId, geo, photo, savePin }) => {
      const id = uid('v');
      update((s) => {
        const c = s.customers.find((x) => x.id === customerId);
        const at = geo ? { lat: geo.lat, lng: geo.lng, acc: geo.acc, locSource: 'gps', dist: distanceTo(c, geo) } : { lat: null, lng: null, locSource: 'none', dist: null };
        const customers = geo && savePin ? s.customers.map((x) => (x.id === customerId ? { ...x, lat: geo.lat, lng: geo.lng, approx: false } : x)) : s.customers;
        return { customers, visits: [...s.visits, { id, userId, customerId, date: todayIso(), time: nowTime(), ...at, photo: photo || null, purpose: 'Follow-up', customerType: c?.type || 'existing', notes: '', nextStep: '', followUp: '', saved: false }] };
      });
      return id;
    },
    updateVisit: (id, patch) => update((s) => {
      const v = s.visits.find((x) => x.id === id);
      const customers = patch.customerType && v ? s.customers.map((c) => (c.id === v.customerId ? { ...c, type: patch.customerType } : c)) : s.customers;
      return { visits: s.visits.map((x) => (x.id === id ? { ...x, ...patch } : x)), customers };
    }),
    removeVisit: (id) => update((s) => ({ visits: s.visits.filter((v) => v.id !== id), orders: s.orders.filter((o) => o.visitId !== id) })),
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

export * from './derived.js';
