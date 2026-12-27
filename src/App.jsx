import { HashRouter, Routes, Route, Navigate, Outlet } from 'react-router-dom';
import { StoreProvider, useMe } from './data/store.jsx';
import Shell from './components/Shell.jsx';
import { TourProvider } from './tour/Tour.jsx';
import { Learn } from './tour/Learn.jsx';
import Start from './tour/Start.jsx';
import { Login, Settings, HOME } from './screens/shared.jsx';
import { STodayPage, SCustomers, CustomerPage, CheckIn, VisitForm, NewOrder, ClaimEditor, MyClaims, Week } from './screens/salesman.jsx';
import { Review, ClaimDetail, AllClaims, ExportPage } from './screens/accountant.jsx';
import { BToday, BMap, Attention, Team, Profile, Reports } from './screens/boss.jsx';
import { PlanVisits, TeamPlans } from './screens/plan.jsx';
import { CustomerForm, OrderDetail, TeamAdmin, UserForm, ImportCustomers } from './screens/details.jsx';

function Guard({ role, children }) {
  const me = useMe();
  if (!me) return <Navigate to="/login" replace />;
  if (role && me.role !== role) return <Navigate to={HOME[me.role]} replace />;
  return children;
}
function Home() {
  const me = useMe();
  return <Navigate to={me ? HOME[me.role] : '/login'} replace />;
}

// The tutorial opens for anyone, with the menu only when logged in.
const Open = () => (useMe() ? <Shell /> : <main className="main open"><Outlet /></main>);

export default function App() {
  return (
    <StoreProvider>
      <HashRouter>
       <TourProvider>
        <Routes>
          <Route path="/login" element={<Login />} />
          <Route path="/start" element={<Start />} />
          <Route element={<Open />}><Route path="/learn/:role?" element={<Learn />} /></Route>
          <Route element={<Guard><Shell /></Guard>}>
            <Route path="/settings" element={<Settings />} />
            <Route path="/s/today" element={<Guard role="salesman"><STodayPage /></Guard>} />
            <Route path="/s/customers" element={<Guard role="salesman"><SCustomers /></Guard>} />
            <Route path="/s/customers/new" element={<Guard role="salesman"><CustomerForm /></Guard>} />
            <Route path="/s/customers/import" element={<Guard role="salesman"><ImportCustomers /></Guard>} />
            <Route path="/s/customers/:id" element={<Guard role="salesman"><CustomerPage /></Guard>} />
            <Route path="/s/customers/:id/edit" element={<Guard role="salesman"><CustomerForm /></Guard>} />
            <Route path="/s/orders/:id" element={<Guard role="salesman"><OrderDetail /></Guard>} />
            <Route path="/s/checkin/:customerId" element={<Guard role="salesman"><CheckIn /></Guard>} />
            <Route path="/s/visit/:id" element={<Guard role="salesman"><VisitForm /></Guard>} />
            <Route path="/s/visit/:id/order" element={<Guard role="salesman"><NewOrder /></Guard>} />
            <Route path="/s/claim" element={<Guard role="salesman"><ClaimEditor /></Guard>} />
            <Route path="/s/claims" element={<Guard role="salesman"><MyClaims /></Guard>} />
            <Route path="/s/claims/:id" element={<Guard role="salesman"><ClaimEditor /></Guard>} />
            <Route path="/s/week" element={<Guard role="salesman"><Week /></Guard>} />
            <Route path="/s/plan" element={<Guard role="salesman"><PlanVisits /></Guard>} />
            <Route path="/a/review" element={<Guard role="accountant"><Review /></Guard>} />
            <Route path="/a/claims" element={<Guard role="accountant"><AllClaims /></Guard>} />
            <Route path="/a/claims/:id" element={<Guard role="accountant"><ClaimDetail /></Guard>} />
            <Route path="/a/export" element={<Guard role="accountant"><ExportPage /></Guard>} />
            <Route path="/b/today" element={<Guard role="boss"><BToday /></Guard>} />
            <Route path="/b/plans" element={<Guard role="boss"><TeamPlans /></Guard>} />
            <Route path="/b/attention" element={<Guard role="boss"><Attention /></Guard>} />
            <Route path="/b/map" element={<Guard role="boss"><BMap /></Guard>} />
            <Route path="/b/team" element={<Guard role="boss"><Team /></Guard>} />
            <Route path="/b/team/:id" element={<Guard role="boss"><Profile /></Guard>} />
            <Route path="/b/reports" element={<Guard role="boss"><Reports /></Guard>} />
            <Route path="/b/customers/new" element={<Guard role="boss"><CustomerForm boss /></Guard>} />
            <Route path="/b/customers/import" element={<Guard role="boss"><ImportCustomers boss /></Guard>} />
            <Route path="/b/customers/:id" element={<Guard role="boss"><CustomerPage boss /></Guard>} />
            <Route path="/b/customers/:id/edit" element={<Guard role="boss"><CustomerForm boss /></Guard>} />
            <Route path="/b/visit/:id" element={<Guard role="boss"><VisitForm /></Guard>} />
            <Route path="/b/orders/:id" element={<Guard role="boss"><OrderDetail boss /></Guard>} />
            <Route path="/b/users" element={<Guard role="boss"><TeamAdmin /></Guard>} />
            <Route path="/b/users/new" element={<Guard role="boss"><UserForm key="new" /></Guard>} />
            <Route path="/b/users/:id" element={<Guard role="boss"><UserForm /></Guard>} />
          </Route>
          <Route path="*" element={<Home />} />
        </Routes>
       </TourProvider>
      </HashRouter>
    </StoreProvider>
  );
}
