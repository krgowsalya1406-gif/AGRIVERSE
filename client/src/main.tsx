import { StrictMode, lazy, Suspense, type ReactNode } from 'react';
import { createRoot } from 'react-dom/client';
import { BrowserRouter, Navigate, Route, Routes, useLocation } from 'react-router-dom';
import './index.css';
import { AppProvider, useApp } from './lib/app';
import Layout from './components/Layout';
import { State } from './components/ui';
import Home from './pages/Home';
import Privacy from './pages/Privacy';
import { SignIn, SignUp, Forgot, Reset, Profile } from './pages/Auth';

// Split the signed-in screens so the first load stays small on slow networks.
const Dashboard = lazy(() => import('./pages/Dashboard'));
const ModulePage = lazy(() => import('./pages/Module'));
const AllModules = lazy(() => import('./pages/Module').then((m) => ({ default: m.AllModules })));
const Market = lazy(() => import('./pages/Market'));
const Product = lazy(() => import('./pages/Market').then((m) => ({ default: m.Product })));
const Orders = lazy(() => import('./pages/Market').then((m) => ({ default: m.Orders })));
const Bookings = lazy(() => import('./pages/Services').then((m) => ({ default: m.Bookings })));
const AI = lazy(() => import('./pages/AI'));
const Community = lazy(() => import('./pages/Community'));
const Admin = lazy(() => import('./pages/Admin'));

function Private({ children, admin }: { children: ReactNode; admin?: boolean }) {
  const { user, ready } = useApp();
  const loc = useLocation();
  if (!ready) return <State loading />;
  if (!user) return <Navigate to="/signin" replace state={{ from: loc.pathname }} />;
  if (admin && user.role !== 'admin') return <Navigate to="/dashboard" replace />;
  return <>{children}</>;
}

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <AppProvider>
      <BrowserRouter>
        <Suspense fallback={<State loading />}>
          <Routes>
            <Route element={<Layout />}>
              <Route path="/" element={<Home />} />
              <Route path="/signin" element={<SignIn />} />
              <Route path="/signup" element={<SignUp />} />
              <Route path="/forgot" element={<Forgot />} />
              <Route path="/reset" element={<Reset />} />
              <Route path="/privacy" element={<Privacy />} />
              <Route path="/modules" element={<AllModules />} />
              <Route path="/m/:slug" element={<ModulePage />} />
              <Route path="/market" element={<Market />} />
              <Route path="/market/:id" element={<Product />} />
              <Route path="/community" element={<Community />} />
              <Route path="/ai" element={<AI />} />
              <Route path="/dashboard" element={<Private><Dashboard /></Private>} />
              <Route path="/profile" element={<Private><Profile /></Private>} />
              <Route path="/orders" element={<Private><Orders /></Private>} />
              <Route path="/bookings" element={<Private><Bookings /></Private>} />
              <Route path="/admin" element={<Private admin><Admin /></Private>} />
              <Route path="*" element={<Navigate to="/" replace />} />
            </Route>
          </Routes>
        </Suspense>
      </BrowserRouter>
    </AppProvider>
  </StrictMode>,
);
