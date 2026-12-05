import React, { useState } from 'react';
import { Plus, Pencil, Trash2, Power } from 'lucide-react';
import { useApp, type CouponFormInput } from '../../context/AppContext';
import { formatDate, formatVND } from '../../lib/format';
import { Badge } from '../../components/ui/Badge';
import { Modal } from '../../components/ui/Modal';
import { FormField, PageHeader } from '../../components/ui/Primitives';
import type { Coupon, CouponDiscountType } from '../../types';

const defaultExpiry = () => new Date(Date.now() + 30 * 86400 * 1000).toISOString().slice(0, 10);

export const AdminCouponsPage: React.FC = () => {
  const { db, saveCoupon, toggleCouponActive, deleteCoupon } = useApp();
  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<Coupon | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<Coupon | null>(null);
  const [error, setError] = useState<string | null>(null);

  const [form, setForm] = useState<CouponFormInput>({
    code: '',
    description: '',
    discountType: 'percent',
    discountValue: 15,
    minOrderAmount: 200000,
    maxDiscountAmount: 150000,
    maxUses: 50,
    expiresAt: defaultExpiry(),
    isActive: true,
  });

  const openCreate = () => {
    setEditing(null);
    setForm({
      code: '',
      description: '',
      discountType: 'percent',
      discountValue: 15,
      minOrderAmount: 200000,
      maxDiscountAmount: 150000,
      maxUses: 50,
      expiresAt: defaultExpiry(),
      isActive: true,
    });
    setError(null);
    setModalOpen(true);
  };

  const openEdit = (cpn: Coupon) => {
    setEditing(cpn);
    setForm({
      code: cpn.code,
      description: cpn.description,
      discountType: cpn.discountType,
      discountValue: cpn.discountValue,
      minOrderAmount: cpn.minOrderAmount,
      maxDiscountAmount: cpn.maxDiscountAmount,
      maxUses: cpn.maxUses,
      expiresAt: cpn.expiresAt.slice(0, 10),
      isActive: cpn.isActive,
    });
    setError(null);
    setModalOpen(true);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    const res = await saveCoupon(
      {
        ...form,
        expiresAt: new Date(`${form.expiresAt}T23:59:59`).toISOString(),
      },
      editing?.id,
    );
    if (!res.ok) {
      setError(res.message);
      return;
    }
    setModalOpen(false);
  };

  return (
    <div className="space-y-6">
      <PageHeader
        title="Quản lý Mã giảm giá (Coupon)"
        subtitle="Tạo mã giảm theo % hoặc VNĐ cố định — khách hàng nhập trực tiếp ngay trong Giỏ hàng thanh toán."
        actions={
          <button
            type="button"
            onClick={openCreate}
            className="btn-aurora inline-flex h-10 items-center gap-2 rounded-xl px-4 text-sm font-semibold"
          >
            <Plus aria-hidden="true" className="h-4 w-4" />
            <span>Tạo mã giảm giá</span>
          </button>
        }
      />

      <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
        {db.coupons.map((cpn) => {
          const isExpired = new Date(cpn.expiresAt).getTime() < Date.now();
          const usagePct = Math.min(
            100,
            Math.round((cpn.usedCount / Math.max(1, cpn.maxUses)) * 100),
          );

          return (
            <div key={cpn.id} className="aurora-card aurora-card-interactive p-5">
              <div className="flex items-start justify-between gap-3">
                <div>
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="rounded-lg border border-[var(--accent-primary-border)] bg-[var(--accent-primary-soft)] px-2.5 py-1 font-mono-code text-sm font-bold text-[var(--accent-primary-text)]">
                      {cpn.code}
                    </span>
                    <Badge tone={!cpn.isActive ? 'neutral' : isExpired ? 'danger' : 'ok'}>
                      {!cpn.isActive ? 'Đang tắt' : isExpired ? 'Hết hạn' : 'Đang hoạt động'}
                    </Badge>
                  </div>
                  <p className="mt-2 text-sm text-[var(--ink-secondary)]">{cpn.description}</p>
                </div>

                <div className="flex items-center gap-1">
                  <button
                    type="button"
                    onClick={() => void toggleCouponActive(cpn.id)}
                    aria-label={cpn.isActive ? `Tạm tắt mã ${cpn.code}` : `Bật lại mã ${cpn.code}`}
                    className="btn-boutique flex h-8 w-8 items-center justify-center rounded-lg text-[var(--ink-secondary)] hover:text-[var(--accent-indigo)]"
                  >
                    <Power aria-hidden="true" className="h-3.5 w-3.5" />
                  </button>
                  <button
                    type="button"
                    onClick={() => openEdit(cpn)}
                    aria-label={`Sửa mã ${cpn.code}`}
                    className="btn-boutique flex h-8 w-8 items-center justify-center rounded-lg text-[var(--ink-secondary)] hover:text-[var(--ink-primary)]"
                  >
                    <Pencil aria-hidden="true" className="h-3.5 w-3.5" />
                  </button>
                  <button
                    type="button"
                    onClick={() => setDeleteTarget(cpn)}
                    aria-label={`Xóa mã ${cpn.code}`}
                    className="btn-boutique flex h-8 w-8 items-center justify-center rounded-lg text-[var(--ink-muted)] hover:border-[var(--status-danger-border)] hover:bg-[var(--status-danger-bg)] hover:text-[var(--status-danger)]"
                  >
                    <Trash2 aria-hidden="true" className="h-3.5 w-3.5" />
                  </button>
                </div>
              </div>

              <div className="mt-4 grid grid-cols-3 gap-2 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-canvas)] p-3 text-xs">
                <div>
                  <p className="text-[var(--ink-muted)]">Mức giảm</p>
                  <p className="mt-0.5 font-mono-code font-bold text-[var(--accent-primary-text)] tabular-nums">
                    {cpn.discountType === 'percent'
                      ? `${cpn.discountValue}%`
                      : formatVND(cpn.discountValue)}
                  </p>
                </div>
                <div>
                  <p className="text-[var(--ink-muted)]">Đơn tối thiểu</p>
                  <p className="mt-0.5 font-mono-code font-semibold text-[var(--ink-primary)] tabular-nums">
                    {formatVND(cpn.minOrderAmount)}
                  </p>
                </div>
                <div>
                  <p className="text-[var(--ink-muted)]">Hết hạn</p>
                  <p className="mt-0.5 font-mono-code font-semibold text-[var(--ink-primary)] tabular-nums">
                    {formatDate(cpn.expiresAt)}
                  </p>
                </div>
              </div>

              <div className="mt-3.5">
                <div className="flex justify-between text-xs text-[var(--ink-muted)]">
                  <span>Lượt đã sử dụng</span>
                  <span className="font-mono-code font-semibold text-[var(--ink-secondary)] tabular-nums">
                    {cpn.usedCount} / {cpn.maxUses} ({usagePct}%)
                  </span>
                </div>
                <div className="mt-1.5 h-2 w-full overflow-hidden rounded-full bg-[var(--bg-subtle)]">
                  <div
                    style={{ width: `${usagePct}%`, background: 'var(--accent-gradient)' }}
                    className="h-full rounded-full"
                  />
                </div>
              </div>
            </div>
          );
        })}
      </div>

      <Modal
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        title={editing ? `Chỉnh sửa mã ${editing.code}` : 'Tạo mã giảm giá mới'}
        maxWidthClass="max-w-lg"
      >
        <form onSubmit={handleSubmit} className="space-y-4">
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <FormField label="Mã Coupon (tự in hoa)" required>
              {(props) => (
                <input
                  {...props}
                  name="code"
                  type="text"
                  autoComplete="off"
                  spellCheck={false}
                  required
                  value={form.code}
                  onChange={(e) => setForm({ ...form, code: e.target.value.toUpperCase() })}
                  placeholder="VD: TET2026…"
                  className="aurora-input h-10 w-full px-3 font-mono-code text-sm uppercase"
                />
              )}
            </FormField>
            <FormField label="Loại giảm giá">
              {(props) => (
                <select
                  {...props}
                  name="discountType"
                  value={form.discountType}
                  onChange={(e) =>
                    setForm({ ...form, discountType: e.target.value as CouponDiscountType })
                  }
                  className="aurora-input h-10 w-full px-3 text-sm"
                >
                  <option value="percent">Theo phần trăm (%)</option>
                  <option value="fixed">Số tiền cố định (VNĐ)</option>
                </select>
              )}
            </FormField>
          </div>

          <FormField label="Mô tả chương trình" required>
            {(props) => (
              <input
                {...props}
                name="description"
                type="text"
                autoComplete="off"
                required
                value={form.description}
                onChange={(e) => setForm({ ...form, description: e.target.value })}
                placeholder="VD: Giảm 15% cho đơn mua từ 2 tool trở lên…"
                className="aurora-input h-10 w-full px-3 text-sm"
              />
            )}
          </FormField>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <FormField
              label={
                form.discountType === 'percent' ? 'Phần trăm giảm (%)' : 'Số tiền giảm (VNĐ)'
              }
              required
            >
              {(props) => (
                <input
                  {...props}
                  name="discountValue"
                  type="number"
                  inputMode="numeric"
                  autoComplete="off"
                  min={1}
                  max={form.discountType === 'percent' ? 95 : undefined}
                  required
                  value={form.discountValue}
                  onChange={(e) => setForm({ ...form, discountValue: Number(e.target.value) })}
                  className="aurora-input h-10 w-full px-3 font-mono-code text-sm tabular-nums"
                />
              )}
            </FormField>
            <FormField label="Đơn hàng tối thiểu (VNĐ)">
              {(props) => (
                <input
                  {...props}
                  name="minOrderAmount"
                  type="number"
                  inputMode="numeric"
                  autoComplete="off"
                  min={0}
                  step={10000}
                  value={form.minOrderAmount}
                  onChange={(e) => setForm({ ...form, minOrderAmount: Number(e.target.value) })}
                  className="aurora-input h-10 w-full px-3 font-mono-code text-sm tabular-nums"
                />
              )}
            </FormField>
          </div>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
            {form.discountType === 'percent' ? (
              <FormField label="Giảm tối đa (VNĐ)">
                {(props) => (
                  <input
                    {...props}
                    name="maxDiscountAmount"
                    type="number"
                    inputMode="numeric"
                    autoComplete="off"
                    min={0}
                    step={10000}
                    value={form.maxDiscountAmount ?? ''}
                    onChange={(e) =>
                      setForm({
                        ...form,
                        maxDiscountAmount: e.target.value ? Number(e.target.value) : undefined,
                      })
                    }
                    className="aurora-input h-10 w-full px-3 font-mono-code text-sm tabular-nums"
                  />
                )}
              </FormField>
            ) : null}
            <FormField label="Giới hạn lượt dùng" required>
              {(props) => (
                <input
                  {...props}
                  name="maxUses"
                  type="number"
                  inputMode="numeric"
                  autoComplete="off"
                  min={1}
                  required
                  value={form.maxUses}
                  onChange={(e) => setForm({ ...form, maxUses: Number(e.target.value) })}
                  className="aurora-input h-10 w-full px-3 font-mono-code text-sm tabular-nums"
                />
              )}
            </FormField>
            <FormField label="Ngày hết hạn" required>
              {(props) => (
                <input
                  {...props}
                  name="expiresAt"
                  type="date"
                  required
                  value={form.expiresAt}
                  onChange={(e) => setForm({ ...form, expiresAt: e.target.value })}
                  className="aurora-input h-10 w-full px-3 text-sm"
                />
              )}
            </FormField>
          </div>

          {error ? (
            <p
              role="alert"
              className="rounded-xl border border-[var(--status-danger-border)] bg-[var(--status-danger-bg)] px-3 py-2 text-xs text-[var(--status-danger)]"
            >
              {error}
            </p>
          ) : null}

          <div className="flex justify-end gap-2 border-t border-[var(--border-subtle)] pt-4">
            <button
              type="button"
              onClick={() => setModalOpen(false)}
              className="btn-boutique h-9 rounded-xl px-4 text-xs font-semibold"
            >
              Hủy
            </button>
            <button type="submit" className="btn-aurora h-9 rounded-xl px-5 text-xs font-semibold">
              Lưu mã giảm giá
            </button>
          </div>
        </form>
      </Modal>

      <Modal
        open={Boolean(deleteTarget)}
        onClose={() => setDeleteTarget(null)}
        title="Xác nhận xóa mã giảm giá"
        subtitle="Khách hàng sẽ không thể áp dụng mã này cho các đơn hàng mới."
        maxWidthClass="max-w-md"
      >
        {deleteTarget ? (
          <div className="space-y-4">
            <p className="text-sm text-[var(--ink-secondary)]">
              Bạn có chắc chắn muốn xóa mã giảm giá{' '}
              <strong translate="no" className="font-mono-code text-[var(--ink-primary)]">
                {deleteTarget.code}
              </strong>
              ?
            </p>
            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setDeleteTarget(null)}
                className="btn-boutique h-9 rounded-xl px-4 text-xs font-semibold"
              >
                Hủy
              </button>
              <button
                type="button"
                onClick={() => {
                  const id = deleteTarget.id;
                  setDeleteTarget(null);
                  void deleteCoupon(id);
                }}
                className="btn-tactile h-9 rounded-xl bg-[#e11d48] px-4 text-xs font-semibold text-white hover:bg-[#be123c]"
              >
                Xóa mã giảm giá
              </button>
            </div>
          </div>
        ) : null}
      </Modal>
    </div>
  );
};
