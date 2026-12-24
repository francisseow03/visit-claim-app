// Draws a made-up receipt, so the receipt reader can be tried without a real one.
import { nowTime } from './dates.js';
const pick = (a) => a[Math.floor(Math.random() * a.length)];
const KIND = {
  petrol: { shop: 'STESEN MINYAK CONTOH', place: 'Skudai, Johor', line: 'RON95', amount: () => 40 + Math.floor(Math.random() * 100) / 2 },
  toll: { shop: 'PLAZA TOL CONTOH', place: 'Lebuhraya Contoh', line: 'KELAS 1', amount: () => pick([3.5, 5.8, 8.4, 11.2]) },
  meal: { shop: 'RESTORAN CONTOH', place: 'Masai, Johor', line: 'NASI + TEH O', amount: () => pick([8, 9.5, 12, 14.5]) },
};
export function sampleReceipt(type, date) {
  const k = KIND[type] || KIND.petrol;
  const total = k.amount().toFixed(2);
  const [y, m, d] = date.split('-');
  const c = document.createElement('canvas'); c.width = 540; c.height = 720;
  const g = c.getContext('2d');
  g.fillStyle = '#b98f63'; g.fillRect(0, 0, 540, 720);
  g.translate(270, 360); g.rotate(-0.02); g.fillStyle = '#fdfbf5'; g.fillRect(-205, -320, 410, 640);
  g.fillStyle = '#23272e'; g.textAlign = 'center';
  const mid = (s, yy, f) => { g.font = f; g.fillText(s, 0, yy); };
  mid(k.shop, -262, '700 27px monospace'); mid(k.place, -230, '20px monospace'); mid('CONTOH / SAMPLE', -196, '700 18px monospace');
  const row = (a, b, yy, f = '21px monospace') => { g.font = f; g.textAlign = 'left'; g.fillText(a, -175, yy); g.textAlign = 'right'; g.fillText(b, 175, yy); };
  row('No. resit', `S${10000 + Math.floor(Math.random() * 89999)}`, -140); row('Tarikh', `${d}/${m}/${y}`, -106); row('Masa', nowTime(), -72);
  g.fillRect(-175, -46, 350, 2);
  row(k.line, total, -4); g.fillRect(-175, 24, 350, 2);
  row('JUMLAH RM', total, 72, '700 28px monospace'); row('TUNAI', total, 112);
  mid('TERIMA KASIH', 190, '20px monospace');
  return c.toDataURL('image/jpeg', 0.75);
}
