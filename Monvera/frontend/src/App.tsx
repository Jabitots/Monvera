import React from 'react';
import {
  BrowserRouter,
  Navigate,
  Route,
  Routes,
  useLocation,
} from 'react-router-dom';
import { AnimatePresence, MotionConfig, motion, useReducedMotion } from 'motion/react';
import { ToastProvider, useToast } from './hooks/useToast';
import { AuthProvider, useAuth } from './hooks/useAuth';
import { extractApiError } from './services/api';
import { Navigation } from './components/Navigation';
import { EDITORIAL_EASE } from './components/MotionPrimitives';
import { Dashboard } from './pages/Dashboard';
import { Products } from './pages/Products';
import { Orders } from './pages/Orders';
import { Customers } from './pages/Customers';
import { Login } from './pages/Login';
import { CustomerPortal } from './pages/CustomerPortal';
import { StaffManagement } from './pages/StaffManagement';
import { StaffModule } from './types';

const EditorialLoader: React.FC = () => (
  <div className="min-h-screen bg-[var(--color-cream)] flex flex-col items-center justify-center gap-3">
    <motion.div
      initial={{ opacity: 0, scale: 0.92 }}
      animate={{ opacity: 1, scale: 1 }}
      transition={{ duration: 0.4, ease: EDITORIAL_EASE }}
      className="w-11 h-11 rounded-xl bg-[#1E3B2F] text-[#F5F0E6] border border-[#C8B48A]/40 flex items-center justify-center font-serif text-base font-semibold shadow-[0_6px_18px_rgba(30,59,47,0.24)]"
    >
      M
    </motion.div>
    <p className="text-xs text-[var(--color-ink-muted)] tracking-wide">
      Verifying ledger session...
    </p>
  </div>
);

const NoModuleAccess: React.FC = () => {
  const { logout } = useAuth();
  const { notify } = useToast();

  const handleSignOut = async () => {
    try {
      await logout();
    } catch (error) {
      notify(extractApiError(error).message, 'error');
    }
  };

  return (
    <main className="min-h-screen bg-[var(--color-cream)] flex items-center justify-center p-6">
      <section className="w-full max-w-lg bg-[var(--color-surface-white)] border border-[var(--color-border)] rounded-md p-8 sm:p-10">
        <h1 className="font-serif text-3xl font-medium text-[var(--color-forest)]">
          No modules assigned
        </h1>
        <p className="mt-3 text-sm leading-relaxed text-[var(--color-ink-muted)]">
          A proprietor has not assigned any business modules to this staff
          account. Contact a proprietor to request access.
        </p>
        <button
          type="button"
          onClick={() => void handleSignOut()}
          className="btn-forest mt-7 px-5 py-3 rounded-[4px] text-sm font-medium bg-[#1E3B2F] text-[#F5F0E6] hover:bg-[#152B22]"
        >
          Sign out
        </button>
      </section>
    </main>
  );
};

interface ProtectedRouteProps {
  children: React.ReactNode;
  module?: StaffModule;
  proprietorOnly?: boolean;
  userOnly?: boolean;
}

const ProtectedRoute: React.FC<ProtectedRouteProps> = ({
  children,
  module,
  proprietorOnly = false,
  userOnly = false,
}) => {
  const { user, loading } = useAuth();
  if (loading) return <EditorialLoader />;
  if (!user) return <Navigate to="/login" replace />;
  if (userOnly) {
    return user.role === 'User' ? <>{children}</> : <Navigate to="/" replace />;
  }
  if (user.role === 'User') return <Navigate to="/portal" replace />;
  if (!['Proprietor', 'Staff'].includes(user.role)) return <NoModuleAccess />;
  if (proprietorOnly && user.role !== 'Proprietor') {
    return <Navigate to="/" replace />;
  }
  if (
    module &&
    user.role === 'Staff' &&
    !user.permissions.includes(module)
  ) {
    return <NoModuleAccess />;
  }
  return <>{children}</>;
};

