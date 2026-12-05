import React, { Suspense, lazy } from 'react';
import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom';
import { ToastProvider } from './context/ToastContext';
import { AppProvider } from './context/AppContext';
import { ToastContainer } from './components/ui/ToastContainer';
import { StorefrontLayout } from './components/layout/StorefrontLayout';

// Storefront Pages
import { HomePage } from './pages/storefront/HomePage';
import { ProductDetailPage } from './pages/storefront/ProductDetailPage';
import { ToolStatusPage } from './pages/storefront/ToolStatusPage';
import { WalletPage } from './pages/storefront/WalletPage';
import { LibraryPage } from './pages/storefront/LibraryPage';
import { AuthPage } from './pages/storefront/AuthPage';

// Admin Dashboard Pages (lazy-loaded chunks)
const AdminLayout = lazy(() =>
  import('./components/layout/AdminLayout').then((m) => ({ default: m.AdminLayout })),
);
const AdminOverviewPage = lazy(() =>
  import('./pages/admin/AdminOverviewPage').then((m) => ({ default: m.AdminOverviewPage })),
);
const AdminProductsPage = lazy(() =>
  import('./pages/admin/AdminProductsPage').then((m) => ({ default: m.AdminProductsPage })),
);
const AdminToolStatusPage = lazy(() =>
  import('./pages/admin/AdminToolStatusPage').then((m) => ({ default: m.AdminToolStatusPage })),
);
const AdminTransactionsPage = lazy(() =>
  import('./pages/admin/AdminTransactionsPage').then((m) => ({ default: m.AdminTransactionsPage })),
);
const AdminUsersPage = lazy(() =>
  import('./pages/admin/AdminUsersPage').then((m) => ({ default: m.AdminUsersPage })),
);
const AdminCouponsPage = lazy(() =>
  import('./pages/admin/AdminCouponsPage').then((m) => ({ default: m.AdminCouponsPage })),
);
const AdminSettingsPage = lazy(() =>
  import('./pages/admin/AdminSettingsPage').then((m) => ({ default: m.AdminSettingsPage })),
);

const RouteFallback: React.FC = () => (
  <div
    role="status"
    className="flex min-h-[60vh] items-center justify-center bg-[var(--bg-canvas)] text-sm text-[var(--ink-muted)]"
  >
    Đang tải giao diện…
  </div>
);

export const App: React.FC = () => {
  return (
    <ToastProvider>
      <AppProvider>
        <BrowserRouter>
          <Suspense fallback={<RouteFallback />}>
            <Routes>
              {/* Customer Storefront */}
              <Route element={<StorefrontLayout />}>
                <Route path="/" element={<HomePage />} />
                <Route path="/san-pham/:slug" element={<ProductDetailPage />} />
                <Route path="/trang-thai" element={<ToolStatusPage />} />
                <Route path="/vi" element={<WalletPage />} />
                <Route path="/kho-tool" element={<LibraryPage />} />
                <Route path="/dang-nhap" element={<AuthPage />} />
              </Route>

              {/* Admin Dashboard */}
              <Route path="/admin" element={<AdminLayout />}>
                <Route index element={<AdminOverviewPage />} />
                <Route path="san-pham" element={<AdminProductsPage />} />
                <Route path="trang-thai" element={<AdminToolStatusPage />} />
                <Route path="giao-dich" element={<AdminTransactionsPage />} />
                <Route path="khach-hang" element={<AdminUsersPage />} />
                <Route path="ma-giam-gia" element={<AdminCouponsPage />} />
                <Route path="cai-dat" element={<AdminSettingsPage />} />
              </Route>

              <Route path="*" element={<Navigate to="/" replace />} />
            </Routes>
          </Suspense>
        </BrowserRouter>
        <ToastContainer />
      </AppProvider>
    </ToastProvider>
  );
};

export default App;
