import React, { useMemo, useState } from 'react';
import { Link, NavLink, Outlet, useNavigate } from 'react-router-dom';
import {
  Boxes,
  Wallet,
  ShoppingBag,
  Shield,
  LogOut,
  Menu,
  X,
  UserCheck,
  ArrowUpRight,
  AlertTriangle,
} from 'lucide-react';
import { useApp, useCart } from '../../context/AppContext';
import { formatVND, toSafeExternalUrl } from '../../lib/format';
import { CartDrawer } from './CartDrawer';

const NAV_ITEMS = [
  { to: '/', label: 'Cửa hàng', end: true },
  { to: '/trang-thai', label: 'Trạng thái', end: false },
  { to: '/kho-tool', label: 'Kho đã mua', end: false },
  { to: '/vi', label: 'Ví VietQR', end: false },
] as const;

export const StorefrontLayout: React.FC = () => {
  const { db, isConfigured, syncError, currentUser, logout } = useApp();
  const { cartProductIds, setCartOpen } = useCart();
  const navigate = useNavigate();
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  const pendingDepositsCount = useMemo(
    () => db.deposits.filter((d) => d.status === 'pending').length,
    [db.deposits],
  );

  return (
    <div className="flex min-h-screen flex-col text-[var(--ink-primary)]">
      <a href="#main-content" className="skip-link">
        Chuyển đến nội dung chính
      </a>

      {/* Soft Aurora Announcement Bar */}
      <div className="border-b border-[var(--accent-primary-border)]/70 bg-gradient-to-r from-[#eef2ff] via-[#f5f3ff] to-[#eff6ff]">
        <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-2 px-4 py-2 text-xs sm:px-6">
          <div className="flex min-w-0 items-center gap-2.5">
            <span className="inline-flex shrink-0 items-center gap-1.5 rounded-full border border-[var(--accent-primary-border)] bg-white px-2.5 py-0.5 font-mono-code text-[11px] font-semibold text-[var(--accent-primary-text)] shadow-2xs">
              <span
                className={`live-beacon h-1.5 w-1.5 rounded-full ${
                  isConfigured && !syncError ? 'bg-[#10b981]' : 'bg-[#f59e0b]'
                }`}
              />
              <span translate="no">{isConfigured && !syncError ? 'ONLINE' : 'SETUP'}</span>
            </span>
            <span className="truncate font-medium text-[var(--ink-secondary)]">
              {db.settings.announcement ||
                'Mua một lần, sở hữu trọn đời tệp tải phiên bản mới kèm mã kiểm định SHA-256.'}
            </span>
          </div>
        </div>
      </div>

      {!isConfigured || syncError ? (
        <div
          role="alert"
          className="border-b border-[var(--status-warn-border)] bg-[var(--status-warn-bg)] px-4 py-2.5 text-xs text-[var(--status-warn)]"
        >
          <div className="mx-auto flex max-w-7xl items-center gap-2 sm:px-2">
            <AlertTriangle aria-hidden="true" className="h-4 w-4 shrink-0" />
            <span>
              {!isConfigured ? (
                <>
                  Hệ thống chưa kết nối cơ sở dữ liệu Supabase. Hãy cấu hình{' '}
                  <code translate="no" className="font-mono-code font-bold">
                    VITE_SUPABASE_URL
                  </code>{' '}
                  và{' '}
                  <code translate="no" className="font-mono-code font-bold">
                    VITE_SUPABASE_ANON_KEY
                  </code>{' '}
                  trong biến môi trường (Vercel / <code translate="no">.env</code>).
                </>
              ) : (
                <>Lỗi kết nối cơ sở dữ liệu: {syncError}</>
              )}
            </span>
          </div>
        </div>
      ) : null}

      {/* Frosted Boutique White Sticky Header */}
      <header className="sticky top-0 z-40 border-b border-[var(--border-subtle)] bg-white/80 backdrop-blur-xl">
        <div className="mx-auto flex h-[72px] max-w-7xl items-center justify-between gap-4 px-4 sm:px-6">
          <div className="flex items-center gap-7">
            <Link to="/" className="group flex shrink-0 items-center gap-2.5">
              <div
                style={{ background: 'var(--accent-gradient)' }}
                className="flex h-10 w-10 items-center justify-center rounded-xl text-white shadow-[0_8px_20px_-6px_rgba(79,70,229,0.55)] transition-transform duration-150 group-hover:scale-[1.03]"
              >
                <Boxes aria-hidden="true" className="h-5 w-5" strokeWidth={2.2} />
              </div>
              <div className="leading-none">
                <span
                  translate="no"
                  className="font-display text-lg font-extrabold tracking-tight text-[var(--ink-primary)]"
                >
                  {db.settings.brandName}
                </span>
                <span
                  translate="no"
                  className="mt-0.5 block font-mono-code text-[10px] font-semibold tracking-wider text-[var(--accent-primary-text)]"
                >
                  SOFTWARE STORE
                </span>
              </div>
            </Link>

            <nav aria-label="Điều hướng chính" className="hidden items-center gap-1 md:flex">
              {NAV_ITEMS.map((item) => (
                <NavLink
                  key={item.to}
                  to={item.to}
                  end={item.end}
                  className={({ isActive }) =>
                    `rounded-full px-3.5 py-1.5 text-sm font-medium whitespace-nowrap transition-colors ${
                      isActive
                        ? 'bg-[var(--accent-primary-soft)] font-semibold text-[var(--accent-primary-text)]'
                        : 'text-[var(--ink-secondary)] hover:bg-[var(--bg-subtle)] hover:text-[var(--ink-primary)]'
                    }`
                  }
                >
                  {item.label}
                </NavLink>
              ))}
            </nav>
          </div>

          <div className="flex items-center gap-2">
            {currentUser?.role === 'admin' ? (
              <Link
                to="/admin"
                className="btn-tint hidden h-10 items-center gap-1.5 rounded-xl px-3.5 text-xs font-semibold sm:inline-flex"
              >
                <Shield aria-hidden="true" className="h-3.5 w-3.5" />
                <span>Admin</span>
                {pendingDepositsCount > 0 ? (
                  <span className="ml-0.5 rounded-full bg-[#4f46e5] px-1.5 py-0.5 font-mono-code text-[11px] font-bold leading-none text-white tabular-nums">
                    {pendingDepositsCount}
                  </span>
                ) : null}
              </Link>
            ) : null}

            {currentUser ? (
              <Link
                to="/vi"
                aria-label={`Số dư ví hiện tại ${formatVND(currentUser.balance)}`}
                className="btn-boutique hidden h-10 items-center gap-2 rounded-xl px-3.5 text-xs font-semibold text-[var(--ink-primary)] sm:inline-flex"
              >
                <Wallet aria-hidden="true" className="h-4 w-4 text-[var(--accent-indigo)]" />
                <span className="font-mono-code font-bold tabular-nums">
                  {formatVND(currentUser.balance)}
                </span>
              </Link>
            ) : null}

            <button
              type="button"
              onClick={() => setCartOpen(true)}
              aria-label={`Mở giỏ hàng (${cartProductIds.length} sản phẩm)`}
              className="btn-boutique relative inline-flex h-10 w-10 items-center justify-center rounded-xl text-[var(--ink-primary)]"
            >
              <ShoppingBag aria-hidden="true" className="h-4 w-4" strokeWidth={2.2} />
              {cartProductIds.length > 0 ? (
                <span
                  style={{ background: 'var(--accent-gradient)' }}
                  className="absolute -top-1.5 -right-1.5 flex h-5 min-w-5 items-center justify-center rounded-full px-1 font-mono-code text-[11px] font-bold text-white shadow-sm tabular-nums"
                >
                  {cartProductIds.length}
                </span>
              ) : null}
            </button>

            {currentUser ? (
              <div className="hidden items-center gap-1.5 sm:flex">
                <Link
                  to="/kho-tool"
                  className="btn-boutique inline-flex h-10 items-center gap-2 rounded-xl px-3 text-xs font-semibold text-[var(--ink-primary)]"
                >
                  <UserCheck aria-hidden="true" className="h-4 w-4 text-[var(--accent-primary)]" />
                  <span className="max-w-[118px] truncate">{currentUser.fullName}</span>
                </Link>
                <button
                  type="button"
                  onClick={async () => {
                    await logout();
                    navigate('/');
                  }}
                  aria-label="Đăng xuất"
                  className="btn-boutique inline-flex h-10 w-10 items-center justify-center rounded-xl text-[var(--ink-muted)] hover:border-[var(--status-danger-border)] hover:bg-[var(--status-danger-bg)] hover:text-[var(--status-danger)]"
                >
                  <LogOut aria-hidden="true" className="h-4 w-4" />
                </button>
              </div>
            ) : (
              <Link
                to="/dang-nhap"
                className="btn-aurora inline-flex h-10 items-center rounded-xl px-4 text-sm font-semibold"
              >
                Đăng nhập
              </Link>
            )}

            <button
              type="button"
              onClick={() => setMobileMenuOpen((v) => !v)}
              aria-expanded={mobileMenuOpen}
              aria-label="Mở menu điều hướng di động"
              className="btn-boutique inline-flex h-10 w-10 items-center justify-center rounded-xl text-[var(--ink-primary)] md:hidden"
            >
              {mobileMenuOpen ? (
                <X aria-hidden="true" className="h-5 w-5" />
              ) : (
                <Menu aria-hidden="true" className="h-5 w-5" />
              )}
            </button>
          </div>
        </div>

        {mobileMenuOpen ? (
          <div className="border-t border-[var(--border-subtle)] bg-white px-4 py-4 md:hidden">
            <nav aria-label="Điều hướng di động" className="flex flex-col gap-1.5">
              {NAV_ITEMS.map((item) => (
                <NavLink
                  key={item.to}
                  to={item.to}
                  end={item.end}
                  onClick={() => setMobileMenuOpen(false)}
                  className={({ isActive }) =>
                    `rounded-xl px-3.5 py-2.5 text-sm font-semibold ${
                      isActive
                        ? 'bg-[var(--accent-primary-soft)] text-[var(--accent-primary-text)]'
                        : 'text-[var(--ink-secondary)] hover:bg-[var(--bg-subtle)]'
                    }`
                  }
                >
                  {item.label}
                </NavLink>
              ))}
              {currentUser?.role === 'admin' ? (
                <Link
                  to="/admin"
                  onClick={() => setMobileMenuOpen(false)}
                  className="rounded-xl border border-[var(--accent-primary-border)] bg-[var(--accent-primary-soft)] px-3.5 py-2.5 text-sm font-semibold text-[var(--accent-primary-text)]"
                >
                  Mở Admin Dashboard ({pendingDepositsCount} chờ duyệt)
                </Link>
              ) : null}
              {currentUser ? (
                <div className="mt-2 flex items-center justify-between border-t border-[var(--border-subtle)] pt-3 text-xs">
                  <span className="text-[var(--ink-muted)]">
                    Số dư:{' '}
                    <strong className="font-mono-code text-[var(--ink-primary)] tabular-nums">
                      {formatVND(currentUser.balance)}
                    </strong>
                  </span>
                  <button
                    type="button"
                    onClick={async () => {
                      setMobileMenuOpen(false);
                      await logout();
                      navigate('/');
                    }}
                    className="font-semibold text-[var(--status-danger)]"
                  >
                    Đăng xuất
                  </button>
                </div>
              ) : null}
            </nav>
          </div>
        ) : null}
      </header>

      <main id="main-content" tabIndex={-1} className="flex-1">
        <Outlet />
      </main>

      {/* Clean Luminous Boutique Footer */}
      <footer className="mt-24 border-t border-[var(--border-subtle)] bg-white pb-[env(safe-area-inset-bottom)]">
        <div className="mx-auto max-w-7xl px-4 py-12 sm:px-6">
          <div className="grid grid-cols-1 gap-8 md:grid-cols-12">
            <div className="md:col-span-5">
              <div className="flex items-center gap-2.5">
                <div
                  style={{ background: 'var(--accent-gradient)' }}
                  className="flex h-9 w-9 items-center justify-center rounded-xl text-white shadow-sm"
                >
                  <Boxes aria-hidden="true" className="h-5 w-5" strokeWidth={2.2} />
                </div>
                <span
                  translate="no"
                  className="font-display text-xl font-extrabold tracking-tight text-[var(--ink-primary)]"
                >
                  {db.settings.brandName}
                </span>
              </div>
              <p className="mt-3.5 max-w-sm text-sm leading-relaxed text-[var(--ink-muted)]">
                {db.settings.tagline}. Phân phối tệp cài đặt theo phiên bản, đối chiếu mã băm
                SHA-256 và cập nhật changelog minh bạch trọn đời.
              </p>
            </div>

            <div className="md:col-span-3">
              <h2 className="font-mono-code text-xs font-semibold tracking-wider text-[var(--accent-primary-text)]">
                ĐIỀU HƯỚNG
              </h2>
              <ul className="mt-3.5 space-y-2.5 text-sm text-[var(--ink-secondary)]">
                <li>
                  <Link to="/" className="transition-colors hover:text-[var(--accent-indigo)]">
                    Danh mục Tool &amp; Mod
                  </Link>
                </li>
                <li>
                  <Link
                    to="/trang-thai"
                    className="transition-colors hover:text-[var(--accent-indigo)]"
                  >
                    Bảng trạng thái hoạt động
                  </Link>
                </li>
                <li>
                  <Link
                    to="/kho-tool"
                    className="transition-colors hover:text-[var(--accent-indigo)]"
                  >
                    Kho tải &amp; Lịch sử đơn hàng
                  </Link>
                </li>
                <li>
                  <Link to="/vi" className="transition-colors hover:text-[var(--accent-indigo)]">
                    Nạp số dư qua VietQR
                  </Link>
                </li>
              </ul>
            </div>

            <div className="md:col-span-4">
              <h2 className="font-mono-code text-xs font-semibold tracking-wider text-[var(--accent-primary-text)]">
                KÊNH HỖ TRỢ 24/7
              </h2>
              <ul className="mt-3.5 space-y-2.5 text-sm text-[var(--ink-secondary)]">
                <li>
                  <a
                    href={toSafeExternalUrl(db.settings.supportTelegram, 'https://t.me/modforge_support')}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-1.5 font-medium text-[var(--ink-primary)] transition-colors hover:text-[var(--accent-indigo)]"
                  >
                    <span>
                      Telegram:{' '}
                      <span translate="no">
                        {toSafeExternalUrl(
                          db.settings.supportTelegram,
                          'https://t.me/modforge_support',
                        ).replace(/^https?:\/\//, '')}
                      </span>
                    </span>
                    <ArrowUpRight aria-hidden="true" className="h-3.5 w-3.5" />
                  </a>
                </li>
                <li>
                  <a
                    href={toSafeExternalUrl(db.settings.supportDiscord, 'https://discord.gg/modforge')}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-1.5 font-medium text-[var(--ink-primary)] transition-colors hover:text-[var(--accent-indigo)]"
                  >
                    <span>
                      Discord:{' '}
                      <span translate="no">
                        {toSafeExternalUrl(
                          db.settings.supportDiscord,
                          'https://discord.gg/modforge',
                        ).replace(/^https?:\/\//, '')}
                      </span>
                    </span>
                    <ArrowUpRight aria-hidden="true" className="h-3.5 w-3.5" />
                  </a>
                </li>
                <li className="text-xs text-[var(--ink-muted)]">
                  Cổng VietQR:{' '}
                  <span className="font-semibold text-[var(--ink-secondary)]">
                    {db.settings.bankName}
                  </span>
                </li>
              </ul>
            </div>
          </div>

          <div className="mt-10 flex flex-col items-start justify-between gap-3 border-t border-[var(--border-subtle)] pt-6 font-mono-code text-xs text-[var(--ink-muted)] sm:flex-row sm:items-center">
            <p>
              © {new Date().getFullYear()} {db.settings.brandName} · REACT + SUPABASE + VIETQR
            </p>
            <p>MUA 1 LẦN · CẬP NHẬT PHIÊN BẢN TRỌN ĐỜI</p>
          </div>
        </div>
      </footer>

      <CartDrawer />
    </div>
  );
};
