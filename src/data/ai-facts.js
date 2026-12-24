// The facts handed to each AI job, worked out here so the AI never has to guess a number.
import { addDays, weekStart, daysBetween, lastMonths, monthKey } from '../lib/dates.js';
import { sum } from '../lib/format.js';
import { salesmen, customer, user, claimTotal, claimChecks, lastVisit, attention, weekVisits, visitsFor, ordersForVisits } from './derived.js';

const WEEKDAYS = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
const weekday = (d) => { const [y, m, k] = d.split('-').map(Number); return WEEKDAYS[new Date(y, m - 1, k).getDay()]; };
const who = (state, id) => { const u = user(state, id); return u ? `Salesman ${u.num}` : 'Unknown'; };
const counted = (c) => c.status !== 'draft' && c.status !== 'rejected';
const saved = (v) => v.saved !== false;
const round = Math.round;
const bigger = (obj, max) => JSON.stringify(obj).length > max;

function waitingClaims(state) {
  return state.claims.filter((c) => c.status === 'submitted').map((c) => {
    const k = claimChecks(state, c);
    return { salesman: who(state, c.userId), date: c.date, amountRM: k.total, visits: k.visits.length, orders: k.orders.length, problems: k.flags.map((f) => f.label.replace('{n}', f.vars?.n)) };
  });
}

// Boss: this week in a few lines.
export function weekFacts(state, today) {
  return {
    today, weekday: weekday(today), weekStarted: weekStart(today),
    salesmen: salesmen(state).map((u) => {
      const visits = weekVisits(state, u.id, today);
      const orders = ordersForVisits(state, visits);
      const claims = state.claims.filter((c) => c.userId === u.id && c.date >= weekStart(today) && c.date <= today && counted(c));
      return { name: `Salesman ${u.num}`, visitsThisWeek: visits.length, visitsToday: visitsFor(state, u.id, today).length, ordersThisWeek: orders.length, salesThisWeekRM: round(sum(orders, (o) => o.amount)), claimedThisWeekRM: round(sum(claims, claimTotal)) };
    }),
    claimsWaitingForTheAccountant: waitingClaims(state),
  };
}

// Boss: notes from the last 30 days, newest first. visitIds[n - 1] is the visit behind note n.
export function voiceNotes(state, today) {
  const since = addDays(today, -30);
  const visits = state.visits.filter((v) => v.date >= since && saved(v) && v.notes?.trim()).sort((a, b) => (b.date + b.time).localeCompare(a.date + a.time)).slice(0, 300);
  const notes = visits.map((v, i) => [i + 1, v.date, customer(state, v.customerId)?.name || '', who(state, v.userId), v.purpose === 'Complaint' ? `Complaint, ${v.resolvedAt ? 'resolved' : 'still open'}` : v.purpose, v.notes.slice(0, 500)].join(' | '));
  while (bigger(notes, 55000)) notes.pop();
  return { notes, visitIds: visits.slice(0, notes.length).map((v) => v.id) };
}

