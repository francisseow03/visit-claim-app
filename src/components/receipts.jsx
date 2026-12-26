import { useEffect, useState } from 'react';
import { Sparkles, Check, TriangleAlert } from 'lucide-react';
import { useI18n } from '../lib/i18n.jsx';
import { rm } from '../lib/format.js';
import { useStore, receiptIssues } from '../data/store.jsx';
import { practice } from '../lib/practice.js';
import { useAI, useTask, AiError } from './ai.jsx';

export const ITEM_NAME = { petrol: 'Petrol', toll: 'Toll', meal: 'Meal' };

// One line for each thing on a receipt that doesn't agree with the expense.
export function issueText(L, item, issue, date) {
  const { t } = L;
  const name = t(ITEM_NAME[item.type]);
  if (issue === 'amount') return t('{item}: claimed {a}, but the receipt says {b}', { item: name, a: rm(item.amount), b: rm(item.read.amount) });
  if (issue === 'date') return t('{item} receipt is dated {a}, not {b}', { item: name, a: L.fmtDate(item.read.date), b: L.fmtDate(date) });
  if (issue === 'type') return t('{item} receipt looks like a {other} receipt', { item: name, other: t(ITEM_NAME[item.read.type]).toLowerCase() });
  return t("{item} photo doesn't look like a receipt", { item: name });
}

// Salesman: reads a new receipt photo by itself, then says what it found and what doesn't match.
// photo is the larger copy of a photo just taken.
export function ReceiptReader({ receipt, photo, item, date, onRead, onAmount, onType }) {
  const L = useI18n();
  const { t } = L;
  const mode = useAI();
  const { busy, err, run, clear } = useTask();
  const read = item.read;
  const go = async (image) => { const v = await run('readReceipt', {}, image); if (v) onRead(v); };
  useEffect(() => { clear(); if (mode && photo) go(photo); }, [photo, mode]); // eslint-disable-line react-hooks/exhaustive-deps
  if (!receipt) return null;
  if (!read) {
    if (!mode || receipt === 'sample') return null;
    return (
      <div className="stack" style={{ gap: 6 }} aria-live="polite">
        {busy ? <span className="small muted row" style={{ gap: 6 }}><Sparkles size={15} /> {t('Reading the receipt…')}</span>
          : <button type="button" className="btn sm ai" onClick={() => go(photo || receipt)}><Sparkles size={15} /> {t(err ? 'Try again' : 'Read the receipt with AI')}</button>}
        <AiError>{err}</AiError>
      </div>
    );
  }
  const issues = receiptIssues({ ...item, receipt }, date).filter((x) => x !== 'amount');
  const differs = read.isReceipt && read.amount && item.amount > 0 && Math.abs(read.amount - item.amount) > 0.005;
  const found = [read.shop, read.date && L.fmtDate(read.date), read.amount && rm(read.amount)].filter(Boolean).join(' · ');
  return (
    <div className="stack" style={{ gap: 8 }} aria-live="polite">
      {read.isReceipt && found && <span className="small row" style={{ gap: 6, color: 'var(--green)', alignItems: 'flex-start' }}><Check size={15} style={{ flex: 'none', marginTop: 2 }} /> <span>{t('Read from the receipt: {found}', { found })}</span></span>}
      {read.isReceipt && !read.amount && <span className="small muted">{t("AI couldn't read the amount. Type it yourself.")}</span>}
      {differs && <Warn action={t('Use {amount}', { amount: rm(read.amount) })} onClick={() => onAmount(read.amount)}>{t('The receipt says {b}, but you typed {a}.', { a: rm(item.amount), b: rm(read.amount) })}</Warn>}
      {issues.map((x) => <Warn key={x} action={x === 'type' ? t('Change to {type}', { type: t(ITEM_NAME[read.type]) }) : null} onClick={() => onType(read.type)}>{issueText(L, item, x, date)}</Warn>)}
    </div>
  );
}
const Warn = ({ children, action, onClick }) => <div className="alert amber small"><TriangleAlert size={16} /><div>{children}{action && <button type="button" className="btn sm" style={{ marginTop: 8, display: 'flex' }} onClick={onClick}>{action}</button>}</div></div>;

// Accountant: reads the receipts in a claim that nobody has read yet. The results join the automatic checks.
export function ReadReceipts({ claim }) {
  const { actions } = useStore();
  const { t, n } = useI18n();
  const mode = useAI();
  const { busy, err, run } = useTask();
  const [left, setLeft] = useState(0);
  const unread = claim.items.filter((i) => i.receipt && (practice.on || i.receipt !== 'sample') && !i.read);
  if (!mode || (!unread.length && !busy)) return null;
  const go = async () => {
    for (const [k, i] of unread.entries()) {
      setLeft(unread.length - k);
      const v = await run('readReceipt', practice.on ? { item: i, date: claim.date } : {}, i.receipt);
      if (!v) break;
      actions.updateItem(claim.id, i.id, { read: v });
    }
  };
  return (
    <div className="stack" style={{ gap: 6 }} aria-live="polite">
      <button type="button" className="btn sm ai" disabled={busy} onClick={go}><Sparkles size={15} /> {busy ? t('Reading {n}…', { n: n(left, 'receipt') }) : t('Check {n} with AI', { n: n(unread.length, 'receipt') })}</button>
      <AiError>{err}</AiError>
    </div>
  );
}
