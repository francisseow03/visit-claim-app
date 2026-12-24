// Everything worked out from the saved records: proof of visits, claim checks, follow-ups and what needs attention.
import { addDays, weekStart, daysBetween } from '../lib/dates.js';
import { sum } from '../lib/format.js';

export const MEAL_NO_RECEIPT_LIMIT = 15; // RM
export const HIGH_PER_VISIT = 45; // RM
export const NEAR_M = 500; // a check-in within this distance counts as "at the customer"
export const ROUGH_M = 1000; // a location less exact than this proves nothing
export const MAP_M = 50000; // check-ins further away than this would squash the drawn map
export const QUIET_DAYS = 30; // customers not visited for this long need attention
export const CLAIM_DAYS = 7; // how far back a missed day can still be claimed

// ---------- Basic lookups ----------
export const claimTotal = (c) => sum(c.items, (i) => i.amount);
export const visitsFor = (state, userId, date) => state.visits.filter((v) => v.userId === userId && v.date === date && v.saved !== false).sort((a, b) => a.time.localeCompare(b.time));
export const ordersForVisits = (state, visits) => { const ids = new Set(visits.map((v) => v.id)); return state.orders.filter((o) => ids.has(o.visitId)); };
export const customer = (state, id) => state.customers.find((c) => c.id === id);
export const user = (state, id) => state.users.find((u) => u.id === id);
export const salesmen = (state, all) => state.users.filter((u) => u.role === 'salesman' && (all || u.active !== false));

export function weekVisits(state, userId, date) {
  const ws = weekStart(date);
  const we = addDays(ws, 6);
  return state.visits.filter((v) => v.userId === userId && v.date >= ws && v.date <= we && v.saved !== false);
}

// Builds a lookup once per list and reuses it until that list changes.
function cached(build) {
  const memo = new WeakMap();
  return (list) => { if (!memo.has(list)) memo.set(list, build(list)); return memo.get(list); };
}

// ---------- Proof of a visit ----------
export function metres(a, b) {
  if (a?.lat == null || b?.lat == null) return null;
  const rad = Math.PI / 180;
  const dLat = (b.lat - a.lat) * rad, dLng = (b.lng - a.lng) * rad;
  const h = Math.sin(dLat / 2) ** 2 + Math.cos(a.lat * rad) * Math.cos(b.lat * rad) * Math.sin(dLng / 2) ** 2;
  return Math.round(6371000 * 2 * Math.asin(Math.sqrt(h)));
}
// Distance to the customer's pin, or null when that pin is only the middle of the area.
export const distanceTo = (c, at) => (!c || c.approx ? null : metres(at, c));

// loc is 'near', 'far', 'none' (no usable location) or 'nopin' (the customer's exact location isn't set).
export function proofOf(v) {
  const photo = !!v.photo;
  if (v.locSource !== 'gps' || v.acc > ROUGH_M) return { loc: 'none', photo };
  if (v.dist == null) return { loc: 'nopin', photo };
  return { loc: v.dist - (v.acc || 0) > NEAR_M ? 'far' : 'near', dist: v.dist, photo };
}

// Visits that can be pinned on a map: a confirmed location, and not in another part of the world.
export const onMap = (state, visits) => visits.filter((v) => proofOf(v).loc !== 'none' && metres(v, customer(state, v.customerId)) <= MAP_M);

// Check-ins whose visit form was never saved. They don't count as visits until it is.
export const unfinished = (state, userId) => state.visits.filter((v) => v.userId === userId && v.saved === false).sort((a, b) => (a.date + a.time).localeCompare(b.date + b.time));

