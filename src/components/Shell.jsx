import { NavLink, Outlet, useLocation } from 'react-router-dom';
import { House, Users, Target, ReceiptText, User, Map, BarChart3, FileText, Download, SlidersHorizontal, ClipboardCheck, MapPin, GraduationCap } from 'lucide-react';
import { useStore, useMe } from '../data/store.jsx';
import { useI18n } from '../lib/i18n.jsx';
import { UserAvatar } from './ui.jsx';
import Tour from './Tour.jsx';
import { LearnCard } from '../tour/Learn.jsx';
import { useTour } from '../tour/Tour.jsx';

const NAV = {
  salesman: [
    { to: '/s/today', label: 'Today', side: 'Today', icon: House },
    { to: '/s/customers', label: 'Customers', side: 'Customers', icon: Users },
    { to: '/s/week', label: 'Week', side: 'This week', icon: Target },
    { to: '/s/claims', label: 'Claims', side: 'My claims', icon: ReceiptText },
    { to: '/settings', label: 'Me', side: 'Settings', icon: User, sideIcon: SlidersHorizontal },
  ],
  accountant: [
    { to: '/a/review', label: 'Review', side: 'Claims to review', icon: ClipboardCheck, count: true },
    { to: '/a/claims', label: 'Claims', side: 'All claims', icon: FileText },
    { to: '/a/export', label: 'Export', side: 'Month-end export', icon: Download },
    { to: '/settings', label: 'Me', side: 'Settings', icon: User, sideIcon: SlidersHorizontal },
  ],
  boss: [
    { to: '/b/today', label: 'Today', side: 'Team today', icon: House },
    { to: '/b/map', label: 'Map', side: 'Today map', icon: Map },
    { to: '/b/team', label: 'Team', side: 'Team', icon: Users },
    { to: '/b/reports', label: 'Reports', side: '6-month report', icon: BarChart3 },
    { to: '/settings', label: 'Me', side: 'Settings', icon: User, sideIcon: SlidersHorizontal },
  ],
};

export default function Shell() {
  const { state, actions, saveFailed, toast } = useStore();
  const { at: lesson } = useTour();
  const me = useMe();
  const L = useI18n();
  const { t } = L;
  const loc = useLocation();
  const items = NAV[me.role];
  const waiting = state.claims.filter((c) => c.status === 'submitted').length;
  const isOn = (to) => loc.pathname === to || loc.pathname.startsWith(to + '/') || (to === '/s/claims' && loc.pathname.startsWith('/s/claim')) || (to === '/s/today' && loc.pathname.startsWith('/s/visit')) || (to === '/b/team' && /^\/b\/(customers|users|visit|orders)/.test(loc.pathname)) || (to === '/s/week' && loc.pathname === '/s/plan') || (to === '/b/today' && ['/b/plans', '/b/attention'].includes(loc.pathname)) || (to === '/s/customers' && loc.pathname.startsWith('/s/orders')) || (to === '/settings' && loc.pathname.startsWith('/learn') && innerWidth < 960);
  return (
    <div className="shell">
      <aside className="sidebar">
        <div className="brand">
          <div className="brand-mark"><MapPin size={18} /></div>
          <div><b>{t('Visit & Claim')}</b><small>{L.role(me.role)}</small></div>
        </div>
        <nav className="side-nav">
          {items.map((n) => {
            const Icon = n.sideIcon || n.icon;
            return (
              <NavLink key={n.to} to={n.to} data-tour={'nav' + n.to} className={() => 'side-link' + (isOn(n.to) ? ' on' : '')}>
                <Icon size={19} /> {t(n.side)}
                {n.count && waiting > 0 && <span className="count">{waiting}</span>}
              </NavLink>
            );
          })}
        </nav>
        <NavLink to="/learn" className={() => 'side-link learn-link' + (loc.pathname.startsWith('/learn') ? ' on' : '')}><GraduationCap size={19} /> {t('Tutorial')}</NavLink>
        <div className="side-foot">
          <UserAvatar u={me} sm />
          <div><b className="small">{L.userName(me)}</b><small>{t(me.team)}</small></div>
        </div>
      </aside>
      <main className="main">
        {saveFailed && <div className="alert amber small" style={{ marginBottom: 12 }}>{t("This browser isn't keeping changes, so they'll be lost when the page reloads.")}</div>}
        {loc.pathname === items[0].to && <LearnCard />}
        <Outlet />
      </main>
      <nav className="tabbar">
        {items.map((n) => {
          const Icon = n.icon;
          const on = isOn(n.to);
          return (
            <NavLink key={n.to} to={n.to} data-tour={'nav' + n.to} className={'tab' + (on ? ' on' : '')}>
              <span className="ic" style={{ position: 'relative' }}>
                <Icon size={21} />
                {n.count && waiting > 0 && <span style={{ position: 'absolute', top: 0, right: 8, background: 'var(--amber)', color: '#1f2937', fontSize: 10, fontWeight: 700, borderRadius: 8, padding: '0 5px' }}>{waiting}</span>}
              </span>
              {t(n.label)}
            </NavLink>
          );
        })}
      </nav>
      <Tour hold={!!lesson || loc.pathname.startsWith('/learn')} />
      {toast && <div className="toast" role="status">{toast.msg}{toast.undo && <button onClick={() => { toast.undo(); actions.closeToast(); }}>{t('Undo')}</button>}</div>}
    </div>
  );
}
