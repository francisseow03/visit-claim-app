import { useEffect, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { ChevronLeft, Camera, MapPin } from 'lucide-react';
import { initials } from '../lib/format.js';
import { AREA_LIST, areaCenter } from '../data/seed.js';
import { proofOf, onMap } from '../data/derived.js';
import { useI18n } from '../lib/i18n.jsx';
import { practice } from '../lib/practice.js';

export const Avatar = ({ name, text, sm }) => <div className={'avatar' + (sm ? ' sm' : '')}>{text || initials(name)}</div>;
// Avatar for an app user, shown by position.
export function UserAvatar({ u, sm }) { const L = useI18n(); return <Avatar text={L.avatarText(u)} sm={sm} />; }
export const Pill = ({ tone = 'grey', children, nodot }) => <span className={`pill ${tone}${nodot ? ' nodot' : ''}`}>{children}</span>;

export function PageHeader({ title, sub, eyebrow, back, actions }) {
  const nav = useNavigate();
  const { t } = useI18n();
  return (
    <div className="ph">
      {back && (
        <button className="iconbtn" aria-label={t('Back')} onClick={() => (typeof back === 'string' ? nav(back) : nav(-1))}>
          <ChevronLeft size={20} />
        </button>
      )}
      <div className="grow">
        {eyebrow && <div className="eyebrow">{eyebrow}</div>}
        <h1>{title}</h1>
        {sub && <div className="sub">{sub}</div>}
      </div>
      {actions && <div className="ph-actions">{actions}</div>}
    </div>
  );
}

export function Stat({ k, v, s, sTone }) {
  return (
    <div className="card stat">
      <div className="k">{k}</div>
      <div className="v">{v}</div>
      {s && <div className="s" style={sTone ? { color: `var(--${sTone})` } : null}>{s}</div>}
    </div>
  );
}

export function Sheet({ open, onClose, title, children }) {
  useEffect(() => {
    if (!open) return;
    const k = (e) => e.key === 'Escape' && onClose();
    window.addEventListener('keydown', k);
    return () => window.removeEventListener('keydown', k);
  }, [open, onClose]);
  if (!open) return null;
  return (
    <div className="sheet-back" onClick={onClose}>
      <div className="sheet" role="dialog" aria-label={title} onClick={(e) => e.stopPropagation()}>
        <div className="grab" />
        {title && <h3>{title}</h3>}
        {children}
      </div>
    </div>
  );
}

// ---------- Sample pictures (drawn, so no photo files are needed) ----------
const SHOP = `<svg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 120 90'><rect width='120' height='90' fill='#dfe7ea'/><rect x='8' y='22' width='104' height='62' fill='#f6f1e7'/><rect x='8' y='14' width='104' height='14' fill='#d9443a'/><g fill='#fff'><rect x='8' y='28' width='13' height='6'/><rect x='34' y='28' width='13' height='6'/><rect x='60' y='28' width='13' height='6'/><rect x='86' y='28' width='13' height='6'/></g><g fill='#e5b53c'><rect x='21' y='28' width='13' height='6'/><rect x='47' y='28' width='13' height='6'/><rect x='73' y='28' width='13' height='6'/><rect x='99' y='28' width='13' height='6'/></g><rect x='16' y='42' width='40' height='32' fill='#5b7f95'/><g fill='#f2c14e'><rect x='19' y='46' width='7' height='6'/><rect x='29' y='46' width='7' height='6'/><rect x='39' y='46' width='7' height='6'/><rect x='19' y='56' width='7' height='6'/><rect x='34' y='56' width='7' height='6'/></g><rect x='64' y='42' width='40' height='42' fill='#3d5566'/><rect x='70' y='48' width='28' height='30' fill='#7aa3b8'/><rect x='0' y='84' width='120' height='6' fill='#8e9aa1'/></svg>`;
const RECEIPT = `<svg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 60 60'><rect width='60' height='60' fill='#c79c6e'/><path d='M14 6h32v46l-4-3-4 3-4-3-4 3-4-3-4 3-4-3-4 3z' fill='#fbf8f1'/><g fill='#9aa3ad'><rect x='19' y='12' width='22' height='3'/><rect x='18' y='20' width='16' height='2'/><rect x='36' y='20' width='6' height='2'/><rect x='18' y='25' width='14' height='2'/><rect x='36' y='25' width='6' height='2'/><rect x='18' y='30' width='18' height='2'/><rect x='36' y='30' width='6' height='2'/></g><rect x='18' y='37' width='24' height='3' fill='#4b5563'/></svg>`;
export const SAMPLE_SHOP = 'data:image/svg+xml;utf8,' + encodeURIComponent(SHOP);
export const SAMPLE_RECEIPT = 'data:image/svg+xml;utf8,' + encodeURIComponent(RECEIPT);

export function Photo({ src, kind = 'shop', size, onClick, alt }) {
  const url = src === 'sample' ? (kind === 'receipt' ? SAMPLE_RECEIPT : SAMPLE_SHOP) : src;
  if (!url) return <div className={'thumb' + (size ? ' ' + size : '')} style={{ display: 'grid', placeItems: 'center', color: '#98a2b3' }}><Camera size={16} /></div>;
  return <img className={'thumb' + (size ? ' ' + size : '')} src={url} alt={alt || ''} onClick={onClick} style={onClick ? { cursor: 'zoom-in' } : null} />;
}

// Picks a photo with the phone camera (or a file) and shrinks it before it is kept.
export async function shrink(file, max = 720, q = 0.55) {
  const url = URL.createObjectURL(file);
  try {
    const img = await new Promise((res, rej) => { const i = new Image(); i.onload = () => res(i); i.onerror = rej; i.src = url; });
    const scale = Math.min(1, max / Math.max(img.width, img.height));
    const c = document.createElement('canvas');
    c.width = Math.round(img.width * scale); c.height = Math.round(img.height * scale);
    c.getContext('2d').drawImage(img, 0, 0, c.width, c.height);
    return c.toDataURL('image/jpeg', q);
  } finally { URL.revokeObjectURL(url); }
}

// detail also hands over a larger copy, for reading small print. It is never kept.
export function PhotoButton({ onPhoto, children, className = 'btn', capture = true, detail }) {
  const ref = useRef(null);
  return (
    <>
      <button type="button" className={className} onClick={() => (practice.on ? onPhoto('sample', detail ? 'sample' : null) : ref.current?.click())}>{children}</button>
      <input ref={ref} type="file" accept="image/*" {...(capture ? { capture: 'environment' } : {})} hidden
        onChange={async (e) => { const f = e.target.files?.[0]; e.target.value = ''; if (f) { try { onPhoto(await shrink(f), detail ? await shrink(f, 1500, 0.7) : null); } catch { onPhoto(null); } } }} />
    </>
  );
}

export function PhotoViewer({ src, kind, onClose }) {
  const { t } = useI18n();
  if (!src) return null;
  const url = src === 'sample' ? (kind === 'receipt' ? SAMPLE_RECEIPT : SAMPLE_SHOP) : src;
  return (
    <Sheet open onClose={onClose} title={t(kind === 'receipt' ? 'Receipt' : 'Check-in photo')}>
      <img className="viewer" src={url} alt="" style={{ width: src === 'sample' ? '100%' : undefined }} />
      {src === 'sample' && <p className="muted small" style={{ marginTop: 10 }}>{t('Sample picture. Real photos taken in the app show here.')}</p>}
      <button className="btn block" style={{ marginTop: 14 }} onClick={onClose}>{t('Close')}</button>
    </Sheet>
  );
}

// What a check-in proves, in words: how far from the customer, or what is missing.
export function Proof({ v }) {
  const L = useI18n();
  const { t } = L;
  const p = proofOf(v);
  const loc = p.dist != null ? t('{d} from customer', { d: L.dist(p.dist) }) : t(p.loc === 'none' ? 'Location not confirmed' : 'Distance not checked');
  return <><span className={p.loc === 'far' || p.loc === 'none' ? 'warn-t' : undefined}>{loc}</span>{!p.photo && <> · <span className="warn-t">{t('No photo')}</span></>}</>;
}
// Says how many check-ins a map leaves out, so a missing pin is never a mystery.
export function OffMap({ state, visits }) {
  const { t, n } = useI18n();
  const off = visits.length - onMap(state, visits).length;
  return off ? <div className="small muted" style={{ marginTop: 8 }}>{t('{n} not on the map: no confirmed location, or too far away.', { n: n(off, 'checkin') })}</div> : null;
}

// ---------- Map: a drawn map of Johor Bahru and Kulai with pins placed by their coordinates ----------
export function MapView({ points, aspect = 0.55, labels = true, showAreas = true }) {
  const W = 600, H = Math.round(W * aspect);
  const pts = points.filter((p) => p.lat && p.lng);
  let lats = pts.map((p) => p.lat), lngs = pts.map((p) => p.lng);
  if (!pts.length) { lats = [1.45, 1.67]; lngs = [103.58, 103.92]; }
  let minLat = Math.min(...lats), maxLat = Math.max(...lats), minLng = Math.min(...lngs), maxLng = Math.max(...lngs);
  let spanLat = Math.max(maxLat - minLat, 0.02), spanLng = Math.max(maxLng - minLng, 0.02);
  // Keep the map's proportions true, then add a margin.
  if (spanLng * aspect > spanLat) spanLat = spanLng * aspect; else spanLng = spanLat / aspect;
  spanLat *= 1.35; spanLng *= 1.35;
  const cLat = (minLat + maxLat) / 2, cLng = (minLng + maxLng) / 2;
  const x = (lng) => ((lng - (cLng - spanLng / 2)) / spanLng) * W;
  const y = (lat) => (((cLat + spanLat / 2) - lat) / spanLat) * H;
  const { t } = useI18n();
  const areas = showAreas ? AREA_LIST.map((a) => ({ a, p: areaCenter(a) })).filter(({ p }) => { const X = x(p[1]), Y = y(p[0]); return X > 30 && X < W - 30 && Y > 14 && Y < H - 10; }) : [];
  const roads = [0.18, 0.42, 0.7].map((f) => f * H);
  const vroads = [0.14, 0.37, 0.61, 0.86].map((f) => f * W);
  return (
    <div className="map" style={{ aspectRatio: `${W} / ${H}` }}>
      <svg viewBox={`0 0 ${W} ${H}`} role="img" aria-label="Map">
        <rect width={W} height={H} fill="#eef0ec" />
        {vroads.map((X, i) => <rect key={'v' + i} x={X} y={0} width={10} height={H} fill="#fff" />)}
        {roads.map((Y, i) => <rect key={'h' + i} x={0} y={Y} width={W} height={10} fill="#fff" />)}
        {[[40, 30], [200, 50], [430, 20], [90, 200], [500, 150], [300, 230]].map(([a, b], i) => <rect key={'g' + i} x={a} y={b * aspect / 0.55} width={70} height={36} rx={6} fill="#dcebdc" />)}
        <path d={`M0 ${H * 0.62} C ${W * 0.3} ${H * 0.52}, ${W * 0.55} ${H * 0.72}, ${W} ${H * 0.55}`} stroke="#f6d27c" strokeWidth="16" fill="none" />
        <path d={`M0 ${H * 0.95} C ${W * 0.35} ${H * 0.86}, ${W * 0.6} ${H * 1.02}, ${W} ${H * 0.9} L ${W} ${H} L 0 ${H} Z`} fill="#bcd9ef" />
        {areas.map(({ a, p }) => <text key={a} x={x(p[1])} y={y(p[0]) - 14} textAnchor="middle" fontSize="12" fill="#8a94a0" fontWeight="500">{t(a)}</text>)}
        {pts.map((p, i) => {
          const X = x(p.lng), Y = y(p.lat);
          return (
            <g key={i} transform={`translate(${X},${Y})`}>
              <path d="M0 0 C -4 -8, -13 -13, -13 -22 A 13 13 0 1 1 13 -22 C 13 -13, 4 -8, 0 0 Z" fill={p.color || '#12786a'} stroke="#fff" strokeWidth="2" />
              {p.n != null ? <text x="0" y="-18" textAnchor="middle" fontSize="12" fontWeight="700" fill="#fff">{p.n}</text> : <circle cx="0" cy="-22" r="4.5" fill="#fff" />}
              {labels && p.label && <g><rect x="16" y="-34" rx="6" width={p.label.length * 6.6 + 12} height="20" fill="#fff" stroke="#e4e7ec" /><text x="22" y="-20" fontSize="12" fill="#101828">{p.label}</text></g>}
            </g>
          );
        })}
      </svg>
    </div>
  );
}

export const directionsUrl = (c) => `https://www.google.com/maps/dir/?api=1&destination=${c.lat},${c.lng}`;

export function Bars({ data, max, height = 140, fmt = (v) => v, showVal = true }) {
  const m = max || Math.max(1, ...data.map((d) => d.v));
  return (
    <div className="bars" style={{ height }}>
      {data.map((d, i) => (
        <div key={i} className={'b' + (d.on ? ' on' : '')}>
          {showVal && d.v > 0 && <span className="val">{fmt(d.v)}</span>}
          <i className={d.v === 0 ? 'empty' : d.tone || ''} style={{ height: `${(d.v / m) * 100 * 0.8}%` }} />
          <span className="lab">{d.label}</span>
        </div>
      ))}
    </div>
  );
}

export function useGeo() {
  const [state, setState] = useState({ status: 'idle' });
  const locate = () => new Promise((resolve) => {
    if (practice.on) { setState({ status: 'ok', ...practice.geo }); return resolve(practice.geo); }
    if (!('geolocation' in navigator)) { setState({ status: 'none' }); return resolve(null); }
    setState({ status: 'finding' });
    try {
      navigator.geolocation.getCurrentPosition(
        (p) => { const r = { lat: +p.coords.latitude.toFixed(5), lng: +p.coords.longitude.toFixed(5), acc: Math.round(p.coords.accuracy) }; setState({ status: 'ok', ...r }); resolve(r); },
        () => { setState({ status: 'denied' }); resolve(null); },
        { enableHighAccuracy: true, timeout: 9000, maximumAge: 60000 },
      );
    } catch { setState({ status: 'none' }); resolve(null); }
  });
  return [state, locate];
}

export const Empty = ({ icon: Icon = MapPin, children }) => (
  <div className="card pad muted small" style={{ textAlign: 'center', padding: 26 }}>
    <Icon size={22} style={{ marginBottom: 6 }} />
    <div>{children}</div>
  </div>
);
