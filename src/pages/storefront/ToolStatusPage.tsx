import React, { useMemo } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { ShieldCheck, RefreshCw, Wrench, ArrowUpRight } from 'lucide-react';
import { useApp } from '../../context/AppContext';
import { useDocumentMeta } from '../../hooks/useDocumentMeta';
import { CATEGORY_LABELS, formatDateTime } from '../../lib/format';
import { Badge, ToolStatusBadge } from '../../components/ui/Badge';
import { PageHeader } from '../../components/ui/Primitives';
import type { ToolStatus } from '../../types';

const VALID_STATUS_FILTERS = new Set<string>(['all', 'undetected', 'updating', 'maintenance']);

export const ToolStatusPage: React.FC = () => {
  const { db } = useApp();
  const [searchParams, setSearchParams] = useSearchParams();
  const rawFilter = searchParams.get('status') ?? 'all';
  const filter: ToolStatus | 'all' = VALID_STATUS_FILTERS.has(rawFilter)
    ? (rawFilter as ToolStatus | 'all')
    : 'all';

  const setFilter = (next: ToolStatus | 'all') => {
    setSearchParams(next === 'all' ? {} : { status: next }, { replace: true });
  };

  useDocumentMeta({
    title: `Bảng trạng thái Tool — ${db.settings.brandName}`,
    description:
      'Theo dõi trạng thái hoạt động trực tiếp Undetected, Updating và Maintenance của toàn bộ Tool MMO & Mod Game.',
  });

  const published = useMemo(() => db.products.filter((p) => p.isPublished), [db.products]);

  const counts = useMemo(() => {
    let undetected = 0;
    let updating = 0;
    let maintenance = 0;
    for (const p of published) {
      if (p.status === 'undetected') undetected += 1;
      else if (p.status === 'updating') updating += 1;
      else maintenance += 1;
    }
    return { all: published.length, undetected, updating, maintenance };
  }, [published]);

  const visible = useMemo(
    () => (filter === 'all' ? published : published.filter((p) => p.status === filter)),
    [published, filter],
  );

  return (
    <div className="mx-auto max-w-7xl px-4 py-10 sm:px-6">
      <PageHeader
        title="Bảng trạng thái hoạt động Tool & Mod"
        subtitle="Theo dõi thời gian thực tình trạng tương thích của từng công cụ. Mọi thay đổi từ Admin Dashboard hoặc Bot Telegram được đồng bộ ngay tại đây."
      />

      <div className="mt-7 grid grid-cols-1 gap-5 sm:grid-cols-3">
        <button
          type="button"
          aria-pressed={filter === 'undetected'}
          onClick={() => setFilter(filter === 'undetected' ? 'all' : 'undetected')}
          className={`aurora-card aurora-card-interactive flex cursor-pointer items-center justify-between p-5 text-left ${
            filter === 'undetected' ? 'border-[var(--status-ok-border)] bg-[var(--status-ok-bg)]' : ''
          }`}
        >
          <div>
            <p className="font-mono-code text-xs font-semibold text-[var(--status-ok)]">
              UNDETECTED · ỔN ĐỊNH
            </p>
            <p className="font-display mt-1 text-4xl font-extrabold text-[var(--ink-primary)] tabular-nums">
              {counts.undetected}
            </p>
          </div>
          <div className="flex h-12 w-12 items-center justify-center rounded-2xl border border-[var(--status-ok-border)] bg-[var(--status-ok-bg)] text-[var(--status-ok)]">
            <ShieldCheck aria-hidden="true" className="h-6 w-6" />
          </div>
        </button>

        <button
          type="button"
          aria-pressed={filter === 'updating'}
          onClick={() => setFilter(filter === 'updating' ? 'all' : 'updating')}
          className={`aurora-card aurora-card-interactive flex cursor-pointer items-center justify-between p-5 text-left ${
            filter === 'updating' ? 'border-[var(--status-warn-border)] bg-[var(--status-warn-bg)]' : ''
          }`}
        >
          <div>
            <p className="font-mono-code text-xs font-semibold text-[var(--status-warn)]">
              UPDATING · CẬP NHẬT
            </p>
            <p className="font-display mt-1 text-4xl font-extrabold text-[var(--ink-primary)] tabular-nums">
              {counts.updating}
            </p>
          </div>
          <div className="flex h-12 w-12 items-center justify-center rounded-2xl border border-[var(--status-warn-border)] bg-[var(--status-warn-bg)] text-[var(--status-warn)]">
            <RefreshCw aria-hidden="true" className="h-6 w-6" />
          </div>
        </button>

        <button
          type="button"
          aria-pressed={filter === 'maintenance'}
          onClick={() => setFilter(filter === 'maintenance' ? 'all' : 'maintenance')}
          className={`aurora-card aurora-card-interactive flex cursor-pointer items-center justify-between p-5 text-left ${
            filter === 'maintenance'
              ? 'border-[var(--status-danger-border)] bg-[var(--status-danger-bg)]'
              : ''
          }`}
        >
          <div>
            <p className="font-mono-code text-xs font-semibold text-[var(--status-danger)]">
              MAINTENANCE · BẢO TRÌ
            </p>
            <p className="font-display mt-1 text-4xl font-extrabold text-[var(--ink-primary)] tabular-nums">
              {counts.maintenance}
            </p>
          </div>
          <div className="flex h-12 w-12 items-center justify-center rounded-2xl border border-[var(--status-danger-border)] bg-[var(--status-danger-bg)] text-[var(--status-danger)]">
            <Wrench aria-hidden="true" className="h-6 w-6" />
          </div>
        </button>
      </div>

      <div className="aurora-card mt-7 overflow-hidden">
        <div className="flex items-center justify-between border-b border-[var(--border-subtle)] bg-[var(--bg-canvas)] px-5 py-3.5">
          <span className="inline-flex items-center gap-2 font-mono-code text-xs font-semibold text-[var(--accent-primary-text)]">
            <span className="live-beacon h-2 w-2 rounded-full bg-[#10b981]" />
            LIVE STATUS · {visible.length} CÔNG CỤ
          </span>
          {filter !== 'all' ? (
            <button
              type="button"
              onClick={() => setFilter('all')}
              className="cursor-pointer font-mono-code text-xs font-semibold text-[var(--accent-indigo)] hover:underline"
            >
              Xem tất cả ({counts.all})
            </button>
          ) : null}
        </div>

        <div className="overflow-x-auto">
          <table className="w-full min-w-[760px] text-left text-sm">
            <thead>
              <tr className="border-b border-[var(--border-subtle)] bg-white font-mono-code text-xs font-semibold text-[var(--ink-muted)]">
                <th className="px-5 py-3.5">Sản phẩm</th>
                <th className="px-4 py-3.5">Danh mục</th>
                <th className="px-4 py-3.5">Phiên bản</th>
                <th className="px-4 py-3.5">Trạng thái</th>
                <th className="px-4 py-3.5">Ghi chú kỹ thuật</th>
                <th className="px-4 py-3.5">Cập nhật lúc</th>
                <th className="px-5 py-3.5 text-right">Chi tiết</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[var(--border-subtle)]">
              {visible.map((p) => (
                <tr key={p.id} className="transition-colors hover:bg-[var(--bg-canvas)]">
                  <td className="px-5 py-4">
                    <p className="font-semibold text-[var(--ink-primary)]">{p.name}</p>
                    <p className="text-xs text-[var(--ink-muted)]">{p.targetName}</p>
                  </td>
                  <td className="px-4 py-4">
                    <Badge tone="neutral">{CATEGORY_LABELS[p.category]}</Badge>
                  </td>
                  <td
                    translate="no"
                    className="px-4 py-4 font-mono-code text-xs font-semibold text-[var(--accent-primary-text)]"
                  >
                    {p.currentVersion}
                  </td>
                  <td className="px-4 py-4">
                    <ToolStatusBadge status={p.status} />
                  </td>
                  <td className="max-w-xs px-4 py-4 text-xs text-[var(--ink-secondary)]">
                    {p.statusNote || 'Đang theo dõi ổn định'}
                  </td>
                  <td className="px-4 py-4 font-mono-code text-xs text-[var(--ink-muted)] tabular-nums">
                    {formatDateTime(p.updatedAt)}
                  </td>
                  <td className="px-5 py-4 text-right">
                    <Link
                      to={`/san-pham/${p.slug}`}
                      className="btn-tint inline-flex h-8 items-center gap-1 rounded-lg px-2.5 text-xs font-semibold"
                    >
                      <span>Changelog</span>
                      <ArrowUpRight aria-hidden="true" className="h-3.5 w-3.5" />
                    </Link>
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