const PublicOnlyRoute: React.FC<{ children: React.ReactNode }> = ({
  children,
}) => {
  const { user, loading } = useAuth();
  if (loading) return <EditorialLoader />;
  if (user) return <Navigate to={user.role === 'User' ? '/portal' : '/'} replace />;
  return <>{children}</>;
};

const HomeRoute: React.FC = () => {
  const { user, loading } = useAuth();
  if (loading) return <EditorialLoader />;
  if (!user) return <Navigate to="/login" replace />;
  if (user.role === 'Proprietor') {
    return (
      <PageTransition>
        <Dashboard />
      </PageTransition>
    );
  }
  if (user.role === 'User') {
    return (
      <PageTransition>
        <CustomerPortal />
      </PageTransition>
    );
  }
  const firstModule: Array<{ permission: StaffModule; path: string }> = [
    { permission: 'products', path: '/products' },
    { permission: 'orders', path: '/orders' },
    { permission: 'customers', path: '/customers' },
  ];
  const destination = firstModule.find(({ permission }) =>
    user.permissions.includes(permission)
  );
  return destination ? (
    <Navigate to={destination.path} replace />
  ) : (
    <NoModuleAccess />
  );
};

const PageTransition: React.FC<{ children: React.ReactNode }> = ({
  children,
}) => {
  const prefersReduced = useReducedMotion();
  return (
    <motion.div
      initial={prefersReduced ? false : { opacity: 0, y: 12 }}
      animate={{ opacity: 1, y: 0 }}
      exit={prefersReduced ? undefined : { opacity: 0, y: -8 }}
      transition={{ duration: 0.34, ease: EDITORIAL_EASE }}
    >
      {children}
    </motion.div>
  );
};

const AnimatedRoutes: React.FC = () => {
  const location = useLocation();
  const { user, loading } = useAuth();
  const showNavigation =
    !loading &&
    Boolean(user && ['Proprietor', 'Staff'].includes(user.role)) &&
    location.pathname !== '/login';

  return (
    <>
      {showNavigation ? <Navigation /> : null}
      <AnimatePresence mode="wait">
        <Routes location={location} key={location.pathname}>
          <Route
            path="/login"
            element={
              <PublicOnlyRoute>
                <PageTransition>
                  <Login />
                </PageTransition>
              </PublicOnlyRoute>
            }
          />
          <Route
            path="/"
            element={<HomeRoute />}
          />
          <Route
            path="/portal"
            element={
              <ProtectedRoute userOnly>
                <PageTransition>
                  <CustomerPortal />
                </PageTransition>
              </ProtectedRoute>
            }
          />
          <Route
            path="/products"
            element={
              <ProtectedRoute module="products">
                <PageTransition>
                  <Products />
                </PageTransition>
              </ProtectedRoute>
            }
          />
          <Route
            path="/orders"
            element={
              <ProtectedRoute module="orders">
                <PageTransition>
                  <Orders />
                </PageTransition>
              </ProtectedRoute>
            }
          />
          <Route
            path="/customers"
            element={
              <ProtectedRoute module="customers">
                <PageTransition>
                  <Customers />
                </PageTransition>
              </ProtectedRoute>
            }
          />
          <Route
            path="/team"
            element={
              <ProtectedRoute proprietorOnly>
                <PageTransition>
                  <StaffManagement />
                </PageTransition>
              </ProtectedRoute>
            }
          />
          <Route path="*" element={<Navigate to="/" replace />} />
        </Routes>
      </AnimatePresence>
    </>
  );
};

export function App() {
  return (
    <MotionConfig reducedMotion="user">
      <ToastProvider>
        <AuthProvider>
          <BrowserRouter>
            <AnimatedRoutes />
          </BrowserRouter>
        </AuthProvider>
      </ToastProvider>
    </MotionConfig>
  );
}

export default App;
