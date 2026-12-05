import React, { useMemo, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import {
  Download,
  History,
  FileArchive,
  Copy,
  Check,
  PackageOpen,
  Receipt,
  ChevronDown,
} from 'lucide-react';
import { useApp } from '../../context/AppContext';
import { useToasts } from '../../context/ToastContext';
import { useDocumentMeta } from '../../hooks/useDocumentMeta';
import {
  CATEGORY_LABELS,
  formatDateTime,
  formatVND,
  ORDER_STATUS_META,
} from '../../lib/format';
import { Badge, ToolStatusBadge } from '../../components/ui/Badge';
import {
  CollapsePanel,
  EmptyState,
  PageHeader,
  SegmentedTabs,
} from '../../components/ui/Primitives';

export const LibraryPage: React.FC = () => {
  const { db, currentUser, productByIdMap, releasesByProductIdMap, downloadRelease } = useApp();
  const { pushToast } = useToasts();
  const [searchParams, setSearchParams] = useSearchParams();
  const activeTab: 'library' | 'orders' = searchParams.get('tab') === 'orders' ? 'orders' : 'library';
  const setActiveTab = (next: 'library' | 'orders') => {
    setSearchParams(next === 'library' ? {} : { tab: next }, { replace: true });
  };
  const [expandedProductId, setExpandedProductId] = useState<string | null>(null);
  const [copiedSha, setCopiedSha] = useState<string | null>(null);

  useDocumentMeta({
    title: `Kho Tool đã mua — ${db.settings.brandName}`,
    noIndex: true,
  });

  const ownedProducts = useMemo(() => {
    if (!currentUser) return [];
    const result = [];
    for (const entry of db.library) {
      if (entry.userId !== currentUser.id) continue;
      const product = productByIdMap.get(entry.productId);
      if (!product) continue;
      const releases = releasesByProductIdMap.get(product.id) ?? [];
      result.push({ entry, product, releases });
    }
    return result;
  }, [currentUser, db.library, productByIdMap, releasesByProductIdMap]);

  const userOrders = useMemo(() => {
    if (!currentUser) return [];
    return db.orders.filter((o) => o.userId === currentUser.id);
  }, [currentUser, db.orders]);

  if (!currentUser) {
    return (
      <div className="mx-auto max-w-xl px-4 py-20 text-center">
        <div className="aurora-spotlight p-10">
          <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl border border-[var(--accent-primary-border)] bg-[var(--accent-primary-soft)] text-[var(--accent-primary-text)]">
            <PackageOpen aria-hidden="true" className="h-6 w-6" />
          </div>
          <h1 className="font-display mt-4 text-2xl font-bold text-[var(--ink-primary)]">
            Đăng nhập để truy cập Kho Tool đã mua
          </h1>
          <p className="mt-2 text-sm text-[var(--ink-muted)]">
            Tải trực tiếp mọi phiên bản mới nhất, xem lịch sử cập nhật changelog và hóa đơn thanh
            toán.
          </p>
          <Link
            to="/dang-nhap"
            className="btn-aurora mt-6 inline-flex h-11 items-center rounded-xl px-6 text-sm font-semibold"
          >
            Đăng nhập ngay
          </Link>
        </div>
      </div>
    );
  }

  const copySha = async (sha: string) => {
    try {
      await navigator.clipboard.writeText(sha);
      setCopiedSha(sha);
      pushToast({ tone: 'info', title: 'Đã sao chép mã kiểm định SHA-256' });
      window.setTimeout(() => setCopiedSha(null), 1600);
    } catch {
      // ignore
    }
  };

  return (
    <div className="mx-auto max-w-7xl px-4 py-10 sm:px-6">
      <PageHeader
        title="Kho Tool đã mua & Đơn hàng"
        subtitle="Tất cả sản phẩm mua 1 lần được lưu vĩnh viễn và tự động cập nhật khi có phiên bản mới."
        actions={
          <SegmentedTabs
            ariaLabel="Chọn mục xem kho tải hoặc đơn hàng"
            activeId={activeTab}
            onChange={setActiveTab}
            items={[
              {
                id: 'library',
                label: `Kho tải (${ownedProducts.length})`,
                icon: <Download aria-hidden="true" className="h-3.5 w-3.5" />,
              },
              {
                id: 'orders',
                label: `Đơn hàng (${userOrders.length})`,
                icon: <Receipt aria-hidden="true" className="h-3.5 w-3.5" />,
              },
            ]}
          />
        }
      />

      {activeTab === 'library' ? (
        ownedProducts.length === 0 ? (
          <div className="mt-8">
            <EmptyState
              icon={<PackageOpen aria-hidden="true" className="h-6 w-6" />}
              title="Bạn chưa sở hữu sản phẩm nào"
              description="Khám phá cửa hàng để chọn Tool MMO hoặc Mod Game phù hợp với nhu cầu của bạn."
              action={
                <Link
                  to="/"
                  className="btn-aurora inline-flex h-10 items-center rounded-xl px-5 text-sm font-semibold"
                >
                  Xem danh mục sản phẩm
                </Link>
              }
            />
          </div>
        ) : (
          <div className="mt-7 space-y-5">
            {ownedProducts.map(({ entry, product, releases }) => {
              const latest = releases.find((r) => r.isLatest) ?? releases[0];
              const expanded = expandedProductId === product.id;

              return (
                <div key={entry.id} className="aurora-card overflow-hidden">
                  <div className="flex flex-col gap-5 p-5 sm:flex-row sm:items-center sm:justify-between">
                    <div className="flex items-start gap-4">
                      <img
                        src={product.coverUrl}
                        alt={product.name}
                        width={128}
                        height={80}
                        loading="lazy"
                        decoding="async"
                        className="hidden h-20 w-32 shrink-0 rounded-xl border border-[var(--border-subtle)] object-cover sm:block"
                      />
                      <div className="min-w-0">
                        <div className="flex flex-wrap items-center gap-2">
                          <Badge tone="neutral">{CATEGORY_LABELS[product.category]}</Badge>
                          <ToolStatusBadge status={product.status} display="code" />
                          <Badge tone="brand">
                            <span className="font-mono-code">{product.currentVersion}</span>
                          </Badge>
                        </div>
                        <Link
                          to={`/san-pham/${product.slug}`}
                          className="font-display mt-2 block text-xl font-bold text-[var(--ink-primary)] transition-colors hover:text-[var(--accent-indigo)]"
                        >
                          {product.name}
                        </Link>
                        <div className="mt-1 flex flex-wrap items-center gap-x-4 gap-y-0.5 text-xs text-[var(--ink-muted)]">
                          <span>Mở khóa lúc {formatDateTime(entry.unlockedAt)}</span>
                          {latest ? (
                            <span>
                              Gói mới nhất:{' '}
                              <span className="font-mono-code font-medium text-[var(--ink-secondary)]">
                                {latest.fileName}
                              </span>{' '}
                              ({latest.fileSize})
                            </span>
                          ) : null}
                        </div>
                      </div>
                    </div>

                    <div className="flex shrink-0 flex-wrap items-center gap-2.5">
                      <button
                        type="button"
                        onClick={() => void downloadRelease(product.id)}
                        className="btn-aurora inline-flex h-10 items-center gap-2 rounded-xl px-4 text-sm font-semibold"
                      >
                        <Download aria-hidden="true" className="h-4 w-4" />
                        <span>Tải {product.currentVersion}</span>
                      </button>
                      <button
                        type="button"
                        aria-expanded={expanded}
                        onClick={() => setExpandedProductId(expanded ? null : product.id)}
                        className="btn-boutique inline-flex h-10 items-center gap-1.5 rounded-xl px-3.5 text-sm font-semibold"
                      >
                        <History aria-hidden="true" className="h-4 w-4 text-[var(--accent-indigo)]" />
                        <span>Phiên bản ({releases.length})</span>
                        <ChevronDown
                          aria-hidden="true"
                          className={`collapse-chevron h-4 w-4 ${expanded ? 'rotate-180' : ''}`}
                        />
                      </button>
                    </div>
                  </div>

                  <CollapsePanel open={expanded}>
                    <div className="space-y-3 border-t border-[var(--border-subtle)] bg-[var(--bg-canvas)] px-5 py-4">
                      {releases.map((rel) => (
                        <div
                          key={rel.id}
                          className="rounded-xl border border-[var(--border-subtle)] bg-white p-4 shadow-2xs"
                        >
                          <div className="flex flex-wrap items-center justify-between gap-2">
                            <div className="flex flex-wrap items-center gap-2">
                              <span className="rounded-full border border-[var(--accent-primary-border)] bg-[var(--accent-primary-soft)] px-2.5 py-0.5 font-mono-code text-xs font-bold text-[var(--accent-primary-text)]">
                                {rel.version}
                              </span>
                              {rel.isLatest ? <Badge tone="violet">Mới nhất</Badge> : null}
                              <span className="font-mono-code text-xs text-[var(--ink-muted)]">
                                {formatDateTime(rel.releasedAt)}
                              </span>
                            </div>

                            <button
                              type="button"
                              onClick={() => void downloadRelease(product.id, rel.id)}
                              className="btn-tint inline-flex h-8 items-center gap-1.5 rounded-lg px-3 text-xs font-semibold"
                            >
                              <Download aria-hidden="true" className="h-3.5 w-3.5" />
                              <span>Tải {rel.fileName}</span>
                            </button>
                          </div>

                          <p className="mt-2 text-xs text-[var(--ink-secondary)]">
                            {rel.releaseNotes}
                          </p>

                          {rel.changes.length > 0 ? (
                            <ul className="mt-2.5 space-y-1">
                              {rel.changes.map((c, idx) => (
                                <li key={idx} className="text-xs text-[var(--ink-muted)]">
                                  <strong className="font-mono-code text-[var(--ink-secondary)]">
                                    [
                                    {c.type === 'added'
                                      ? 'MỚI'
                                      : c.type === 'improved'
                                        ? 'TỐI ƯU'
                                        : 'SỬA LỖI'}
                                    ]
                                  </strong>{' '}
                                  {c.text}
                                </li>
                              ))}
                            </ul>
                          ) : null}

                          <div className="mt-3 flex flex-wrap items-center justify-between gap-2 border-t border-[var(--border-subtle)] pt-2.5 text-xs text-[var(--ink-muted)]">
                            <span className="inline-flex items-center gap-1 font-mono-code">
                              <FileArchive aria-hidden="true" className="h-3.5 w-3.5" />
                              Dung lượng: {rel.fileSize}
                            </span>
                            <button
                              type="button"
                              onClick={() => void copySha(rel.sha256)}
                              className="inline-flex cursor-pointer items-center gap-1 font-mono-code font-medium transition-colors hover:text-[var(--accent-indigo)]"
                            >
                              {copiedSha === rel.sha256 ? (
                                <Check
                                  aria-hidden="true"
                                  className="h-3.5 w-3.5 text-[var(--status-ok)]"
                                />
                              ) : (
                                <Copy aria-hidden="true" className="h-3.5 w-3.5" />
                              )}
                              <span translate="no">SHA-256: {rel.sha256.slice(0, 18)}…</span>
                            </button>
                          </div>
                        </div>
                      ))}
                    </div>
                  </CollapsePanel>
                </div>
              );
            })}
          </div>
        )
      ) : (
        <div className="aurora-card mt-7 overflow-hidden">
          {userOrders.length === 0 ? (
            <p className="px-6 py-14 text-center text-sm text-[var(--ink-muted)]">
              Bạn chưa có đơn hàng nào.
            </p>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full min-w-[680px] text-left text-sm">
                <thead>
                  <tr className="border-b border-[var(--border-subtle)] bg-[var(--bg-canvas)] font-mono-code text-xs font-semibold text-[var(--ink-muted)]">
                    <th className="px-5 py-3.5">Mã đơn</th>
                    <th className="px-4 py-3.5">Sản phẩm</th>
                    <th className="px-4 py-3.5">Mã giảm giá</th>
                    <th className="px-4 py-3.5 text-right">Tổng thanh toán</th>
                    <th className="px-4 py-3.5">Trạng thái</th>
                    <th className="px-5 py-3.5 text-right">Thời gian</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[var(--border-subtle)]">
                  {userOrders.map((ord) => {
                    const meta = ORDER_STATUS_META[ord.status];
                    return (
                      <tr key={ord.id} className="transition-colors hover:bg-[var(--bg-canvas)]">
                        <td className="px-5 py-4 font-mono-code text-xs font-semibold text-[var(--ink-primary)]">
                          {ord.orderCode}
                        </td>
                        <td className="px-4 py-4">
                          <ul className="space-y-1">
                            {ord.items.map((item) => (
                              <li key={item.id} className="text-xs text-[var(--ink-primary)]">
                                <span className="font-semibold">{item.productName}</span>{' '}
                                <span className="font-mono-code text-[var(--accent-primary-text)]">
                                  ({item.versionAtPurchase})
                                </span>
                              </li>
                            ))}
                          </ul>
                        </td>
                        <td className="px-4 py-4 text-xs">
                          {ord.couponCode ? (
                            <span className="rounded-md border border-[var(--status-ok-border)] bg-[var(--status-ok-bg)] px-2 py-0.5 font-mono-code font-semibold text-[var(--status-ok)]">
                              {ord.couponCode} (-{formatVND(ord.discountAmount)})
                            </span>
                          ) : (
                            <span className="text-[var(--ink-muted)]">—</span>
                          )}
                        </td>
                        <td className="px-4 py-4 text-right font-mono-code font-bold text-[var(--ink-primary)] tabular-nums">
                          {formatVND(ord.totalAmount)}
                        </td>
                        <td className="px-4 py-4">
                          <Badge tone={meta.tone}>{meta.label}</Badge>
                        </td>
                        <td className="px-5 py-4 text-right font-mono-code text-xs text-[var(--ink-muted)] tabular-nums">
                          {formatDateTime(ord.createdAt)}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
        </div>
      )}
    </div>
  );
};