// ---------- Used twice ----------
// A short fingerprint of a photo, so the same picture can be recognised in another claim.
export function photoKey(src) {
  if (!src || src === 'sample') return null;
  let a = 0xdeadbeef, b = 0x41c6ce57;
  for (let i = 0; i < src.length; i++) { const ch = src.charCodeAt(i); a = Math.imul(a ^ ch, 2654435761); b = Math.imul(b ^ ch, 1597334677); }
  a = Math.imul(a ^ (a >>> 16), 2246822507) ^ Math.imul(b ^ (b >>> 13), 3266489909);
  b = Math.imul(b ^ (b >>> 16), 2246822507) ^ Math.imul(a ^ (a >>> 13), 3266489909);
  return (4294967296 * (2097151 & b) + (a >>> 0)).toString(36);
}
const receiptIndex = cached((claims) => {
  const m = new Map();
  claims.forEach((c) => c.items.forEach((i) => { if (i.fp) m.set(i.fp, [...(m.get(i.fp) || []), { claim: c, item: i }]); }));
  return m;
});
const orderKey = (s) => String(s || '').toUpperCase().replace(/[^A-Z0-9]/g, '') || String(s || '').trim();
// What was printed on the receipt, so a new photo of the same paper is recognised too. Needs a proper receipt number.
const printKey = (read) => { const no = orderKey(read?.number); return no.length >= 4 && read.amount ? `${no}|${read.amount}|${read.date || ''}` : null; };
const printIndex = cached((claims) => {
  const m = new Map();
  claims.forEach((c) => c.items.forEach((i) => { const k = i.receipt && printKey(i.read); if (k) m.set(k, [...(m.get(k) || []), { claim: c, item: i }]); }));
  return m;
});
// Another expense with the same receipt: the same photo, or the same printed number, amount and date.
// Drafts and rejected claims don't count, unless it is this same claim.
export function receiptUsed(state, { fp, read }, claimId, itemId) {
  const other = (list) => (list || []).find((x) => (x.claim.id === claimId ? x.item.id !== itemId : !['draft', 'rejected'].includes(x.claim.status)));
  const photo = fp && other(receiptIndex(state.claims).get(fp));
  if (photo) return { ...photo, photo: true };
  const k = printKey(read);
  const print = k && other(printIndex(state.claims).get(k));
  return print ? { ...print, photo: false, number: read.number } : null;
}

// Where the receipt and the expense don't agree. AI only reads the receipt; these rules do the comparing.
export function receiptIssues({ type, amount, receipt, read }, date) {
  if (!receipt || !read) return [];
  if (!read.isReceipt) return ['notreceipt'];
  const out = [];
  if (read.amount && amount > read.amount + 0.005) out.push('amount');
  if (read.date && read.date !== date) out.push('date');
  if (read.type !== 'other' && read.type !== type) out.push('type');
  return out;
}

const orderIndex = cached((orders) => {
  const m = new Map();
  orders.forEach((o) => { const k = orderKey(o.number); if (k) m.set(k, [...(m.get(k) || []), o]); });
  return m;
});
export const orderUsed = (state, number, exceptId) => (orderIndex(state.orders).get(orderKey(number)) || []).find((o) => o.id !== exceptId) || null;

// ---------- Automatic checks on a claim ----------
export const needsReceipt = (i) => !i.receipt && (i.type !== 'meal' || i.amount > MEAL_NO_RECEIPT_LIMIT);
export function claimChecks(state, c) {
  const visits = visitsFor(state, c.userId, c.date);
  const orders = ordersForVisits(state, visits);
  const total = claimTotal(c);
  const proofs = visits.map(proofOf);
  const count = (f) => proofs.filter(f).length;
  const proof = { far: count((p) => p.loc === 'far'), none: count((p) => p.loc === 'none'), nopin: count((p) => p.loc === 'nopin'), noPhoto: count((p) => !p.photo) };
  const missing = c.items.filter(needsReceipt);
  const usedReceipts = c.items.map((item) => ({ item, other: receiptUsed(state, item, c.id, item.id) })).filter((x) => x.other);
  const mismatches = c.items.flatMap((item) => receiptIssues(item, c.date).map((issue) => ({ item, issue })));
  const usedOrders = orders.map((order) => ({ order, other: orderUsed(state, order.number, order.id) })).filter((x) => x.other);
  const flags = [];
  const flag = (key, tone, label, vars) => flags.push({ key, tone, label, vars });
  if (!visits.length) flag('novisits', 'red', 'No visits');
  if (usedReceipts.length) flag('usedreceipt', 'red', 'Receipt used twice');
  if (usedOrders.length) flag('usedorder', 'red', 'Order number used twice');
  if (mismatches.length) flag('mismatch', 'amber', "Receipt doesn't match");
  if (missing.length) flag('receipt', 'amber', 'Missing receipt');
  if (visits.length && total / visits.length > HIGH_PER_VISIT) flag('high', 'amber', visits.length === 1 ? 'High for 1 visit' : 'High for {n} visits', { n: visits.length });
  if (proof.far) flag('far', 'amber', 'Far from customer');
  if (proof.none) flag('noloc', 'amber', 'Location not confirmed');
  return { visits, orders, total, proof, missing, usedReceipts, mismatches, usedOrders, flags, ok: flags.length === 0 };
}

