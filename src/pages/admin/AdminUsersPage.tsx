import React, { useDeferredValue, useMemo, useState } from 'react';
import {
  Wallet,
  Lock,
  Unlock,
  Shield,
  User as UserIcon,
  Eye,
  Plus,
  Minus,
} from 'lucide-react';
import { useApp } from '../../context/AppContext';
import {
  formatDateTime,
  formatSignedVND,
  formatVND,
  TX_TYPE_LABELS,
} from '../../lib/format';
import { Badge } from '../../components/ui/Badge';
import { Modal } from '../../components/ui/Modal';
import { FormField, PageHeader, SearchField } from '../../components/ui/Primitives';
import type { Product, UserProfile, UserRole } from '../../types';

export const AdminUsersPage: React.FC = () => {
  const { db, currentUser, productByIdMap, adjustUserBalance, toggleUserBan, updateUserRole } =
    useApp();
  const [search, setSearch] = useState('');
  const deferredSearch = useDeferredValue(search);
  const [roleFilter, setRoleFilter] = useState<UserRole | 'all'>('all');

  const [adjustTarget, setAdjustTarget] = useState<UserProfile | null>(null);
  const [adjustDir, setAdjustDir] = useState<'credit' | 'debit'>('credit');
  const [adjustAmount, setAdjustAmount] = useState<number>(100000);
  const [adjustNote, setAdjustNote] = useState('');
  const [adjustError, setAdjustError] = useState<string | null>(null);

  const [inspectTarget, setInspectTarget] = useState<UserProfile | null>(null);
  const [banConfirmTarget, setBanConfirmTarget] = useState<UserProfile | null>(null);

  const orderStatsByUserId = useMemo(() => {
    const map = new Map<string, { count: number; totalSpent: number }>();
    for (const o of db.orders) {
      if (o.status !== 'completed') continue;
      const prev = map.get(o.userId);
      if (prev) {
        prev.count += 1;
        prev.totalSpent += o.totalAmount;
      } else {
        map.set(o.userId, { count: 1, totalSpent: o.totalAmount });
      }
    }
    return map;
  }, [db.orders]);

  const filtered = useMemo(() => {
    const q = deferredSearch.trim().toLowerCase();
    return db.users.filter((u) => {
      if (roleFilter !== 'all' && u.role !== roleFilter) return false;
      if (!q) return true;
      return u.fullName.toLowerCase().includes(q) || u.email.toLowerCase().includes(q);
    });
  }, [db.users, roleFilter, deferredSearch]);

  const inspectedData = useMemo(() => {
    if (!inspectTarget) return null;
    const freshUser = db.users.find((u) => u.id === inspectTarget.id) ?? inspectTarget;
    const transactions = db.transactions.filter((t) => t.userId === freshUser.id);
    const owned: Product[] = [];
    for (const entry of db.library) {
      if (entry.userId !== freshUser.id) continue;
      const p = productByIdMap.get(entry.productId);
      if (p) owned.push(p);
    }
    return { user: freshUser, transactions, owned };
  }, [db.users, db.transactions, db.library, productByIdMap, inspectTarget]);

  const handleAdjustSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!adjustTarget) return;
    setAdjustError(null);
    const delta = adjustDir === 'credit' ? Math.abs(adjustAmount) : -Math.abs(adjustAmount);
    const res = await adjustUserBalance(adjustTarget.id, delta, adjustNote);
    if (!res.ok) {
      setAdjustError(res.message);
      return;
    }
    setAdjustTarget(null);
    setAdjustNote('');
  };

  return (
    <div className="space-y-6">
      <PageHeader
        title="Quản lý Khách hàng, Số dư & Phân quyền"
        subtitle="Tra cứu lịch sử mua hàng từng khách, cộng/trừ số dư có ghi sổ cái, khóa tài khoản vi phạm và phân quyền Admin/User."
      />

      <div className="flex flex-wrap items-center justify-between gap-3">
        <SearchField
          value={search}
          onChange={setSearch}
          label="Tìm khách hàng theo tên hoặc email"
          placeholder="Tìm theo tên hoặc email khách hàng…"
        />

        <div className="flex gap-1.5" role="group" aria-label="Lọc vai trò tài khoản">
          {(
            [
              { key: 'all', label: `Tất cả (${db.users.length})` },
              { key: 'user', label: 'Khách hàng' },
              { key: 'admin', label: 'Quản trị viên' },
            ] as const
          ).map((f) => (
            <button
              key={f.key}
              type="button"
              aria-pressed={roleFilter === f.key}
              onClick={() => setRoleFilter(f.key)}
              style={roleFilter === f.key ? { background: 'var(--accent-gradient)' } : undefined}
              className={`btn-tactile rounded-full border px-3.5 py-1.5 text-xs font-semibold ${
                roleFilter === f.key
                  ? 'border-transparent text-white shadow-xs'
                  : 'border-[var(--border-subtle)] bg-white text-[var(--ink-secondary)] hover:border-[var(--accent-primary-border)]'
              }`}
            >
              {f.label}
            </button>
          ))}
        </div>
      </div>

      <div className="aurora-card overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full min-w-[880px] text-left text-sm">
            <thead>
              <tr className="border-b border-[var(--border-subtle)] bg-[var(--bg-canvas)] font-mono-code text-xs font-semibold text-[var(--ink-muted)]">
                <th className="px-5 py-3">Tài khoản</th>
                <th className="px-4 py-3">Vai trò</th>
                <th className="px-4 py-3">Trạng thái</th>
                <th className="px-4 py-3 text-right">Số dư ví</th>
                <th className="px-4 py-3 text-right">Đơn hàng / Đã chi</th>
                <th className="px-5 py-3 text-right">Thao tác quản trị</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[var(--border-subtle)]">
              {filtered.map((user) => {
                const stats = orderStatsByUserId.get(user.id) ?? { count: 0, totalSpent: 0 };
                const isSelf = currentUser?.id === user.id;

                return (
                  <tr key={user.id} className="transition-colors hover:bg-[var(--bg-canvas)]">
                    <td className="px-5 py-3.5">
                      <p className="font-semibold text-[var(--ink-primary)]">
                        {user.fullName}
                        {isSelf ? (
                          <span className="ml-1.5 text-[11px] font-semibold text-[var(--accent-primary-text)]">
                            (Bạn)
                          </span>
                        ) : null}
                      </p>
                      <p className="text-xs text-[var(--ink-muted)]">{user.email}</p>
                    </td>
                    <td className="px-4 py-3.5">
                      <select
                        name={`role-${user.id}`}
                        aria-label={`Vai trò của ${user.fullName}`}
                        disabled={isSelf}
                        value={user.role}
                        onChange={(e) => void updateUserRole(user.id, e.target.value as UserRole)}
                        className="aurora-input h-8 px-2 text-xs font-semibold disabled:opacity-55"
                      >
                        <option value="user">Khách hàng (User)</option>
                        <option value="admin">Quản trị (Admin)</option>
                      </select>
                    </td>
                    <td className="px-4 py-3.5">
                      <Badge tone={user.status === 'active' ? 'ok' : 'danger'}>
                        {user.status === 'active' ? 'Đang hoạt động' : 'Đã khóa'}
                      </Badge>
                    </td>
                    <td className="px-4 py-3.5 text-right font-mono-code font-bold text-[var(--ink-primary)] tabular-nums">
                      {formatVND(user.balance)}
                    </td>
                    <td className="px-4 py-3.5 text-right text-xs">
                      <p className="font-mono-code font-semibold text-[var(--ink-primary)] tabular-nums">
                        {formatVND(stats.totalSpent)}
                      </p>
                      <p className="text-[var(--ink-muted)]">{stats.count} đơn hoàn tất</p>
                    </td>
                    <td className="px-5 py-3.5">
                      <div className="flex items-center justify-end gap-1.5">
                        <button
                          type="button"
                          onClick={() => setInspectTarget(user)}
                          className="btn-boutique inline-flex h-8 items-center gap-1 rounded-lg px-2.5 text-xs font-semibold"
                        >
                          <Eye aria-hidden="true" className="h-3.5 w-3.5" />
                          <span>Lịch sử</span>
                        </button>

                        <button
                          type="button"
                          onClick={() => {
                            setAdjustTarget(user);
                            setAdjustDir('credit');
                            setAdjustAmount(100000);
                            setAdjustNote('');
                            setAdjustError(null);
                          }}
                          className="btn-tint inline-flex h-8 items-center gap-1 rounded-lg px-2.5 text-xs font-semibold"
                        >
                          <Wallet aria-hidden="true" className="h-3.5 w-3.5" />
                          <span>Cộng/Trừ ví</span>
                        </button>

                        <button
                          type="button"
                          disabled={isSelf}
                          onClick={() => setBanConfirmTarget(user)}
                          aria-label={
                            user.status === 'active'
                              ? `Khóa tài khoản ${user.fullName}`
                              : `Mở khóa tài khoản ${user.fullName}`
                          }
                          className={`btn-tactile inline-flex h-8 w-8 items-center justify-center rounded-lg border disabled:opacity-40 ${
                            user.status === 'active'
                              ? 'border-[var(--status-danger-border)] bg-[var(--status-danger-bg)] text-[var(--status-danger)] hover:bg-rose-100'
                              : 'border-[var(--status-ok-border)] bg-[var(--status-ok-bg)] text-[var(--status-ok)] hover:bg-emerald-100'
                          }`}
                        >
                          {user.status === 'active' ? (
                            <Lock aria-hidden="true" className="h-3.5 w-3.5" />
                          ) : (
                            <Unlock aria-hidden="true" className="h-3.5 w-3.5" />
                          )}
                        </button>
                      </div>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>

      <Modal
        open={Boolean(adjustTarget)}
        onClose={() => setAdjustTarget(null)}
        title={adjustTarget ? `Điều chỉnh số dư: ${adjustTarget.fullName}` : ''}
        subtitle={adjustTarget ? `Số dư hiện tại: ${formatVND(adjustTarget.balance)}` : undefined}
        maxWidthClass="max-w-md"
      >
        <form onSubmit={handleAdjustSubmit} className="space-y-4">
          <div className="grid grid-cols-2 gap-2" role="group" aria-label="Loại điều chỉnh">
            <button
              type="button"
              aria-pressed={adjustDir === 'credit'}
              onClick={() => setAdjustDir('credit')}
              className={`btn-tactile flex h-10 items-center justify-center gap-1.5 rounded-xl border text-sm font-semibold ${
                adjustDir === 'credit'
                  ? 'border-[var(--status-ok-border)] bg-[var(--status-ok-bg)] text-[var(--status-ok)]'
                  : 'border-[var(--border-subtle)] bg-[var(--bg-canvas)] text-[var(--ink-secondary)]'
              }`}
            >
              <Plus aria-hidden="true" className="h-4 w-4" />
              <span>Cộng tiền</span>
            </button>
            <button
              type="button"
              aria-pressed={adjustDir === 'debit'}
              onClick={() => setAdjustDir('debit')}
              className={`btn-tactile flex h-10 items-center justify-center gap-1.5 rounded-xl border text-sm font-semibold ${
                adjustDir === 'debit'
                  ? 'border-[var(--status-danger-border)] bg-[var(--status-danger-bg)] text-[var(--status-danger)]'
                  : 'border-[var(--border-subtle)] bg-[var(--bg-canvas)] text-[var(--ink-secondary)]'
              }`}
            >
              <Minus aria-hidden="true" className="h-4 w-4" />
              <span>Trừ tiền</span>
            </button>
          </div>

          <FormField label="Số tiền (VNĐ)" required>
            {(props) => (
              <input
                {...props}
                name="adjustAmount"
                type="number"
                inputMode="numeric"
                autoComplete="off"
                min={1000}
                step={1000}
                required
                value={adjustAmount}
                onChange={(e) => setAdjustAmount(Number(e.target.value))}
                className="aurora-input h-10 w-full px-3 font-mono-code text-sm font-bold tabular-nums"
              />
            )}
          </FormField>

          <FormField label="Lý do điều chỉnh (ghi vào sổ cái giao dịch)" required>
            {(props) => (
              <input
                {...props}
                name="adjustNote"
                type="text"
                autoComplete="off"
                required
                value={adjustNote}
                onChange={(e) => setAdjustNote(e.target.value)}
                placeholder="VD: Cộng thưởng giới thiệu / Đối soát chuyển khoản thủ công…"
                className="aurora-input h-10 w-full px-3 text-sm"
              />
            )}
          </FormField>

          {adjustError ? (
            <p
              role="alert"
              className="rounded-xl border border-[var(--status-danger-border)] bg-[var(--status-danger-bg)] px-3 py-2 text-xs text-[var(--status-danger)]"
            >
              {adjustError}
            </p>
          ) : null}

          <div className="flex justify-end gap-2 pt-2">
            <button
              type="button"
              onClick={() => setAdjustTarget(null)}
              className="btn-boutique h-9 rounded-xl px-4 text-xs font-semibold"
            >
              Hủy
            </button>
            <button type="submit" className="btn-aurora h-9 rounded-xl px-4 text-xs font-semibold">
              Xác nhận cập nhật ví
            </button>
          </div>
        </form>
      </Modal>

      <Modal
        open={Boolean(inspectedData)}
        onClose={() => setInspectTarget(null)}
        title={inspectedData ? `Hồ sơ khách hàng: ${inspectedData.user.fullName}` : ''}
        subtitle={inspectedData?.user.email}
        maxWidthClass="max-w-2xl"
      >
        {inspectedData ? (
          <div className="space-y-5">
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
              <div className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-canvas)] p-3.5">
                <p className="text-xs text-[var(--ink-muted)]">Số dư hiện tại</p>
                <p className="mt-1 font-mono-code text-lg font-extrabold text-[var(--accent-primary-text)] tabular-nums">
                  {formatVND(inspectedData.user.balance)}
                </p>
              </div>
              <div className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-canvas)] p-3.5">
                <p className="text-xs text-[var(--ink-muted)]">Tool đang sở hữu</p>
                <p className="mt-1 font-display text-lg font-extrabold text-[var(--ink-primary)] tabular-nums">
                  {inspectedData.owned.length} sản phẩm
                </p>
              </div>
              <div className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-canvas)] p-3.5">
                <p className="text-xs text-[var(--ink-muted)]">Vai trò</p>
                <p className="mt-1 inline-flex items-center gap-1.5 text-sm font-bold text-[var(--ink-primary)]">
                  {inspectedData.user.role === 'admin' ? (
                    <Shield aria-hidden="true" className="h-4 w-4 text-[var(--accent-indigo)]" />
                  ) : (
                    <UserIcon aria-hidden="true" className="h-4 w-4 text-[var(--ink-muted)]" />
                  )}
                  <span>{inspectedData.user.role === 'admin' ? 'Admin' : 'Khách hàng'}</span>
                </p>
              </div>
            </div>

            <div>
              <h4 className="text-sm font-bold text-[var(--ink-primary)]">
                Tool đã mở khóa ({inspectedData.owned.length})
              </h4>
              {inspectedData.owned.length === 0 ? (
                <p className="mt-1 text-xs text-[var(--ink-muted)]">Chưa sở hữu sản phẩm nào.</p>
              ) : (
                <div className="mt-2 flex flex-wrap gap-2">
                  {inspectedData.owned.map((p) => (
                    <Badge key={p.id} tone="brand">
                      {p.name} ({p.currentVersion})
                    </Badge>
                  ))}
                </div>
              )}
            </div>

            <div>
              <h4 className="text-sm font-bold text-[var(--ink-primary)]">
                Lịch sử biến động số dư ({inspectedData.transactions.length})
              </h4>
              {inspectedData.transactions.length === 0 ? (
                <p className="mt-1 text-xs text-[var(--ink-muted)]">Chưa có giao dịch ví.</p>
              ) : (
                <div className="mt-2 max-h-60 divide-y divide-[var(--border-subtle)] overflow-y-auto rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-canvas)]">
                  {inspectedData.transactions.map((tx) => (
                    <div
                      key={tx.id}
                      className="flex items-center justify-between gap-3 px-3.5 py-2.5 text-xs"
                    >
                      <div className="min-w-0">
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="font-semibold text-[var(--ink-primary)]">
                            {TX_TYPE_LABELS[tx.type]}
                          </span>
                          <span className="font-mono-code text-[var(--ink-muted)]">
                            {tx.referenceCode}
                          </span>
                        </div>
                        <p className="truncate text-[var(--ink-muted)]">{tx.note}</p>
                      </div>
                      <div className="shrink-0 text-right">
                        <p
                          className={`font-mono-code font-bold tabular-nums ${
                            tx.amount >= 0 ? 'text-[var(--status-ok)]' : 'text-[var(--ink-primary)]'
                          }`}
                        >
                          {formatSignedVND(tx.amount)}
                        </p>
                        <p className="font-mono-code text-[11px] text-[var(--ink-muted)]">
                          {formatDateTime(tx.createdAt)}
                        </p>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        ) : null}
      </Modal>

      <Modal
        open={Boolean(banConfirmTarget)}
        onClose={() => setBanConfirmTarget(null)}
        title={
          banConfirmTarget?.status === 'active'
            ? 'Xác nhận khóa tài khoản'
            : 'Xác nhận mở khóa tài khoản'
        }
        subtitle={
          banConfirmTarget?.status === 'active'
            ? 'Người dùng bị khóa sẽ không thể mua hàng, tạo lệnh nạp hay tải tệp phát hành.'
            : 'Người dùng sẽ được khôi phục đầy đủ quyền truy cập cửa hàng và kho tải.'
        }
        maxWidthClass="max-w-md"
      >
        {banConfirmTarget ? (
          <div className="space-y-4">
            <p className="text-sm text-[var(--ink-secondary)]">
              {banConfirmTarget.status === 'active' ? 'Khóa tài khoản' : 'Mở khóa tài khoản'}{' '}
              <strong className="text-[var(--ink-primary)]">{banConfirmTarget.fullName}</strong> (
              <span translate="no" className="font-mono-code text-xs">
                {banConfirmTarget.email}
              </span>
              )?
            </p>
            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setBanConfirmTarget(null)}
                className="btn-boutique h-9 rounded-xl px-4 text-xs font-semibold"
              >
                Hủy
              </button>
              <button
                type="button"
                onClick={() => {
                  const id = banConfirmTarget.id;
                  setBanConfirmTarget(null);
                  void toggleUserBan(id);
                }}
                className={
                  banConfirmTarget.status === 'active'
                    ? 'btn-tactile h-9 rounded-xl bg-[#e11d48] px-4 text-xs font-semibold text-white hover:bg-[#be123c]'
                    : 'btn-aurora h-9 rounded-xl px-4 text-xs font-semibold'
                }
              >
                {banConfirmTarget.status === 'active' ? 'Xác nhận khóa' : 'Xác nhận mở khóa'}
              </button>
            </div>
          </div>
        ) : null}
      </Modal>
    </div>
  );
};