// Boss: everything a question about the team might need, in short rows.
export function teamFacts(state, today) {
  const months = lastMonths(today, 6);
  const orders = new Map(), visits = new Map();
  state.orders.forEach((o) => orders.set(o.customerId, [...(orders.get(o.customerId) || []), o]));
  state.visits.filter(saved).forEach((v) => visits.set(v.customerId, (visits.get(v.customerId) || 0) + 1));
  const att = attention(state, today);
  const rows = state.customers.map((c) => {
    const os = orders.get(c.id) || [];
    return { last: lastVisit(state, c.id)?.date || '', row: [c.name, c.area, c.type, who(state, c.ownerId), lastVisit(state, c.id)?.date || 'never', visits.get(c.id) || 0, os.length, round(sum(os, (o) => o.amount)), os.reduce((m, o) => (o.date > m ? o.date : m), '') || 'never'].join(' | ') };
  }).sort((a, b) => b.last.localeCompare(a.last));
  const recent = state.visits.filter((v) => saved(v) && v.date >= addDays(today, -14)).sort((a, b) => (b.date + b.time).localeCompare(a.date + a.time))
    .map((v) => [v.date, v.time, who(state, v.userId), customer(state, v.customerId)?.name || '', v.purpose, (v.notes || '').slice(0, 300), (v.nextStep || '').slice(0, 120)].join(' | '));
  const facts = {
    today, weekday: weekday(today),
    records: 'Visits, orders and claims from the last 6 months. Claims count once sent, unless rejected.',
    salesmenByMonth: salesmen(state).map((u) => ({
      name: `Salesman ${u.num}`, area: u.team,
      visitsToday: visitsFor(state, u.id, today).length, visitsThisWeek: weekVisits(state, u.id, today).length, visitsLastWeek: weekVisits(state, u.id, addDays(today, -7)).length,
      months: months.map((m) => {
        const os = state.orders.filter((o) => o.userId === u.id && monthKey(o.date) === m);
        const items = state.claims.filter((c) => c.userId === u.id && monthKey(c.date) === m && counted(c)).flatMap((c) => c.items);
        const spent = (type) => round(sum(items.filter((i) => i.type === type), (i) => i.amount));
        return { month: m, visits: state.visits.filter((v) => v.userId === u.id && saved(v) && monthKey(v.date) === m).length, orders: os.length, salesRM: round(sum(os, (o) => o.amount)), petrolRM: spent('petrol'), tollRM: spent('toll'), mealsRM: spent('meal') };
      }),
    })),
    claimsWaitingForTheAccountant: waitingClaims(state),
    openComplaints: att.complaints.map(({ v, c }) => ({ customer: c.name, salesman: who(state, c.ownerId), since: v.date, note: v.notes })),
    overdueFollowUps: att.followUps.map(({ v, c, due }) => ({ customer: c.name, salesman: who(state, c.ownerId), due, nextStep: v.nextStep })),
    customersNotVisitedFor30Days: att.quiet.map(({ c, last }) => ({ customer: c.name, salesman: who(state, c.ownerId), lastVisit: last || 'never' })).slice(0, 40),
    customerColumns: 'name | area | type | salesman | last visit | visits in 6 months | orders in 6 months | sales in 6 months RM | last order',
    customers: rows.slice(0, 200).map((x) => x.row), customersInTotal: rows.length,
    visitColumns: 'date | time | salesman | customer | purpose | note | next step (visits from the last 14 days)',
    recentVisits: recent,
  };
  while (bigger(facts, 50000) && facts.recentVisits.length > 20) facts.recentVisits.splice(-10);
  while (bigger(facts, 50000) && facts.customers.length > 20) facts.customers.splice(-10);
  return facts;
}

// Salesman: what is known about one customer.
export function customerFacts(state, c, today) {
  const visits = state.visits.filter((v) => v.customerId === c.id && saved(v)).sort((a, b) => (b.date + b.time).localeCompare(a.date + a.time));
  const orders = state.orders.filter((o) => o.customerId === c.id).sort((a, b) => b.date.localeCompare(a.date));
  return {
    today, customer: c.name, area: c.area, type: c.type, contact: c.contact || '', aboutThem: (c.notes || '').slice(0, 600),
    daysSinceLastVisit: visits[0] ? daysBetween(visits[0].date, today) : null, visitsInSixMonths: visits.length,
    lastVisits: visits.slice(0, 6).map((v) => ({ date: v.date, purpose: v.purpose, note: (v.notes || '').slice(0, 600), nextStep: v.nextStep || '', ...(v.followUp ? { followUpOn: v.followUp, followUpDone: !!v.followUpDone } : {}), ...(v.purpose === 'Complaint' ? { complaintResolved: !!v.resolvedAt } : {}) })),
    openComplaints: visits.filter((v) => v.purpose === 'Complaint' && !v.resolvedAt).slice(0, 5).map((v) => ({ since: v.date, note: (v.notes || '').slice(0, 600) })),
    ordersInSixMonths: orders.length, salesInSixMonthsRM: round(sum(orders, (o) => o.amount)),
    lastOrders: orders.slice(0, 6).map((o) => ({ date: o.date, amountRM: o.amount })),
  };
}
// Changes when there is something new to say about the customer.
export const customerStamp = (state, c, today) => [c.id, today, lastVisit(state, c.id)?.id, state.orders.filter((o) => o.customerId === c.id).length, state.visits.filter((v) => v.customerId === c.id && v.purpose === 'Complaint' && saved(v) && !v.resolvedAt).length].join(':');
