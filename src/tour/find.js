// Finds what a lesson step points at on the page, by its words in the language shown. Returns the elements to outline.
const squash = (s) => (s || '').replace(/\s+/g, ' ').trim();
const esc = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
const words = (t, key, starts) => new RegExp('^' + t(key).split(/\{\w+\}/).map(esc).join('.+') + (starts ? '' : '$'));
export const onScreen = (el) => { const r = el.getBoundingClientRect(); return r.width > 0 && r.height > 0 && getComputedStyle(el).visibility !== 'hidden'; };
const all = (css) => [...document.querySelectorAll(css)].filter((el) => !el.closest('.lesson') && onScreen(el));
// A sheet covers the page, so while one is open only its contents count.
const inFront = (list) => { const sheet = all('.sheet').pop(); const inside = sheet ? list.filter((el) => sheet.contains(el)) : []; return inside.length ? inside : list; };

function one(t, s) {
  if (s.aria) return all('[aria-label]').filter((el) => el.getAttribute('aria-label') === t(s.aria)).slice(0, 1);
  if (s.field) {
    const f = inFront(all('.field')).find((el) => squash(el.querySelector(':scope > span')?.textContent) === (s.field.endsWith(' *') ? t(s.field.slice(0, -2)) + ' *' : t(s.field)));
    return f ? [f.querySelector('input, textarea, select') || f] : [];
  }
  if (s.sec) { const h = all('.section-h').find((el) => words(t, s.sec).test(squash(el.querySelector('h2')?.textContent))); return h ? [h, h.nextElementSibling].filter((x) => x && onScreen(x)) : []; }
  const list = inFront(all(s.css));
  if (s.t) { const re = words(t, s.t, s.starts); return list.filter((el) => re.test(squash(el.textContent))).slice(0, 1); }
  if (s.has) {
    // The smallest match that contains the words somewhere inside it.
    const re = new RegExp(t(s.has).split(/\{\w+\}/).map(esc).join('.+'));
    return list.filter((el) => re.test(squash(el.textContent))).sort((a, b) => a.textContent.length - b.textContent.length).slice(0, 1);
  }
  return list.slice(0, 1);
}
export function find(t, at) {
  for (const s of [].concat(at)) { const r = one(t, s); if (r.length) return r; }
  return [];
}
export const ready = (t, wait) => !wait || (wait.gone ? !find(t, { css: 'button', ...wait }).length : find(t, wait).length > 0);
