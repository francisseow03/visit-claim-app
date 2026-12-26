// English and Chinese. Every piece of text on screen goes through t(), keyed by its English wording.
import { useStore } from '../data/store.jsx';
import { parse, daysBetween, pad } from './dates.js';
import { ZH } from './zh.js';

export const LANGS = [['en', 'English'], ['zh', '中文']];

// Counted words: [singular, plural, Chinese measure word + noun].
const COUNT = {
  visit: ['visit', 'visits', '次拜访'], customer: ['customer', 'customers', '位客户'], order: ['order', 'orders', '笔订单'],
  claim: ['claim', 'claims', '笔报销'], receipt: ['receipt', 'receipts', '张收据'], day: ['day', 'days', '天'],
  stop: ['stop', 'stops', '个地点'], salesman: ['salesman', 'salesmen', '位业务员'], checkin: ['check-in', 'check-ins', '次打卡'],
  step: ['step', 'steps', '个步骤'],
  row: ['row', 'rows', '行'], potential: ['potential', 'potential', '位潜在客户'],
};

const DAYS_EN = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
const DAYS_LONG_EN = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
const DAYS_ZH = ['周日', '周一', '周二', '周三', '周四', '周五', '周六'];
const DAYS_LONG_ZH = ['星期日', '星期一', '星期二', '星期三', '星期四', '星期五', '星期六'];
const MONTHS_EN = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
const MONTHS_LONG_EN = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];

export function makeI18n(lang) {
  const zh = lang === 'zh';
  const t = (key, vars) => {
    let s = (zh && ZH[key]) || key;
    if (vars) for (const [k, v] of Object.entries(vars)) s = s.split(`{${k}}`).join(v);
    return s;
  };
  const n = (count, word) => { const w = COUNT[word]; return zh ? `${count}${w[2]}` : `${count} ${count === 1 ? w[0] : w[1]}`; };
  const fmtDate = (s) => { const d = parse(s); return zh ? `${d.getMonth() + 1}月${d.getDate()}日 ${DAYS_ZH[d.getDay()]}` : `${DAYS_EN[d.getDay()]}, ${d.getDate()} ${MONTHS_EN[d.getMonth()]}`; };
  const fmtLong = (s) => { const d = parse(s); return zh ? `${d.getMonth() + 1}月${d.getDate()}日 ${DAYS_LONG_ZH[d.getDay()]}` : `${DAYS_LONG_EN[d.getDay()]}, ${d.getDate()} ${MONTHS_LONG_EN[d.getMonth()]}`; };
  const fmtDayMonth = (s) => { const d = parse(s); return zh ? `${d.getMonth() + 1}月${d.getDate()}日` : `${d.getDate()} ${MONTHS_EN[d.getMonth()]}`; };
  const dayShort = (s) => (zh ? DAYS_ZH : DAYS_EN)[parse(s).getDay()];
  const monthName = (key) => { const [y, m] = key.split('-').map(Number); return zh ? `${y}年${m}月` : `${MONTHS_LONG_EN[m - 1]} ${y}`; };
  const monthOnly = (key) => { const m = Number(key.split('-')[1]); return zh ? `${m}月` : MONTHS_LONG_EN[m - 1]; };
  const monthShort = (key) => { const m = Number(key.split('-')[1]); return zh ? `${m}月` : MONTHS_EN[m - 1]; };
  const fmtTime = (tm) => {
    if (!tm) return '';
    const [h, m] = tm.split(':').map(Number);
    if (zh) return `${h < 12 ? '上午' : '下午'}${h % 12 || 12}:${pad(m)}`;
    return `${h % 12 || 12}:${pad(m)} ${h >= 12 ? 'PM' : 'AM'}`;
  };
  const relDay = (s, today) => {
    const k = daysBetween(s, today);
    if (k === 0) return t('Today');
    if (k === 1) return t('Yesterday');
    if (k < 7) return zh ? `${k}天前` : `${k} days ago`;
    return fmtDate(s);
  };
  // People are shown by their position only.
  const userName = (u) => {
    if (!u) return '';
    if (u.role === 'salesman') return zh ? `业务员 ${u.num}` : `Salesman ${u.num}`;
    return t(u.role === 'accountant' ? 'Accountant' : 'Boss');
  };
  const avatarText = (u) => {
    if (!u) return '';
    if (u.role === 'salesman') return (zh ? '业' : 'S') + u.num;
    return zh ? (u.role === 'accountant' ? '会' : '老') : u.role === 'accountant' ? 'A' : 'B';
  };
  const role = (r) => t({ salesman: 'Salesman', accountant: 'Accountant', boss: 'Boss' }[r]);
  // Distance from metres: "80 m", "1.8 km".
  const dist = (m) => {
    if (m < 1000) return `${Math.round(m / 10) * 10}${zh ? '米' : ' m'}`;
    const km = m / 1000;
    return `${km < 100 ? Math.round(km * 10) / 10 : Math.round(km)}${zh ? '公里' : ' km'}`;
  };
  return { lang, zh, t, n, dist, fmtDate, fmtLong, fmtDayMonth, dayShort, monthName, monthOnly, monthShort, fmtTime, relDay, userName, avatarText, role };
}

export function useI18n() {
  const { state } = useStore();
  return makeI18n(state.lang === 'zh' ? 'zh' : 'en');
}