// Today and the days before it that can still be claimed, newest first.
export const claimDays = (state, userId, today) => Array.from({ length: CLAIM_DAYS + 1 }, (_, i) => addDays(today, -i))
  .map((date) => ({ date, visits: visitsFor(state, userId, date), claim: state.claims.find((c) => c.userId === userId && c.date === date) || null }));
// Past days with visits where no claim was sent.
export const unclaimedDays = (state, userId, today) => claimDays(state, userId, today).filter((d) => d.date !== today && d.visits.length && (!d.claim || d.claim.status === 'draft'));

// ---------- Follow-ups, complaints and quiet customers ----------
const latestVisits = cached((visits) => {
  const m = new Map();
  visits.forEach((v) => { const x = m.get(v.customerId); if (v.saved !== false && (!x || v.date + v.time > x.date + x.time)) m.set(v.customerId, v); });
  return m;
});
export const lastVisit = (state, customerId) => latestVisits(state.visits).get(customerId) || null;

// A follow-up stays open until it is marked done or the customer is visited again.
const openFollowUps = (state) => state.customers.map((c) => ({ c, v: lastVisit(state, c.id) })).filter(({ v }) => v?.followUp && !v.followUpDone).map((x) => ({ ...x, due: x.v.followUp }));
// A complaint stays open until someone marks it resolved, even after more visits.
const openComplaints = (state) => state.visits.filter((v) => v.purpose === 'Complaint' && v.saved !== false && !v.resolvedAt).map((v) => ({ v, c: customer(state, v.customerId), complaint: true })).filter((x) => x.c);

// One salesman's list: follow-ups due by a date, and every open complaint. It follows the customer, so it moves when the customer does.
export function toFollowUp(state, userId, until) {
  const rows = new Map();
  openFollowUps(state).filter((x) => x.c.ownerId === userId && x.due <= until).forEach((x) => rows.set(x.v.id, x));
  openComplaints(state).filter((x) => x.c.ownerId === userId).forEach((x) => rows.set(x.v.id, { ...x, ...rows.get(x.v.id) }));
  return [...rows.values()].sort((a, b) => (b.complaint ? 1 : 0) - (a.complaint ? 1 : 0) || (a.due || a.v.date).localeCompare(b.due || b.v.date));
}

// The boss's list, oldest first in each group.
export function attention(state, today) {
  const quiet = state.customers.map((c) => ({ c, last: lastVisit(state, c.id)?.date || null })).filter(({ c, last }) => { const since = last || c.addedOn; return since && daysBetween(since, today) >= QUIET_DAYS; });
  return {
    followUps: openFollowUps(state).filter((x) => x.due < today).sort((a, b) => a.due.localeCompare(b.due)),
    complaints: openComplaints(state).sort((a, b) => a.v.date.localeCompare(b.v.date)),
    quiet: quiet.sort((a, b) => (a.last || a.c.addedOn).localeCompare(b.last || b.c.addedOn)),
  };
}
