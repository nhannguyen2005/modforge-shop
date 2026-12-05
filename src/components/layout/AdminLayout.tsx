import React, { useEffect, useMemo, useState } from 'react';
import { Link, NavLink, Outlet, useNavigate } from 'react-router-dom';
import {
  LayoutDashboard,
  Package,
  Activity,
  Receipt,
  Users,
  TicketPercent,
  Settings,
  Store,
  LogOut,
  Boxes,
  Menu,
  X,
  ShieldAlert,
  Database,
} from 'lucide-react';
import { useApp } from '../../context/AppContext';
import { useDocumentMeta } from '../../hooks/useDocumentMeta';

export const AdminLayout: React.FC = () => {
  const { db, isConfigured, currentUser, logout } = useApp();
  const navigate = useNavigate();
  const [sidebarOpen, setSidebarOpen] = useState(false);

  useEffect(() => {
    if (!sidebarOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        setSidebarOpen(false);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [sidebarOpen]);

  useDocumentMeta({
    title: `Quản trị — ${db.settings.brandName}`,
    description: 'Bảng quản trị hệ thống bán Tool MMO, Mod Game, duyệt nạp VietQR và khách hàng.',
    noIndex: true,
  });

  const pendingDeposits = useMemo(
    () => db.deposits.filter((d) => d.status === 'pending').length,
    [db.deposits],
  );

  if (!currentUser || currentUser.role !== 'admin' || currentUser.status !== 'active') {
    return (
      <div className="flex min-h-screen items-center justify-center px-4">
        <div className="aurora-spotlight w-full max-w-md p-8 text-center">
          <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl border border-[var(--status-warn-border)] bg-[var(--status-warn-bg)] text-[var(--status-warn)]">
            <ShieldAlert aria-hidden="true" className="h-6 w-6" />
          </div>
          <h1 className="font-display mt-4 text-xl font-bold text-[var(--ink-primary)]">
            Khu vực dành cho Quản trị viên
          </h1>
          <p className="mt-2 text-sm leading-relaxed text-[var(--ink-muted)]">
            {currentUser
              ? `Tài khoản ${currentUser.email} hiện có vai trò Khách hàng và không có quyền truy cập Admin Dashboard.`
              : 'Vui lòng đăng nhập bằng tài khoản Quản trị viên để tiếp tục.'}
          </p>
          <div className="mt-6 flex flex-col gap-2.5">
            {!currentUser ? (
              <Link
                to="/dang-nhap"
                className="btn-aurora inline-flex h-11 w-full items-center justify-center rounded-xl px-4 text-sm font-bold"
              >
                Đăng nhập tài khoản Quản trị
              </Link>
            ) : null}
            <Link
              to="/"
              className="btn-boutique inline-flex h-11 w-full items-center justify-center rounded-xl px-4 text-sm font-semibold"
            >
              Quay lại Cửa hàng
            </Link>
          </div>
        </div>
      </div>
    );
  }

  const navLinks = [
    { to: '/admin', label: 'Tổng quan & Doanh thu', icon: LayoutDashboard, end: true },
    { to: '/admin/san-pham', label: 'Sản phẩm & Phiên bản', icon: Package, end: false },
    { to: '/admin/trang-thai', label: 'Trạng thái Tool', icon: Activity, end: false },
    {
      to: '/admin/giao-dich',
      label: 'Đơn hàng & Duyệt nạp',
      icon: Receipt,
      badge: pendingDeposits > 0 ? pendingDeposits : undefined,
      end: false,
    },
    { to: '/admin/khach-hang', label: 'Khách hàng & Ví', icon: Users, end: false },
    { to: '/admin/ma-giam-gia', label: 'Mã giảm giá', icon: TicketPercent, end: false },
    { to: '/admin/cai-dat', label: 'Cài đặt VietQR', icon: Settings, end: false },
  ];

  const sidebarContent = (
    <div className="flex h-full flex-col bg-white">
      <div className="flex h-[72px] items-center justify-between border-b border-[var(--border-subtle)] px-5">
        <Link to="/admin" className="flex items-center gap-2.5">
          <div
            style={{ background: 'var(--accent-gradient)' }}
            className="flex h-9 w-9 items-center justify-center rounded-xl text-white shadow-sm"
          >
            <Boxes aria-hidden="true" className="h-4 w-4" strokeWidth={2.2} />
          </div>
          <div>
            <p
              translate="no"
              className="font-display text-sm font-extrabold leading-tight text-[var(--ink-primary)]"
            >
              {db.settings.brandName}
            </p>
            <p
              translate="no"
              className="font-mono-code text-[10px] font-semibold tracking-wider text-[var(--accent-primary-text)]"
            >
              ADMIN CONSOLE
            </p>
          </div>
        </Link>
        <button
          type="button"
          onClick={() => setSidebarOpen(false)}
          aria-label="Đóng thanh điều hướng"
          className="flex h-8 w-8 items-center justify-center rounded-lg text-[var(--ink-muted)] hover:bg-[var(--bg-subtle)] hover:text-[var(--ink-primary)] lg:hidden"
        >
          <X aria-hidden="true" className="h-5 w-5" />
        </button>
      </div>

      <nav aria-label="Điều hướng quản trị" className="flex-1 space-y-1 overflow-y-auto px-3 py-4">
        {navLinks.map((item) => {
          const Icon = item.icon;
          return (
            <NavLink
              key={item.to}
              to={item.to}
              end={item.end}
              onClick={() => setSidebarOpen(false)}
              className={({ isActive }) =>
                `flex items-center justify-between rounded-xl px-3 py-2.5 text-sm font-medium transition-colors ${
                  isActive
                    ? 'bg-[var(--accent-primary-soft)] font-semibold text-[var(--accent-primary-text)]'
                    : 'text-[var(--ink-secondary)] hover:bg-[var(--bg-subtle)] hover:text-[var(--ink-primary)]'
                }`
              }
            >
              <span className="flex items-center gap-2.5">
                <Icon aria-hidden="true" className="h-4 w-4 shrink-0" />
                <span>{item.label}</span>
              </span>
              {item.badge !== undefined ? (
                <span
                  style={{ background: 'var(--accent-gradient)' }}
                  className="rounded-full px-2 py-0.5 font-mono-code text-[11px] font-bold leading-none text-white tabular-nums"
                >
                  {item.badge}
                </span>
              ) : null}
            </NavLink>
          );
        })}
      </nav>

      <div className="space-y-2 border-t border-[var(--border-subtle)] p-3">
        <div className="flex items-center gap-2 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-canvas)] px-3 py-2 font-mono-code text-xs text-[var(--ink-secondary)]">
          <span
            className={`live-beacon h-1.5 w-1.5 rounded-full ${
              isConfigured ? 'bg-[#10b981]' : 'bg-[#f59e0b]'
            }`}
          />
          <Database aria-hidden="true" className="h-3.5 w-3.5 shrink-0 text-[var(--accent-indigo)]" />
          <span translate="no" className="truncate">
            {isConfigured ? 'SUPABASE LIVE' : 'CHƯA KẾT NỐI DB'}
          </span>
        </div>

        <Link
          to="/"
          className="btn-boutique flex items-center gap-2 rounded-xl px-3 py-2 text-xs font-semibold"
        >
          <Store aria-hidden="true" className="h-4 w-4 text-[var(--accent-primary)]" />
          <span>Xem trang bán hàng</span>
        </Link>

        <button
          type="button"
          onClick={async () => {
            await logout();
            navigate('/');
          }}
          className="flex w-full cursor-pointer items-center gap-2 rounded-xl px-3 py-2 text-xs font-semibold text-[var(--status-danger)] transition-colors hover:bg-[var(--status-danger-bg)]"
        >
          <LogOut aria-hidden="true" className="h-4 w-4" />
          <span>Đăng xuất</span>
        </button>
      </div>
    </div>
  );

  return (
    <div className="flex min-h-screen">
      <a href="#main-content" className="skip-link">
        Chuyển đến nội dung chính
      </a>

      <aside className="hidden w-64 shrink-0 border-r border-[var(--border-subtle)] bg-white lg:block">
        <div className="sticky top-0 h-screen">{sidebarContent}</div>
      </aside>

      {sidebarOpen ? (
        <div
          className="fixed inset-0 z-50 flex bg-[#0f172a]/35 backdrop-blur-xs lg:hidden"
          onMouseDown={(e) => {
            if (e.target === e.currentTarget) setSidebarOpen(false);
          }}
        >
          <div
            role="dialog"
            aria-modal="true"
            aria-label="Menu điều hướng quản trị"
            className="overscroll-contain w-64 max-w-[85vw] border-r border-[var(--border-subtle)]"
          >
            {sidebarContent}
          </div>
        </div>
      ) : null}

      <div className="flex min-w-0 flex-1 flex-col">
        <header className="sticky top-0 z-30 flex h-[72px] items-center justify-between border-b border-[var(--border-subtle)] bg-white/85 px-4 backdrop-blur-xl sm:px-6">
          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={() => setSidebarOpen(true)}
              aria-label="Mở menu quản trị"
              className="btn-boutique flex h-9 w-9 items-center justify-center rounded-xl lg:hidden"
            >
              <Menu aria-hidden="true" className="h-4 w-4" />
            </button>
            <div className="font-display text-base font-bold text-[var(--ink-primary)]">
              Quản trị hệ thống {db.settings.brandName}
            </div>
          </div>

          <div className="flex items-center gap-3">
            <div className="hidden text-right sm:block">
              <p className="text-xs font-semibold text-[var(--ink-primary)]">
                {currentUser.fullName}
              </p>
              <p className="font-mono-code text-[11px] text-[var(--ink-muted)]">
                {currentUser.email}
              </p>
            </div>
            <Link
              to="/"
              className="btn-tint inline-flex h-9 items-center rounded-xl px-3.5 text-xs font-semibold"
            >
              Về Cửa hàng
            </Link>
          </div>
        </header>

        <main id="main-content" tabIndex={-1} className="flex-1 p-4 sm:p-6 lg:p-8">
          <div className="mx-auto max-w-6xl">
            <Outlet />
          </div>
        </main>
      </div>
    </div>
  );
};
