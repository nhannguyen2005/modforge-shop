import React, { useDeferredValue, useMemo, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { Check, X, RotateCcw, Wallet, Receipt, BookOpen } from 'lucide-react';
import { useApp } from '../../context/AppContext';
import {
  DEPOSIT_STATUS_META,
  formatDateTime,
  formatSignedVND,
  formatVND,
  ORDER_STATUS_META,
  TX_TYPE_LABELS,
} from '../../lib/format';
import { Badge } from '../../components/ui/Badge';
import { Modal } from '../../components/ui/Modal';
import {
  FormField,
  PageHeader,
  SearchField,
  SegmentedTabs,
} from '../../components/ui/Primitives';
import type { DepositRequest, DepositStatus, Order, TransactionType } from '../../types';

const DEPOSIT_FILTER_OPTIONS = [
  { key: 'all', label: 'Tất cả' },
  { key: 'pending', label: 'Chờ duyệt' },
  { key: 'approved', label: 'Đã duyệt' },
  { key: 'rejected', label: 'Từ chối' },
] as const;

const VALID_TABS = new Set<string>(['deposits', 'orders', 'ledger']);

export const AdminTransactionsPage: React.FC = () => {
  const { db, approveDeposit, rejectDeposit, refundOrder } = useApp();
  const [searchParams, setSearchParams] = useSearchParams();
  const rawTab = searchParams.get('tab') ?? 'deposits';
  const tab: 'deposits' | 'orders' | 'ledger' = VALID_TABS.has(rawTab)
    ? (rawTab as 'deposits' | 'orders' | 'ledger')
    : 'deposits';
  const setTab = (next: 'deposits' | 'orders' | 'ledger') => {
    setSearchParams(next === 'deposits' ? {} : { tab: next }, { replace: true });
  };
  const [search, setSearch] = useState('');
  const deferredSearch = useDeferredValue(search);
  const [depFilter, setDepFilter] = useState<DepositStatus | 'all'>('all');
  const [txFilter, setTxFilter] = useState<TransactionType | 'all'>('all');

  const [rejectTarget, setRejectTarget] = useState<DepositRequest | null>(null);
  const [rejectReason, setRejectReason] = useState('');

  const [refundTarget, setRefundTarget] = useState<Order | null>(null);
  const [refundReason, setRefundReason] = useState('');

  const pendingCount = useMemo(
    () => db.deposits.filter((d) => d.status === 'pending').length,
    [db.deposits],
  );

  const filteredDeposits = useMemo(() => {
    const q = deferredSearch.trim().toLowerCase();
    return db.deposits.filter((d) => {
      if (depFilter !== 'all' && d.status !== depFilter) return false;
      if (!q) return true;
      return (
        d.depositCode.toLowerCase().includes(q) ||
        d.transferContent.toLowerCase().includes(q) ||
        d.userName.toLowerCase().includes(q) ||
        d.userEmail.toLowerCase().includes(q)
      );
    });
  }, [db.deposits, depFilter, deferredSearch]);

  const filteredOrders = useMemo(() => {
    const q = deferredSearch.trim().toLowerCase();
    return db.orders.filter((o) => {
      if (!q) return true;
      return (
        o.orderCode.toLowerCase().includes(q) ||
        o.userName.toLowerCase().includes(q) ||
        o.userEmail.toLowerCase().includes(q) ||
        (o.couponCode ?? '').toLowerCase().includes(q)
      );
    });
  }, [db.orders, deferredSearch]);

  const filteredLedger = useMemo(() => {
    const q = deferredSearch.trim().toLowerCase();
    return db.transactions.filter((t) => {
      if (txFilter !== 'all' && t.type !== txFilter) return false;
      if (!q) return true;
      return (
        t.referenceCode.toLowerCase().includes(q) ||
        t.userName.toLowerCase().includes(q) ||
        t.userEmail.toLowerCase().includes(q) ||
        t.note.toLowerCase().includes(q)
      );
    });
  }, [db.transactions, txFilter, deferredSearch]);

  const handleConfirmReject = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!rejectTarget) return;
    await rejectDeposit(rejectTarget.id, rejectReason);
    setRejectTarget(null);
    setRejectReason('');
  };

  const handleConfirmRefund = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!refundTarget) return;
    await refundOrder(refundTarget.id, refundReason);
    setRefundTarget(null);
    setRefundReason('');
  };

  return (
    <div className="space-y-6">
      <PageHeader
        title="Đơn hàng, Duyệt nạp VietQR & Sổ cái Ví"
        subtitle="Xác nhận chuyển khoản cộng ví tự động, xử lý hoàn tiền đơn hàng và tra cứu biến động số dư."
        actions={
          <SegmentedTabs
            ariaLabel="Chọn mục tài chính"
            activeId={tab}
            onChange={setTab}
            items={[
              {
                id: 'deposits',
                label: 'Duyệt nạp VietQR',
                icon: <Wallet aria-hidden="true" className="h-3.5 w-3.5" />,
                badgeCount: pendingCount,
              },
              {
                id: 'orders',
                label: `Đơn hàng (${db.orders.length})`,
                icon: <Receipt aria-hidden="true" className="h-3.5 w-3.5" />,
              },
              {
                id: 'ledger',
                label: `Biến động số dư (${db.transactions.length})`,
                icon: <BookOpen aria-hidden="true" className="h-3.5 w-3.5" />,
              },
            ]}
          />
        }
      />

      <div className="flex flex-wrap items-center justify-between gap-3">
        <SearchField
          value={search}
          onChange={setSearch}
          label="Tìm mã giao dịch, nội dung chuyển khoản hoặc email khách"
          placeholder="Tìm mã giao dịch, nội dung CK, email khách…"
        />

        {tab === 'deposits' ? (
          <div className="flex flex-wrap gap-1.5" role="group" aria-label="Lọc trạng thái lệnh nạp">
            {DEPOSIT_FILTER_OPTIONS.map((f) => (
              <button
                key={f.key}
                type="button"
                aria-pressed={depFilter === f.key}
                onClick={() => setDepFilter(f.key)}
                className={`btn-tactile rounded-full border px-3.5 py-1.5 text-xs font-semibold ${
                  depFilter === f.key
                    ? 'border-[var(--accent-primary-border)] bg-[var(--accent-primary-soft)] text-[var(--accent-primary-text)]'
                    : 'border-[var(--border-subtle)] bg-white text-[var(--ink-secondary)] hover:border-[var(--border-strong)]'
                }`}
              >
                {f.label}
              </button>
            ))}
          </div>
        ) : null}

        {tab === 'ledger' ? (
          <select
            name="txFilter"
            aria-label="Lọc loại giao dịch"
            value={txFilter}
            onChange={(e) => setTxFilter(e.target.value as TransactionType | 'all')}
            className="aurora-input h-10 px-3 text-xs font-semibold"
          >
            <option value="all">Mọi loại biến động</option>
            <option value="deposit">Nạp ví VietQR</option>
            <option value="purchase">Mua sản phẩm</option>
            <option value="refund">Hoàn tiền đơn</option>
            <option value="admin_credit">Admin cộng số dư</option>
            <option value="admin_debit">Admin trừ số dư</option>
          </select>
        ) : null}
      </div>

      {tab === 'deposits' ? (
        <div className="aurora-card overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full min-w-[820px] text-left text-sm">
              <thead>
                <tr className="border-b border-[var(--border-subtle)] bg-[var(--bg-canvas)] font-mono-code text-xs font-semibold text-[var(--ink-muted)]">
                  <th className="px-5 py-3">Mã nạp &amp; Nội dung CK</th>
                  <th className="px-4 py-3">Khách hàng</th>
                  <th className="px-4 py-3 text-right">Số tiền</th>
                  <th className="px-4 py-3">Trạng thái</th>
                  <th className="px-4 py-3">Thời gian &amp; Ghi chú</th>
                  <th className="px-5 py-3 text-right">Xử lý</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[var(--border-subtle)]">
                {filteredDeposits.map((dep) => {
                  const meta = DEPOSIT_STATUS_META[dep.status];
                  return (
                    <tr key={dep.id} className="transition-colors hover:bg-[var(--bg-canvas)]">
                      <td className="px-5 py-3.5">
                        <p className="font-mono-code text-xs font-semibold text-[var(--ink-primary)]">
                          {dep.depositCode}
                        </p>
                        <p className="mt-0.5 inline-block rounded-md border border-[var(--accent-primary-border)] bg-[var(--accent-primary-soft)] px-1.5 py-0.5 font-mono-code text-xs font-semibold text-[var(--accent-primary-text)]">
                          {dep.transferContent}
                        </p>
                      </td>
                      <td className="px-4 py-3.5">
                        <p className="text-xs font-semibold text-[var(--ink-primary)]">
                          {dep.userName}
                        </p>
                        <p className="text-xs text-[var(--ink-muted)]">{dep.userEmail}</p>
                      </td>
                      <td className="px-4 py-3.5 text-right font-mono-code font-bold text-[var(--status-ok)] tabular-nums">
                        +{formatVND(dep.amount)}
                      </td>
                      <td className="px-4 py-3.5">
                        <Badge tone={meta.tone}>{meta.label}</Badge>
                      </td>
                      <td className="px-4 py-3.5 text-xs text-[var(--ink-muted)]">
                        <p className="font-mono-code tabular-nums">{formatDateTime(dep.createdAt)}</p>
                        {dep.note ? (
                          <p className="mt-0.5 text-[var(--ink-secondary)]">{dep.note}</p>
                        ) : null}
                      </td>
                      <td className="px-5 py-3.5 text-right">
                        {dep.status === 'pending' ? (
                          <div className="inline-flex items-center gap-1.5">
                            <button
                              type="button"
                              onClick={() => void approveDeposit(dep.id)}
                              className="btn-aurora inline-flex h-8 items-center gap-1 rounded-lg px-3 text-xs font-semibold"
                            >
                              <Check aria-hidden="true" className="h-3.5 w-3.5" />
                              <span>Duyệt &amp; Cộng ví</span>
                            </button>
                            <button
                              type="button"
                              onClick={() => {
                                setRejectTarget(dep);
                                setRejectReason(
                                  'Chưa ghi nhận chuyển khoản về tài khoản ngân hàng',
                                );
                              }}
                              className="btn-tactile inline-flex h-8 items-center gap-1 rounded-lg border border-[var(--status-danger-border)] bg-[var(--status-danger-bg)] px-2.5 text-xs font-semibold text-[var(--status-danger)] hover:bg-rose-100"
                            >
                              <X aria-hidden="true" className="h-3.5 w-3.5" />
                              <span>Từ chối</span>
                            </button>
                          </div>
                        ) : (
                          <span className="text-xs text-[var(--ink-muted)]">
                            {dep.processedBy || 'Đã xử lý'}
                          </span>
                        )}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      ) : null}

      {tab === 'orders' ? (
        <div className="aurora-card overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full min-w-[820px] text-left text-sm">
              <thead>
                <tr className="border-b border-[var(--border-subtle)] bg-[var(--bg-canvas)] font-mono-code text-xs font-semibold text-[var(--ink-muted)]">
                  <th className="px-5 py-3">Mã đơn hàng</th>
                  <th className="px-4 py-3">Khách hàng</th>
                  <th className="px-4 py-3">Sản phẩm đã mua</th>
                  <th className="px-4 py-3">Coupon</th>
                  <th className="px-4 py-3 text-right">Tổng tiền</th>
                  <th className="px-4 py-3">Trạng thái</th>
                  <th className="px-5 py-3 text-right">Thao tác</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[var(--border-subtle)]">
                {filteredOrders.map((ord) => {
                  const meta = ORDER_STATUS_META[ord.status];
                  return (
                    <tr key={ord.id} className="transition-colors hover:bg-[var(--bg-canvas)]">
                      <td className="px-5 py-3.5">
                        <p className="font-mono-code text-xs font-semibold text-[var(--ink-primary)]">
                          {ord.orderCode}
                        </p>
                        <p className="mt-0.5 font-mono-code text-[11px] text-[var(--ink-muted)] tabular-nums">
                          {formatDateTime(ord.createdAt)}
                        </p>
                      </td>
                      <td className="px-4 py-3.5">
                        <p className="text-xs font-semibold text-[var(--ink-primary)]">
                          {ord.userName}
                        </p>
                        <p className="text-xs text-[var(--ink-muted)]">{ord.userEmail}</p>
                      </td>
                      <td className="px-4 py-3.5">
                        <ul className="space-y-0.5 text-xs">
                          {ord.items.map((item) => (
                            <li key={item.id} className="text-[var(--ink-primary)]">
                              <span className="font-medium">{item.productName}</span>{' '}
                              <span className="font-mono-code text-[var(--accent-primary-text)]">
                                {item.versionAtPurchase}
                              </span>
                            </li>
                          ))}
                        </ul>
                      </td>
                      <td className="px-4 py-3.5 text-xs">
                        {ord.couponCode ? (
                          <span className="rounded-md border border-[var(--status-ok-border)] bg-[var(--status-ok-bg)] px-2 py-0.5 font-mono-code font-semibold text-[var(--status-ok)]">
                            {ord.couponCode} (-{formatVND(ord.discountAmount)})
                          </span>
                        ) : (
                          <span className="text-[var(--ink-muted)]">—</span>
                        )}
                      </td>
                      <td className="px-4 py-3.5 text-right font-mono-code font-bold text-[var(--ink-primary)] tabular-nums">
                        {formatVND(ord.totalAmount)}
                      </td>
                      <td className="px-4 py-3.5">
                        <Badge tone={meta.tone}>{meta.label}</Badge>
                      </td>
                      <td className="px-5 py-3.5 text-right">
                        {ord.status === 'completed' ? (
                          <button
                            type="button"
                            onClick={() => {
                              setRefundTarget(ord);
                              setRefundReason('Hoàn tiền theo yêu cầu hỗ trợ kỹ thuật');
                            }}
                            className="btn-boutique inline-flex h-8 items-center gap-1 rounded-lg px-2.5 text-xs font-semibold"
                          >
                            <RotateCcw aria-hidden="true" className="h-3.5 w-3.5" />
                            <span>Hoàn ví</span>
                          </button>
                        ) : (
                          <span className="text-xs text-[var(--ink-muted)]">Đã hoàn tiền</span>
                        )}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      ) : null}

      {tab === 'ledger' ? (
        <div className="aurora-card overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full min-w-[820px] text-left text-sm">
              <thead>
                <tr className="border-b border-[var(--border-subtle)] bg-[var(--bg-canvas)] font-mono-code text-xs font-semibold text-[var(--ink-muted)]">
                  <th className="px-5 py-3">Mã tham chiếu &amp; Loại</th>
                  <th className="px-4 py-3">Khách hàng</th>
                  <th className="px-4 py-3 text-right">Biến động</th>
                  <th className="px-4 py-3 text-right">Trước GD</th>
                  <th className="px-4 py-3 text-right">Sau GD</th>
                  <th className="px-4 py-3">Ghi chú</th>
                  <th className="px-5 py-3 text-right">Thời gian</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[var(--border-subtle)]">
                {filteredLedger.map((tx) => (
                  <tr key={tx.id} className="transition-colors hover:bg-[var(--bg-canvas)]">
                    <td className="px-5 py-3.5">
                      <p className="font-mono-code text-xs font-semibold text-[var(--ink-primary)]">
                        {tx.referenceCode}
                      </p>
                      <p className="text-xs text-[var(--ink-muted)]">{TX_TYPE_LABELS[tx.type]}</p>
                    </td>
                    <td className="px-4 py-3.5">
                      <p className="text-xs font-semibold text-[var(--ink-primary)]">
                        {tx.userName}
                      </p>
                      <p className="text-[11px] text-[var(--ink-muted)]">{tx.userEmail}</p>
                    </td>
                    <td
                      className={`px-4 py-3.5 text-right font-mono-code font-bold tabular-nums ${
                        tx.amount >= 0 ? 'text-[var(--status-ok)]' : 'text-[var(--status-danger)]'
                      }`}
                    >
                      {formatSignedVND(tx.amount)}
                    </td>
                    <td className="px-4 py-3.5 text-right font-mono-code text-xs text-[var(--ink-muted)] tabular-nums">
                      {formatVND(tx.balanceBefore)}
                    </td>
                    <td className="px-4 py-3.5 text-right font-mono-code text-xs font-semibold text-[var(--ink-primary)] tabular-nums">
                      {formatVND(tx.balanceAfter)}
                    </td>
                    <td className="max-w-xs px-4 py-3.5 text-xs text-[var(--ink-secondary)]">
                      {tx.note}
                    </td>
                    <td className="px-5 py-3.5 text-right font-mono-code text-xs text-[var(--ink-muted)] tabular-nums">
                      {formatDateTime(tx.createdAt)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      ) : null}

      <Modal
        open={Boolean(rejectTarget)}
        onClose={() => setRejectTarget(null)}
        title={`Từ chối lệnh nạp ${rejectTarget?.depositCode ?? ''}`}
        subtitle="Lý do từ chối sẽ hiển thị trực tiếp trong trang Ví của khách hàng."
        maxWidthClass="max-w-md"
      >
        <form onSubmit={handleConfirmReject} className="space-y-4">
          <FormField label="Lý do từ chối" required>
            {(props) => (
              <textarea
                {...props}
                name="rejectReason"
                autoComplete="off"
                rows={3}
                required
                value={rejectReason}
                onChange={(e) => setRejectReason(e.target.value)}
                className="aurora-input w-full p-3 text-sm"
              />
            )}
          </FormField>
          <div className="flex justify-end gap-2">
            <button
              type="button"
              onClick={() => setRejectTarget(null)}
              className="btn-boutique h-9 rounded-xl px-4 text-xs font-semibold"
            >
              Hủy
            </button>
            <button
              type="submit"
              className="btn-tactile h-9 rounded-xl bg-[#e11d48] px-4 text-xs font-semibold text-white hover:bg-[#be123c]"
            >
              Xác nhận từ chối
            </button>
          </div>
        </form>
      </Modal>

      <Modal
        open={Boolean(refundTarget)}
        onClose={() => setRefundTarget(null)}
        title={`Hoàn tiền đơn ${refundTarget?.orderCode ?? ''}`}
        subtitle="Số tiền thanh toán sẽ được hoàn trả về ví khách và thu hồi quyền tải sản phẩm trong đơn này."
        maxWidthClass="max-w-md"
      >
        <form onSubmit={handleConfirmRefund} className="space-y-4">
          {refundTarget ? (
            <div className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-canvas)] p-3.5 text-sm">
              <p className="text-xs text-[var(--ink-muted)]">
                Số tiền hoàn về ví {refundTarget.userName}:
              </p>
              <p className="mt-1 font-mono-code text-xl font-extrabold text-[var(--status-ok)] tabular-nums">
                +{formatVND(refundTarget.totalAmount)}
              </p>
            </div>
          ) : null}
          <FormField label="Ghi chú hoàn tiền" required>
            {(props) => (
              <input
                {...props}
                name="refundReason"
                type="text"
                autoComplete="off"
                required
                value={refundReason}
                onChange={(e) => setRefundReason(e.target.value)}
                className="aurora-input h-10 w-full px-3 text-sm"
              />
            )}
          </FormField>
          <div className="flex justify-end gap-2">
            <button
              type="button"
              onClick={() => setRefundTarget(null)}
              className="btn-boutique h-9 rounded-xl px-4 text-xs font-semibold"
            >
              Đóng
            </button>
            <button type="submit" className="btn-aurora h-9 rounded-xl px-4 text-xs font-semibold">
              Xác nhận hoàn tiền
            </button>
          </div>
        </form>
      </Modal>
    </div>
  );
};
