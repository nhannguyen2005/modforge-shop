import React, { useEffect, useMemo, useState } from 'react';
import { ShieldCheck, RefreshCw, Wrench, Save } from 'lucide-react';
import { useApp } from '../../context/AppContext';
import { CATEGORY_LABELS, formatDateTime } from '../../lib/format';
import { Badge, ToolStatusBadge } from '../../components/ui/Badge';
import { PageHeader } from '../../components/ui/Primitives';
import type { ToolStatus } from '../../types';

const STATUS_BUTTONS: readonly { value: ToolStatus; label: string; activeClass: string }[] = [
  {
    value: 'undetected',
    label: 'Undetected',
    activeClass: 'bg-[#059669] text-white border-[#059669]',
  },
  {
    value: 'updating',
    label: 'Updating',
    activeClass: 'bg-[#d97706] text-white border-[#d97706]',
  },
  {
    value: 'maintenance',
    label: 'Maintenance',
    activeClass: 'bg-[#e11d48] text-white border-[#e11d48]',
  },
];

export const AdminToolStatusPage: React.FC = () => {
  const { db, updateToolStatus } = useApp();
  const [noteDrafts, setNoteDrafts] = useState<Record<string, string>>({});

  const hasUnsavedNotes = useMemo(
    () =>
      db.products.some(
        (prod) =>
          noteDrafts[prod.id] !== undefined && noteDrafts[prod.id] !== (prod.statusNote ?? ''),
      ),
    [db.products, noteDrafts],
  );

  useEffect(() => {
    if (!hasUnsavedNotes) return;
    const onBeforeUnload = (e: BeforeUnloadEvent) => {
      e.preventDefault();
    };
    window.addEventListener('beforeunload', onBeforeUnload);
    return () => window.removeEventListener('beforeunload', onBeforeUnload);
  }, [hasUnsavedNotes]);

  const counts = useMemo(() => {
    let undetected = 0;
    let updating = 0;
    let maintenance = 0;
    for (const p of db.products) {
      if (p.status === 'undetected') undetected += 1;
      else if (p.status === 'updating') updating += 1;
      else maintenance += 1;
    }
    return { undetected, updating, maintenance };
  }, [db.products]);

  return (
    <div className="space-y-6">
      <PageHeader
        title="Bảng điều khiển Trạng thái Tool"
        subtitle="Chuyển nhanh trạng thái Undetected / Updating / Maintenance — đồng bộ ngay lập tức lên trang chủ và Bảng trạng thái công khai."
      />

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
        <div className="aurora-card flex items-center justify-between border-[var(--status-ok-border)] p-4">
          <div>
            <p className="font-mono-code text-xs font-semibold text-[var(--status-ok)]">
              UNDETECTED
            </p>
            <p className="font-display mt-1 text-2xl font-extrabold text-[var(--ink-primary)] tabular-nums">
              {counts.undetected} công cụ
            </p>
          </div>
          <span className="flex h-10 w-10 items-center justify-center rounded-xl border border-[var(--status-ok-border)] bg-[var(--status-ok-bg)] text-[var(--status-ok)]">
            <ShieldCheck aria-hidden="true" className="h-5 w-5" />
          </span>
        </div>

        <div className="aurora-card flex items-center justify-between border-[var(--status-warn-border)] p-4">
          <div>
            <p className="font-mono-code text-xs font-semibold text-[var(--status-warn)]">
              UPDATING
            </p>
            <p className="font-display mt-1 text-2xl font-extrabold text-[var(--ink-primary)] tabular-nums">
              {counts.updating} công cụ
            </p>
          </div>
          <span className="flex h-10 w-10 items-center justify-center rounded-xl border border-[var(--status-warn-border)] bg-[var(--status-warn-bg)] text-[var(--status-warn)]">
            <RefreshCw aria-hidden="true" className="h-5 w-5" />
          </span>
        </div>

        <div className="aurora-card flex items-center justify-between border-[var(--status-danger-border)] p-4">
          <div>
            <p className="font-mono-code text-xs font-semibold text-[var(--status-danger)]">
              MAINTENANCE
            </p>
            <p className="font-display mt-1 text-2xl font-extrabold text-[var(--ink-primary)] tabular-nums">
              {counts.maintenance} công cụ
            </p>
          </div>
          <span className="flex h-10 w-10 items-center justify-center rounded-xl border border-[var(--status-danger-border)] bg-[var(--status-danger-bg)] text-[var(--status-danger)]">
            <Wrench aria-hidden="true" className="h-5 w-5" />
          </span>
        </div>
      </div>

      <div className="space-y-3">
        {db.products.map((prod) => {
          const noteVal = noteDrafts[prod.id] ?? prod.statusNote ?? '';
          const noteDirty =
            noteDrafts[prod.id] !== undefined && noteDrafts[prod.id] !== (prod.statusNote ?? '');

          return (
            <div key={prod.id} className="aurora-card p-5">
              <div className="flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
                <div className="min-w-0">
                  <div className="flex flex-wrap items-center gap-2">
                    <h2 className="text-base font-bold text-[var(--ink-primary)]">{prod.name}</h2>
                    <span className="font-mono-code text-xs font-semibold text-[var(--accent-primary-text)]">
                      {prod.currentVersion}
                    </span>
                    <Badge tone="neutral">{CATEGORY_LABELS[prod.category]}</Badge>
                    <ToolStatusBadge status={prod.status} display="code" />
                  </div>
                  <p className="mt-1 font-mono-code text-xs text-[var(--ink-muted)]">
                    Cập nhật gần nhất: {formatDateTime(prod.updatedAt)}
                  </p>
                </div>

                <div
                  className="flex flex-wrap items-center gap-1.5"
                  role="group"
                  aria-label={`Chuyển trạng thái ${prod.name}`}
                >
                  {STATUS_BUTTONS.map((btn) => {
                    const active = prod.status === btn.value;
                    return (
                      <button
                        key={btn.value}
                        type="button"
                        aria-pressed={active}
                        onClick={() => void updateToolStatus(prod.id, btn.value, noteVal)}
                        className={`btn-tactile rounded-xl border px-3 py-1.5 text-xs font-semibold ${
                          active
                            ? btn.activeClass
                            : 'border-[var(--border-subtle)] bg-[var(--bg-canvas)] text-[var(--ink-secondary)] hover:border-[var(--border-strong)] hover:text-[var(--ink-primary)]'
                        }`}
                      >
                        {btn.label}
                      </button>
                    );
                  })}
                </div>
              </div>

              <div className="mt-4 flex flex-col gap-2 sm:flex-row">
                <input
                  type="text"
                  name={`statusNote-${prod.id}`}
                  autoComplete="off"
                  aria-label={`Ghi chú kỹ thuật cho ${prod.name}`}
                  value={noteVal}
                  onChange={(e) =>
                    setNoteDrafts((prev) => ({ ...prev, [prod.id]: e.target.value }))
                  }
                  placeholder="Nhập ghi chú kỹ thuật hiển thị cho khách hàng…"
                  className="aurora-input h-9 flex-1 px-3 text-xs"
                />
                <button
                  type="button"
                  disabled={!noteDirty}
                  onClick={() => {
                    void updateToolStatus(prod.id, prod.status, noteVal);
                    setNoteDrafts((prev) => {
                      const next = { ...prev };
                      delete next[prod.id];
                      return next;
                    });
                  }}
                  className="btn-tint inline-flex h-9 items-center justify-center gap-1.5 rounded-xl px-3.5 text-xs font-semibold disabled:opacity-40"
                >
                  <Save aria-hidden="true" className="h-3.5 w-3.5" />
                  <span>Lưu ghi chú</span>
                </button>
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
};
