import React, { useMemo } from 'react';
import { Link } from 'react-router-dom';
import {
  AreaChart,
  Area,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ResponsiveContainer,
} from 'recharts';
import {
  TrendingUp,
  Wallet,
  ShoppingBag,
  Clock,
  Check,
  ArrowUpRight,
  Users,
  ShieldCheck,
} from 'lucide-react';
import { useApp } from '../../context/AppContext';
import {
  CATEGORY_LABELS,
  formatCompactVND,
  formatDateTime,
  formatDayMonth,
  formatVND,
} from '../../lib/format';
import { ToolStatusBadge } from '../../components/ui/Badge';
import { PageHeader } from '../../components/ui/Primitives';
import type { DepositRequest, ProductCategory } from '../../types';

const BOUTIQUE_TOOLTIP_STYLE: React.CSSProperties = {
  backgroundColor: '#ffffff',
  borderRadius: '12px',
  border: '1px solid #e5e9f4',
  boxShadow: '0 14px 32px -10px rgba(15, 23, 42, 0.16)',
  color: '#0f172a',
  fontSize: '12px',
  fontWeight: 600,
};

export const AdminOverviewPage: React.FC = () => {
  const { db, approveDeposit } = useApp();

  const kpis = useMemo(() => {
    let totalRevenue = 0;
    let completedOrdersCount = 0;
    for (const o of db.orders) {
      if (o.status === 'completed') {
        totalRevenue += o.totalAmount;
        completedOrdersCount += 1;
      }
    }

    let totalApprovedDeposits = 0;
    let pendingAmount = 0;
    const pendingDeposits: DepositRequest[] = [];
    for (const d of db.deposits) {
      if (d.status === 'approved') {
        totalApprovedDeposits += d.amount;
      } else if (d.status === 'pending') {
        pendingDeposits.push(d);
        pendingAmount += d.amount;
      }
    }

    let activeUsers = 0;
    for (const u of db.users) {
      if (u.role === 'user' && u.status === 'active') activeUsers += 1;
    }

    let undetectedTools = 0;
    for (const p of db.products) {
      if (p.status === 'undetected') undetectedTools += 1;
    }

    return {
      totalRevenue,
      totalApprovedDeposits,
      completedOrdersCount,
      pendingDeposits,
      pendingAmount,
      activeUsers,
      undetectedTools,
      totalTools: db.products.length,
    };
  }, [db.orders, db.deposits, db.users, db.products]);

  const dailySeries = useMemo(() => {
    const days: { dateKey: string; label: string; doanhThu: number; napVi: number }[] = [];
    const today = new Date();
    for (let i = 6; i >= 0; i--) {
      const d = new Date(today.getFullYear(), today.getMonth(), today.getDate() - i);
      const key = d.toISOString().slice(0, 10);
      const label = formatDayMonth(d);
      days.push({ dateKey: key, label, doanhThu: 0, napVi: 0 });
    }
    const dayMap = new Map(days.map((x) => [x.dateKey, x]));

    for (const ord of db.orders) {
      if (ord.status !== 'completed') continue;
      const bucket = dayMap.get(ord.createdAt.slice(0, 10));
      if (bucket) bucket.doanhThu += ord.totalAmount;
    }

    for (const dep of db.deposits) {
      if (dep.status !== 'approved') continue;
      const bucket = dayMap.get((dep.processedAt ?? dep.createdAt).slice(0, 10));
      if (bucket) bucket.napVi += dep.amount;
    }

    return days;
  }, [db.orders, db.deposits]);

  const categorySeries = useMemo(() => {
    const totals: Record<ProductCategory, number> = {
      tool_mmo: 0,
      mod_game: 0,
      script_auto: 0,
      utility: 0,
    };
    for (const ord of db.orders) {
      if (ord.status !== 'completed') continue;
      const factor = ord.subtotal > 0 ? ord.totalAmount / ord.subtotal : 1;
      for (const item of ord.items) {
        totals[item.category] += Math.round(item.priceAtPurchase * factor);
      }
    }
    return (Object.keys(totals) as ProductCategory[]).map((cat) => ({
      category: CATEGORY_LABELS[cat],
      doanhThu: totals[cat],
    }));
  }, [db.orders]);

  return (
    <div className="space-y-6">
      <PageHeader
        title="Tổng quan kinh doanh & Vận hành"
        subtitle="Số liệu doanh thu bán tool, dòng tiền nạp VietQR và trạng thái công cụ cập nhật theo thời gian thực."
      />

      {/* Boutique KPI Row */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <div className="aurora-spotlight p-5">
          <div className="flex items-center justify-between">
            <span className="font-mono-code text-xs font-semibold text-[var(--accent-primary-text)]">
              DOANH THU BÁN
            </span>
            <span
              style={{ background: 'var(--accent-gradient)' }}
              className="flex h-8 w-8 items-center justify-center rounded-xl text-white shadow-xs"
            >
              <TrendingUp aria-hidden="true" className="h-4 w-4" />
            </span>
          </div>
          <p className="font-mono-code mt-3 text-2xl font-extrabold text-[var(--ink-primary)] tabular-nums">
            {formatVND(kpis.totalRevenue)}
          </p>
          <p className="mt-1 text-xs text-[var(--ink-muted)]">
            Từ {kpis.completedOrdersCount} đơn hàng hoàn tất
          </p>
        </div>

        <div className="aurora-card p-5">
          <div className="flex items-center justify-between">
            <span className="font-mono-code text-xs font-semibold text-[var(--status-ok)]">
              NẠP VIETQR DUYỆT
            </span>
            <span className="flex h-8 w-8 items-center justify-center rounded-xl border border-[var(--status-ok-border)] bg-[var(--status-ok-bg)] text-[var(--status-ok)]">
              <Wallet aria-hidden="true" className="h-4 w-4" />
            </span>
          </div>
          <p className="font-mono-code mt-3 text-2xl font-extrabold text-[var(--status-ok)] tabular-nums">
            {formatVND(kpis.totalApprovedDeposits)}
          </p>
          <p className="mt-1 text-xs text-[var(--ink-muted)]">Đã cộng vào sổ cái ví người dùng</p>
        </div>

        <Link
          to="/admin/giao-dich"
          className="aurora-card aurora-card-interactive border-[var(--status-warn-border)] p-5"
        >
          <div className="flex items-center justify-between">
            <span className="font-mono-code text-xs font-semibold text-[var(--status-warn)]">
              CHỜ DUYỆT VIETQR
            </span>
            <span className="flex h-8 w-8 items-center justify-center rounded-xl border border-[var(--status-warn-border)] bg-[var(--status-warn-bg)] text-[var(--status-warn)]">
              <Clock aria-hidden="true" className="h-4 w-4" />
            </span>
          </div>
          <p className="font-display mt-3 text-2xl font-extrabold text-[var(--ink-primary)] tabular-nums">
            {kpis.pendingDeposits.length} lệnh
          </p>
          <p className="mt-1 font-mono-code text-xs font-semibold text-[var(--status-warn)] tabular-nums">
            Tổng: {formatVND(kpis.pendingAmount)}
          </p>
        </Link>

        <div className="aurora-card p-5">
          <div className="flex items-center justify-between">
            <span className="font-mono-code text-xs font-semibold text-[var(--ink-muted)]">
              KHÁCH &amp; TOOL LIVE
            </span>
            <span className="flex h-8 w-8 items-center justify-center rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-canvas)] text-[var(--accent-indigo)]">
              <Users aria-hidden="true" className="h-4 w-4" />
            </span>
          </div>
          <p className="font-display mt-3 text-2xl font-extrabold text-[var(--ink-primary)] tabular-nums">
            {kpis.activeUsers} khách
          </p>
          <p className="mt-1 flex items-center gap-1 text-xs font-semibold text-[var(--status-ok)]">
            <ShieldCheck aria-hidden="true" className="h-3.5 w-3.5" />
            <span>
              {kpis.undetectedTools}/{kpis.totalTools} Tool đang Undetected
            </span>
          </p>
        </div>
      </div>

      {/* Stripe-Grade Light Recharts Row */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        <div className="aurora-card p-5 lg:col-span-7">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h2 className="font-display text-base font-bold text-[var(--ink-primary)]">
                Biểu đồ Doanh thu &amp; Nạp ví (7 ngày gần nhất)
              </h2>
              <p className="font-mono-code text-xs text-[var(--ink-muted)]">ĐƠN VỊ: VNĐ</p>
            </div>
            <div className="flex items-center gap-4 text-xs font-semibold">
              <span className="inline-flex items-center gap-1.5 text-[var(--ink-secondary)]">
                <span className="h-2.5 w-2.5 rounded-full bg-[#4f46e5]" />
                Doanh thu
              </span>
              <span className="inline-flex items-center gap-1.5 text-[var(--ink-secondary)]">
                <span className="h-2.5 w-2.5 rounded-full bg-[#059669]" />
                Nạp ví
              </span>
            </div>
          </div>

          <div className="mt-4 h-64 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <AreaChart data={dailySeries} margin={{ top: 10, right: 12, left: 0, bottom: 0 }}>
                <defs>
                  <linearGradient id="revFillAurora" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="5%" stopColor="#4f46e5" stopOpacity={0.22} />
                    <stop offset="95%" stopColor="#4f46e5" stopOpacity={0.01} />
                  </linearGradient>
                  <linearGradient id="depFillAurora" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="5%" stopColor="#059669" stopOpacity={0.18} />
                    <stop offset="95%" stopColor="#059669" stopOpacity={0.01} />
                  </linearGradient>
                </defs>
                <CartesianGrid strokeDasharray="4 4" stroke="#e5e9f4" vertical={false} />
                <XAxis
                  dataKey="label"
                  tick={{ fontSize: 12, fill: '#64748b', fontWeight: 500 }}
                  axisLine={{ stroke: '#e5e9f4' }}
                  tickLine={false}
                />
                <YAxis
                  tickFormatter={(v) => formatCompactVND(Number(v))}
                  tick={{ fontSize: 12, fill: '#64748b', fontWeight: 500 }}
                  axisLine={false}
                  tickLine={false}
                  width={56}
                />
                <Tooltip
                  formatter={(value: number, name: string) => [
                    formatVND(value),
                    name === 'doanhThu' ? 'Doanh thu bán' : 'Nạp ví VietQR',
                  ]}
                  contentStyle={BOUTIQUE_TOOLTIP_STYLE}
                  labelStyle={{ color: '#64748b', marginBottom: 4 }}
                />
                <Area
                  type="monotone"
                  dataKey="doanhThu"
                  stroke="#4f46e5"
                  strokeWidth={2.5}
                  fill="url(#revFillAurora)"
                />
                <Area
                  type="monotone"
                  dataKey="napVi"
                  stroke="#059669"
                  strokeWidth={2.2}
                  strokeDasharray="5 4"
                  fill="url(#depFillAurora)"
                />
              </AreaChart>
            </ResponsiveContainer>
          </div>
        </div>

        <div className="aurora-card p-5 lg:col-span-5">
          <h2 className="font-display text-base font-bold text-[var(--ink-primary)]">
            Doanh thu theo danh mục
          </h2>
          <p className="font-mono-code text-xs text-[var(--ink-muted)]">ĐƠN HÀNG HOÀN TẤT</p>

          <div className="mt-4 h-64 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={categorySeries} margin={{ top: 10, right: 10, left: 0, bottom: 0 }}>
                <defs>
                  <linearGradient id="catBarAurora" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="0%" stopColor="#2563eb" stopOpacity={0.95} />
                    <stop offset="100%" stopColor="#7c3aed" stopOpacity={0.85} />
                  </linearGradient>
                </defs>
                <CartesianGrid strokeDasharray="4 4" stroke="#e5e9f4" vertical={false} />
                <XAxis
                  dataKey="category"
                  tick={{ fontSize: 11, fill: '#64748b', fontWeight: 500 }}
                  axisLine={{ stroke: '#e5e9f4' }}
                  tickLine={false}
                />
                <YAxis
                  tickFormatter={(v) => formatCompactVND(Number(v))}
                  tick={{ fontSize: 12, fill: '#64748b', fontWeight: 500 }}
                  axisLine={false}
                  tickLine={false}
                  width={54}
                />
                <Tooltip
                  cursor={{ fill: 'rgba(79, 70, 229, 0.06)' }}
                  formatter={(value: number) => [formatVND(value), 'Doanh thu']}
                  contentStyle={BOUTIQUE_TOOLTIP_STYLE}
                  labelStyle={{ color: '#64748b', marginBottom: 4 }}
                />
                <Bar
                  dataKey="doanhThu"
                  fill="url(#catBarAurora)"
                  radius={[8, 8, 0, 0]}
                  maxBarSize={44}
                />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>
      </div>

      {/* Operational Queues */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        <div className="aurora-card overflow-hidden lg:col-span-7">
          <div className="flex items-center justify-between border-b border-[var(--border-subtle)] bg-[var(--bg-canvas)] px-5 py-4">
            <h2 className="font-display text-base font-bold text-[var(--ink-primary)]">
              Lệnh nạp VietQR cần duyệt ngay ({kpis.pendingDeposits.length})
            </h2>
            <Link
              to="/admin/giao-dich"
              className="inline-flex items-center gap-1 text-xs font-semibold text-[var(--accent-primary-text)] hover:underline"
            >
              <span>Xem tất cả</span>
              <ArrowUpRight aria-hidden="true" className="h-3.5 w-3.5" />
            </Link>
          </div>

          {kpis.pendingDeposits.length === 0 ? (
            <p className="px-5 py-10 text-center text-sm text-[var(--ink-muted)]">
              Tất cả lệnh nạp tiền đã được xử lý sạch sẽ.
            </p>
          ) : (
            <div className="divide-y divide-[var(--border-subtle)]">
              {kpis.pendingDeposits.slice(0, 5).map((dep) => (
                <div
                  key={dep.id}
                  className="flex flex-wrap items-center justify-between gap-3 px-5 py-3.5"
                >
                  <div className="min-w-0">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="text-sm font-semibold text-[var(--ink-primary)]">
                        {dep.userName}
                      </span>
                      <span className="rounded-md border border-[var(--accent-primary-border)] bg-[var(--accent-primary-soft)] px-2 py-0.5 font-mono-code text-xs font-semibold text-[var(--accent-primary-text)]">
                        {dep.transferContent}
                      </span>
                    </div>
                    <div className="mt-0.5 flex flex-wrap items-center gap-3 font-mono-code text-xs text-[var(--ink-muted)]">
                      <span>{dep.depositCode}</span>
                      <span>{formatDateTime(dep.createdAt)}</span>
                    </div>
                  </div>

                  <div className="flex items-center gap-3">
                    <span className="font-mono-code text-sm font-bold text-[var(--status-ok)] tabular-nums">
                      +{formatVND(dep.amount)}
                    </span>
                    <button
                      type="button"
                      onClick={() => void approveDeposit(dep.id)}
                      className="btn-aurora inline-flex h-8 items-center gap-1 rounded-lg px-3 text-xs font-semibold"
                    >
                      <Check aria-hidden="true" className="h-3.5 w-3.5" />
                      <span>Duyệt</span>
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>

        <div className="aurora-card overflow-hidden lg:col-span-5">
          <div className="flex items-center justify-between border-b border-[var(--border-subtle)] bg-[var(--bg-canvas)] px-5 py-4">
            <h2 className="font-display text-base font-bold text-[var(--ink-primary)]">
              Trạng thái Tool hiện tại
            </h2>
            <Link
              to="/admin/trang-thai"
              className="inline-flex items-center gap-1 text-xs font-semibold text-[var(--accent-primary-text)] hover:underline"
            >
              <span>Điều khiển</span>
              <ArrowUpRight aria-hidden="true" className="h-3.5 w-3.5" />
            </Link>
          </div>
          <div className="divide-y divide-[var(--border-subtle)]">
            {db.products.slice(0, 6).map((p) => (
              <div key={p.id} className="flex items-center justify-between gap-3 px-5 py-3">
                <div className="min-w-0">
                  <p className="truncate text-sm font-semibold text-[var(--ink-primary)]">
                    {p.name}
                  </p>
                  <p className="font-mono-code text-xs text-[var(--accent-primary-text)]">
                    {p.currentVersion}
                  </p>
                </div>
                <ToolStatusBadge status={p.status} display="code" />
              </div>
            ))}
          </div>
        </div>
      </div>

      <div className="aurora-card overflow-hidden">
        <div className="flex items-center justify-between border-b border-[var(--border-subtle)] bg-[var(--bg-canvas)] px-5 py-4">
          <div className="flex items-center gap-2">
            <ShoppingBag aria-hidden="true" className="h-4 w-4 text-[var(--accent-indigo)]" />
            <h2 className="font-display text-base font-bold text-[var(--ink-primary)]">
              Đơn hàng gần nhất
            </h2>
          </div>
          <Link
            to="/admin/giao-dich"
            className="text-xs font-semibold text-[var(--accent-primary-text)] hover:underline"
          >
            Quản lý đơn hàng
          </Link>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full min-w-[640px] text-left text-sm">
            <thead>
              <tr className="border-b border-[var(--border-subtle)] bg-white font-mono-code text-xs font-semibold text-[var(--ink-muted)]">
                <th className="px-5 py-3">Mã đơn</th>
                <th className="px-4 py-3">Khách hàng</th>
                <th className="px-4 py-3">Sản phẩm</th>
                <th className="px-4 py-3 text-right">Tổng tiền</th>
                <th className="px-5 py-3 text-right">Thời gian</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[var(--border-subtle)]">
              {db.orders.slice(0, 5).map((ord) => (
                <tr key={ord.id} className="transition-colors hover:bg-[var(--bg-canvas)]">
                  <td className="px-5 py-3 font-mono-code text-xs font-semibold text-[var(--ink-primary)]">
                    {ord.orderCode}
                  </td>
                  <td className="px-4 py-3">
                    <p className="text-xs font-semibold text-[var(--ink-primary)]">{ord.userName}</p>
                    <p className="text-[11px] text-[var(--ink-muted)]">{ord.userEmail}</p>
                  </td>
                  <td className="px-4 py-3 text-xs text-[var(--ink-secondary)]">
                    {ord.items.map((i) => i.productName).join(', ')}
                  </td>
                  <td className="px-4 py-3 text-right font-mono-code font-bold text-[var(--ink-primary)] tabular-nums">
                    {formatVND(ord.totalAmount)}
                  </td>
                  <td className="px-5 py-3 text-right font-mono-code text-xs text-[var(--ink-muted)] tabular-nums">
                    {formatDateTime(ord.createdAt)}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
};
