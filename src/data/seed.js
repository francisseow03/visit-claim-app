// Sample data for the demo. Every name, company and amount here is made up.
import { addDays, weekStart, weekDays, parse, pad, monthKey } from '../lib/dates.js';
import { metres } from './derived.js';

function rng(seed) {
  let a = seed >>> 0;
  return () => {
    a |= 0; a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export const USERS = [
  { id: 'u_jason', role: 'salesman', num: 1, team: 'Johor team', login: '012-345 6789' },
  { id: 'u_nurul', role: 'salesman', num: 2, team: 'Johor team', login: '013-220 4512' },
  { id: 'u_weiling', role: 'salesman', num: 3, team: 'Johor team', login: '016-778 9021' },
  { id: 'u_kumar', role: 'salesman', num: 4, team: 'Johor team', login: '017-661 3390' },
  { id: 'u_siti', role: 'accountant', team: 'Office', login: 'accountant@company.demo' },
  { id: 'u_boss', role: 'boss', team: 'Management', login: 'boss@company.demo' },
];

// Areas around Johor Bahru and Kulai, with rough coordinates.
const AREAS = {
  Skudai: [1.5367, 103.6573], 'Taman Universiti': [1.542, 103.628], Senai: [1.6006, 103.6476],
  Kulai: [1.6614, 103.6031], Indahpura: [1.645, 103.615], Tebrau: [1.552, 103.78],
  'Permas Jaya': [1.497, 103.816], 'Johor Bahru': [1.4655, 103.7578], 'Mount Austin': [1.56, 103.772],
  Kempas: [1.52, 103.714], 'Gelang Patah': [1.451, 103.59], 'Pasir Gudang': [1.47, 103.9],
};
export const AREA_LIST = Object.keys(AREAS);
export const areaCenter = (a) => AREAS[a] || AREAS['Johor Bahru'];

const CUSTOMERS = [
  ['Tan Brothers Trading', 'Skudai', 'u_jason', 'existing', 'Mr Tan'],
  ['Kedai Hardware Seng Fatt', 'Taman Universiti', 'u_jason', 'existing', 'Ah Seng'],
  ['Syarikat Bina Jaya', 'Senai', 'u_jason', 'potential', 'Encik Hafiz'],
  ['Kulai Auto Parts', 'Kulai', 'u_jason', 'existing', 'Mr Wong'],
  ['Mega Build Supplies', 'Tebrau', 'u_jason', 'existing', 'Ms Lee'],
  ['Indahpura Hardware', 'Indahpura', 'u_jason', 'existing', 'Mr Ong'],
  ['Senai Tiles & Sanitary', 'Senai', 'u_jason', 'potential', 'Ms Chua'],
  ['Kulai Paint House', 'Kulai', 'u_jason', 'existing', 'Mr Goh'],
  ['Permas Paint Centre', 'Permas Jaya', 'u_nurul', 'existing', 'Puan Rosnah'],
  ['Hock Lee Tiles', 'Johor Bahru', 'u_nurul', 'existing', 'Mr Hock'],
  ['Kempas Building Material', 'Kempas', 'u_nurul', 'existing', 'Encik Azman'],
  ['JB Ceramic Gallery', 'Johor Bahru', 'u_nurul', 'potential', 'Ms Tan'],
  ['Pasir Gudang Steel', 'Pasir Gudang', 'u_nurul', 'existing', 'Mr Raju'],
  ['Permas Jaya Renovation', 'Permas Jaya', 'u_nurul', 'potential', 'Encik Faiz'],
  ['Sinar Hardware JB', 'Johor Bahru', 'u_nurul', 'existing', 'Mr Lau'],
  ['Kempas Pipe Supply', 'Kempas', 'u_nurul', 'existing', 'Mr Chan'],
  ['Austin Home Centre', 'Mount Austin', 'u_weiling', 'existing', 'Ms Yap'],
  ['Tebrau Timber', 'Tebrau', 'u_weiling', 'existing', 'Mr Teo'],
  ['Mount Austin Lighting', 'Mount Austin', 'u_weiling', 'potential', 'Mr Koh'],
  ['Hup Seng Cement', 'Tebrau', 'u_weiling', 'existing', 'Mr Lim Hup'],
  ['Austin Roofing', 'Mount Austin', 'u_weiling', 'existing', 'Encik Rahman'],
  ['Tebrau Glass & Aluminium', 'Tebrau', 'u_weiling', 'potential', 'Ms Ng'],
  ['Eng Huat Plumbing', 'Johor Bahru', 'u_weiling', 'existing', 'Mr Eng'],
  ['Daya Electrical', 'Mount Austin', 'u_weiling', 'existing', 'Encik Daud'],
  ['Gelang Patah Hardware', 'Gelang Patah', 'u_kumar', 'existing', 'Mr Muthu'],
  ['Nusajaya Builders', 'Gelang Patah', 'u_kumar', 'potential', 'Encik Zul'],
  ['Skudai Wire & Mesh', 'Skudai', 'u_kumar', 'existing', 'Mr Siva'],
  ['Universiti Paint Mart', 'Taman Universiti', 'u_kumar', 'existing', 'Ms Priya'],
  ['GP Sand & Aggregates', 'Gelang Patah', 'u_kumar', 'existing', 'Mr Ravi'],
  ['Skudai Door Centre', 'Skudai', 'u_kumar', 'potential', 'Mr Yeo'],
  ['Lima Kedai Tiles', 'Gelang Patah', 'u_kumar', 'existing', 'Mr Bala'],
  ['Taman U Sanitary', 'Taman Universiti', 'u_kumar', 'existing', 'Ms Lim'],
];

const STREETS = ['Jalan Kebudayaan', 'Jalan Pendidikan', 'Jalan Kenanga', 'Jalan Bestari', 'Jalan Ros', 'Jalan Seroja', 'Jalan Harmoni', 'Jalan Perdagangan', 'Jalan Indah', 'Jalan Mutiara'];
const PURPOSES = ['Follow-up', 'New product', 'Collect payment', 'Complaint'];
const NOTES = [
  'Owner happy with last cement delivery. Asked for price on 40 bags of tile adhesive.',
  'Restocking PVC pipes next week. Asked about credit terms.',
  'Showed the new waterproofing range. Wants samples.',
  'Collected cheque for November invoice.',
  'Complained one pallet arrived late. Promised to check with logistics.',
  'Buyer on leave, spoke to the store manager instead.',
  'Interested in bulk price for wall putty.',
  'Comparing our price with another supplier. Will decide by Friday.',
  'Stock is still high, no order this round.',
  'Wants a demo of the new tile grout for their contractors.',
];
const COMPLAINT = NOTES[4];
// Customers nobody has visited for a while, and for how many days.
const QUIET = { c6: 33, c16: 41, c31: 36 };
const NEXT = ['Send quotation by Friday', 'Check credit limit', 'Bring samples next visit', 'Call back next week', 'Follow up on payment', 'Arrange delivery date'];

function nearby(r, [lat, lng], spread = 0.012) {
  return [+(lat + (r() - 0.5) * spread).toFixed(5), +(lng + (r() - 0.5) * spread).toFixed(5)];
}

export function makeSeed(today) {
  const r = rng(20261224);
  const customers = CUSTOMERS.map(([name, area, ownerId, type, contact], i) => {
    const [lat, lng] = nearby(r, AREAS[area]);
    return {
      id: 'c' + (i + 1), name, area, ownerId, type, contact,
      phone: `07-${5 + (i % 4)}${pad(10 + ((i * 37) % 89))} ${1000 + ((i * 7919) % 8999)}`,
      address: `${1 + ((i * 13) % 80)}, ${STREETS[i % STREETS.length]} ${1 + (i % 6)}, ${area}`,
      lat, lng,
    };
  });
  const byOwner = (uid) => customers.filter((c) => c.ownerId === uid);
  const salesmen = USERS.filter((u) => u.role === 'salesman');
  const visits = [], orders = [], claims = [], plans = [];
  let vn = 0, on = 0, cn = 0;
  const start = addDays(today, -182);
  const yesterday = addDays(today, -1);
  const thisWeek = weekStart(today);
  const skill = { u_jason: 1, u_nurul: 1.05, u_weiling: 1.12, u_kumar: 0.82 };

  // History: every working day from 6 months ago until yesterday.
  for (let d = start; d <= yesterday; d = addDays(d, 1)) {
    const wd = parse(d).getDay();
    if (wd === 0) continue;
    const monthIdx = Math.max(0, 6 - Math.round((parse(today) - parse(d)) / (30.4 * 86400000)));
    for (const s of salesmen) {
      const own = byOwner(s.id).filter((c) => !QUIET[c.id] || d <= addDays(today, -QUIET[c.id]));
      let n = Math.max(0, Math.round(2 + r() * 3 * skill[s.id] - (wd === 6 ? 1.2 : 0)));
      if (r() < 0.03) n = 0;
      // Fixed cases the reviewer should see near today.
      if (s.id === 'u_kumar' && d === yesterday) n = 0;
      if (s.id === 'u_weiling' && d === addDays(today, -2)) n = 2;
      if (s.id === 'u_jason' && d === yesterday) n = 5;
      const recent = d >= addDays(today, -21);
      const dayVisits = [];
      const used = new Set();
      for (let k = 0; k < n; k++) {
        let c = own[Math.floor(r() * own.length)];
        let guard = 0;
        while (used.has(c.id) && guard++ < 10) c = own[Math.floor(r() * own.length)];
        used.add(c.id);
        const h = 9 + Math.floor((k * 8) / Math.max(1, n)) + (r() < 0.5 ? 0 : 0);
        const time = `${pad(Math.min(17, h))}:${pad(Math.floor(r() * 50) + 5)}`;
        const [lat, lng] = nearby(r, [c.lat, c.lng], 0.002);
        const v = {
          id: 'v' + ++vn, userId: s.id, customerId: c.id, date: d, time, lat, lng, locSource: 'gps',
          photo: 'sample', purpose: PURPOSES[Math.floor(r() * (r() < 0.7 ? 2 : 4))],
          customerType: c.type, notes: recent ? NOTES[Math.floor(r() * NOTES.length)] : '',
          nextStep: recent ? NEXT[Math.floor(r() * NEXT.length)] : '', followUp: '',
        };
        v.dist = metres(v, c);
        if (v.notes === COMPLAINT) v.purpose = 'Complaint'; else if (recent && v.purpose === 'Complaint') v.notes = COMPLAINT;
        if (v.purpose === 'Complaint') v.resolvedAt = d;
        visits.push(v); dayVisits.push(v);
        if (r() < 0.22 * skill[s.id]) {
          const amount = Math.round((150 + r() * 430) * (1 + monthIdx * 0.012) / 10) * 10;
          orders.push({ id: 'o' + ++on, visitId: v.id, customerId: c.id, userId: s.id, date: d, number: `INV-${26000 + on}`, amount });
        }
      }
      if (d >= thisWeek) {
        dayVisits.forEach((v) => plans.push({ id: 'p' + plans.length, userId: s.id, customerId: v.customerId, date: d, time: v.time.slice(0, 2) + ':00' }));
      }
      // Daily claim.
      const km = n === 0 ? 0 : Math.round(18 + n * 9 + r() * 14);
      let items = [];
      if (n > 0 || (s.id === 'u_kumar' && d === yesterday)) {
        const petrol = n === 0 ? 60 : Math.round((km * 0.85 + r() * 8) * 2) / 2;
        items.push({ id: 'i' + cn + 'p', type: 'petrol', amount: petrol, receipt: 'sample' });
        if (r() < 0.55) items.push({ id: 'i' + cn + 't', type: 'toll', amount: [3.5, 5.8, 8.4, 11.2, 20][Math.floor(r() * 5)], receipt: 'sample' });
        if (r() < 0.6) items.push({ id: 'i' + cn + 'm', type: 'meal', amount: [8, 10, 12, 12.5, 15][Math.floor(r() * 5)], receipt: r() < 0.7 ? 'sample' : null });
      }
      if (s.id === 'u_weiling' && d === addDays(today, -2)) items = [{ id: 'wl1', type: 'petrol', amount: 150, receipt: 'sample' }, { id: 'wl2', type: 'toll', amount: 20, receipt: 'sample' }, { id: 'wl3', type: 'meal', amount: 10, receipt: 'sample' }];
      if (s.id === 'u_jason' && d === yesterday) items = [{ id: 'jt1', type: 'petrol', amount: 90, receipt: 'sample' }, { id: 'jt2', type: 'toll', amount: 20, receipt: 'sample' }, { id: 'jt3', type: 'meal', amount: 10, receipt: null }];
      if (s.id === 'u_kumar' && d === addDays(today, -2)) items.forEach((it) => { if (it.type === 'toll' || it.type === 'petrol') it.receipt = null; });
      if (!items.length) continue;
      const age = Math.round((parse(today) - parse(d)) / 86400000);
      let status = age > 9 ? 'paid' : age > 2 ? 'approved' : 'submitted';
      const log = [];
      const at = `${d}T${pad(18 + Math.floor(r() * 4))}:${pad(Math.floor(r() * 59))}`;
      if (status !== 'submitted') log.push({ by: 'u_siti', decision: 'approved', comment: '', at: addDays(d, 1) + 'T10:15' });
      if (status === 'paid') log.push({ by: 'u_siti', decision: 'paid', comment: '', at: addDays(d, 7) + 'T16:00' });
      const claim = { id: 'cl' + ++cn, userId: s.id, date: d, status, items, km, submittedAt: at, log };
      claims.push(claim);
    }
  }
  // One rejected claim for Salesman 1 to show the comment flow.
  const jRej = claims.filter((c) => c.userId === 'u_jason' && c.date < addDays(today, -3)).slice(-1)[0];
  if (jRej) {
    jRej.status = 'rejected';
    jRej.items = jRej.items.map((it) => (it.type === 'toll' ? { ...it, receipt: null } : it));
    if (!jRej.items.some((it) => it.type === 'toll')) jRej.items.push({ id: 'jr', type: 'toll', amount: 11.2, receipt: null });
    jRej.log = [{ by: 'u_siti', decision: 'rejected', comment: 'Toll receipt is missing. Add it and send again.', at: addDays(jRej.date, 1) + 'T11:20' }];
  }
  // A few more older claims still waiting, so the accountant's list is not empty.
  claims.filter((c) => c.date === addDays(today, -5) && c.userId === 'u_weiling').forEach((c) => { c.status = 'submitted'; c.log = []; });

  // Today: Salesman 1 has a plan of 4 and has checked in once. Others are out on the road.
  const todayPlan = {
    u_jason: [['c1', '09:00'], ['c2', '10:30'], ['c3', '14:00'], ['c4', '16:00']],
    u_nurul: [['c9', '09:30'], ['c10', '11:00'], ['c11', '14:00'], ['c13', '16:00']],
    u_weiling: [['c17', '09:00'], ['c18', '10:30'], ['c20', '13:00'], ['c19', '15:00'], ['c21', '16:30']],
    u_kumar: [['c25', '10:00'], ['c27', '13:00'], ['c28', '15:30']],
  };
  const doneToday = { u_jason: [['c1', '09:12']], u_nurul: [['c9', '09:41'], ['c10', '11:08'], ['c11', '14:20']], u_weiling: [['c17', '09:05'], ['c18', '10:44'], ['c20', '13:15'], ['c19', '15:10']], u_kumar: [] };
  for (const [uid, list] of Object.entries(todayPlan)) list.forEach(([cid, time]) => plans.push({ id: 'p' + plans.length, userId: uid, customerId: cid, date: today, time }));
  for (const [uid, list] of Object.entries(doneToday)) {
    list.forEach(([cid, time], k) => {
      const c = customers.find((x) => x.id === cid);
      const [lat, lng] = nearby(r, [c.lat, c.lng], 0.002);
      const v = { id: 'v' + ++vn, userId: uid, customerId: cid, date: today, time, lat, lng, locSource: 'gps', photo: 'sample', purpose: k === 1 ? 'New product' : 'Follow-up', customerType: c.type, notes: NOTES[(k + uid.length) % NOTES.length], nextStep: NEXT[(k + 2) % NEXT.length], followUp: '' };
      v.dist = metres(v, c);
      visits.push(v);
      if (uid === 'u_nurul' && k === 1) orders.push({ id: 'o' + ++on, visitId: v.id, customerId: cid, userId: uid, date: today, number: `INV-${26000 + on}`, amount: 860 });
      if (uid === 'u_weiling' && k !== 1) orders.push({ id: 'o' + ++on, visitId: v.id, customerId: cid, userId: uid, date: today, number: `INV-${26000 + on}`, amount: 380 + k * 120 });
    });
  }
  // Rest of this week's plan for each salesman, so "This week" has something to show.
  for (const s of salesmen) {
    const own = byOwner(s.id);
    weekDays(today).filter((d) => d > today).forEach((d, j) => {
      [0, 1, 2].forEach((k) => plans.push({ id: 'p' + plans.length, userId: s.id, customerId: own[(j * 3 + k + 4) % own.length].id, date: d, time: `${pad(9 + k * 3)}:30` }));
    });
  }
  // Next week: Salesmen 2 and 3 have already planned their first days, so the boss's plan page has something to show.
  for (const uid of ['u_nurul', 'u_weiling']) {
    const own = byOwner(uid);
    weekDays(addDays(today, 7)).slice(0, 3).forEach((d, j) => {
      [0, 1, 2].forEach((k) => plans.push({ id: 'p' + plans.length, userId: uid, customerId: own[(j * 3 + k) % own.length].id, date: d, time: `${pad(9 + k * 2)}:30` }));
    });
  }
  addExamples({ today, customers, visits, orders, claims });
  return { version: 6, seededOn: today, users: USERS, customers, visits, orders, claims, plans, monthKey: monthKey(today) };
}

// A few cases on top of the history, so follow-ups, complaints and each claim check have something to show.
function addExamples({ today, customers, visits, orders, claims }) {
  const latest = {};
  visits.forEach((v) => { const x = latest[v.customerId]; if (!x || v.date + v.time > x.date + x.time) latest[v.customerId] = v; });
  const dayVisits = (c) => visits.filter((v) => v.userId === c.userId && v.date === c.date);
  const waiting = (uid) => claims.filter((c) => c.userId === uid && c.status === 'submitted' && dayVisits(c).length).sort((a, b) => b.date.localeCompare(a.date));

  // Two complaints nobody has resolved yet.
  ['c5', 'c21'].forEach((id) => { const v = latest[id]; if (v) Object.assign(v, { purpose: 'Complaint', notes: COMPLAINT, nextStep: 'Arrange delivery date', resolvedAt: null }); });

  // Follow-up dates, in days from today. Each goes to a customer last visited before that day.
  const due = { u_jason: [-2, 0, 2], u_nurul: [-1, 3], u_weiling: [0, 4], u_kumar: [-4, -1, 1] };
  for (const [uid, list] of Object.entries(due)) {
    const free = customers.filter((c) => c.ownerId === uid && !QUIET[c.id] && latest[c.id]?.date < today && latest[c.id].resolvedAt !== null).map((c) => latest[c.id]).sort((a, b) => a.date.localeCompare(b.date));
    list.forEach((k) => { const d = addDays(today, k); const at = free.findIndex((v) => v.date < d); if (at >= 0) free.splice(at, 1)[0].followUp = d; });
  }

  // Salesman 1 forgot to claim one recent day.
  const missed = claims.filter((c) => c.userId === 'u_jason' && c.status !== 'rejected' && c.date >= addDays(today, -6) && c.date <= addDays(today, -2) && dayVisits(c).length).pop();
  if (missed) claims.splice(claims.indexOf(missed), 1);

  // Salesman 2 sent the same petrol receipt twice, and skipped one shop photo.
  const [n1, n2] = waiting('u_nurul');
  const petrol = (c) => c?.items.find((i) => i.type === 'petrol');
  const before = claims.filter((c) => c.userId === 'u_nurul' && c.date <= addDays(today, -6) && petrol(c)).pop();
  if (n1 && before) { Object.assign(petrol(before), { fp: 'sample-1' }); Object.assign(petrol(n1), { fp: 'sample-1', amount: petrol(before).amount }); }
  if (n2) dayVisits(n2)[0].photo = null;

  // Salesman 3 checked in 1.8 km away once, and typed an old order number again.
  const w = waiting('u_weiling');
  if (w[1]) { const v = dayVisits(w[1])[0]; v.lat = +(v.lat + 0.0162).toFixed(5); v.dist = metres(v, customers.find((c) => c.id === v.customerId)); }
  if (w[2]) {
    const v = dayVisits(w[2])[0];
    const old = orders.filter((o) => o.userId === 'u_weiling' && o.date < addDays(today, -10)).pop();
    const own = orders.find((o) => o.visitId === v.id);
    if (own && old) own.number = old.number; else if (old) orders.push({ id: 'o' + (orders.length + 1), visitId: v.id, customerId: v.customerId, userId: 'u_weiling', date: v.date, number: old.number, amount: old.amount });
  }

  // Receipts that have already been read. Most agree with the claim. Salesman 3 typed a higher toll than the receipt
  // shows, and Salesman 4 used an old petrol receipt on a day without visits.
  const SHOPS = { petrol: 'Stesen Minyak Skudai', toll: 'Plaza Tol Skudai', meal: 'Restoran Seri Johor' };
  claims.filter((c) => c.status === 'submitted' && c.date >= addDays(today, -2)).forEach((c, k) => c.items.forEach((i, j) => {
    if (i.receipt) i.read = { isReceipt: true, type: i.type, amount: i.amount, date: c.date, shop: SHOPS[i.type], number: `R${40210 + k * 10 + j}` };
  }));
  const high = claims.find((c) => c.userId === 'u_weiling' && c.status === 'submitted' && c.items.some((i) => i.id === 'wl2'));
  if (high) high.items.find((i) => i.id === 'wl2').read.amount = 11.2;
  const idle = claims.find((c) => c.userId === 'u_kumar' && c.status === 'submitted' && !dayVisits(c).length);
  if (petrol(idle)?.read) petrol(idle).read.date = addDays(idle.date, -9);

  // Salesman 4's phone had location switched off once.
  const [k1] = waiting('u_kumar');
  if (k1) Object.assign(dayVisits(k1)[0], { lat: null, lng: null, locSource: 'none', dist: null });
}
