export const rm = (n) => 'RM ' + Number(n || 0).toLocaleString('en-MY', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
export const rm0 = (n) => 'RM ' + Math.round(n || 0).toLocaleString('en-MY');
export const rmK = (n) => (Math.abs(n) >= 10000 ? 'RM ' + (n / 1000).toFixed(1) + 'k' : rm0(n));
export const initials = (name) => name.split(/\s+/).filter(Boolean).slice(0, 2).map((w) => w[0]).join('').toUpperCase();
export const uid = (p = 'id') => p + '_' + Math.random().toString(36).slice(2, 9) + Date.now().toString(36).slice(-4);
export const sum = (arr, f = (x) => x) => arr.reduce((a, x) => a + (Number(f(x)) || 0), 0);
export const plural = (n, word, many) => `${n} ${n === 1 ? word : many || word + 's'}`;
