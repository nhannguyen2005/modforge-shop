import React, { useMemo, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import {
  ArrowLeft,
  Check,
  Copy,
  Download,
  FileArchive,
  Lock,
  Monitor,
  ShoppingBag,
  ShieldCheck,
  Clock,
} from 'lucide-react';
import { useApp, useCart } from '../../context/AppContext';
import { useToasts } from '../../context/ToastContext';
import { useDocumentMeta } from '../../hooks/useDocumentMeta';
import {
  CATEGORY_LABELS,
  formatDateTime,
  formatNumber,
  formatVND,
  TOOL_STATUS_META,
} from '../../lib/format';
import { Badge, ToolStatusBadge } from '../../components/ui/Badge';

export const ProductDetailPage: React.FC = () => {
  const { slug } = useParams<{ slug: string }>();
  const { db, currentUser, ownedProductIds, releasesByProductIdMap, downloadRelease } = useApp();
  const { cartProductIdSet, addToCart } = useCart();
  const { pushToast } = useToasts();
  const [copiedShaId, setCopiedShaId] = useState<string | null>(null);

  const product = useMemo(
    () => db.products.find((p) => p.slug === slug),
    [db.products, slug],
  );

  const releases = useMemo(
    () => (product ? releasesByProductIdMap.get(product.id) ?? [] : []),
    [product, releasesByProductIdMap],
  );

  const structuredData = useMemo(() => {
    if (!product) return null;
    return {
      '@context': 'https://schema.org',
      '@type': 'SoftwareApplication',
      name: product.name,
      description: product.shortDescription,
      applicationCategory: CATEGORY_LABELS[product.category],
      operatingSystem: product.platform,
      softwareVersion: product.currentVersion,
      offers: {
        '@type': 'Offer',
        price: product.price,
        priceCurrency: 'VND',
        availability: 'https://schema.org/InStock',
      },
    };
  }, [product]);

  useDocumentMeta({
    title: product
      ? `${product.name} (${product.currentVersion}) — ${db.settings.brandName}`
      : `Không tìm thấy sản phẩm — ${db.settings.brandName}`,
    description: product?.shortDescription,
    jsonLd: structuredData,
  });

  if (!product) {
    return (
      <div className="mx-auto max-w-2xl px-4 py-20 text-center">
        <div className="aurora-card p-10">
          <h1 className="font-display text-2xl font-bold text-[var(--ink-primary)]">
            Không tìm thấy sản phẩm
          </h1>
          <p className="mt-2 text-sm text-[var(--ink-muted)]">
            Sản phẩm này có thể đã bị ẩn hoặc đường dẫn không chính xác.
          </p>
          <Link
            to="/"
            className="btn-aurora mt-6 inline-flex h-11 items-center gap-2 rounded-xl px-5 text-sm font-semibold"
          >
            <ArrowLeft aria-hidden="true" className="h-4 w-4" />
            <span>Quay lại Cửa hàng</span>
          </Link>
        </div>
      </div>
    );
  }

  const isOwned = ownedProductIds.has(product.id);
  const canDownload = isOwned || currentUser?.role === 'admin';
  const inCart = cartProductIdSet.has(product.id);
  const latestRelease = releases.find((r) => r.isLatest) ?? releases[0];
  const statusMeta = TOOL_STATUS_META[product.status];

  const handleCopySha = async (releaseId: string, sha: string) => {
    try {
      await navigator.clipboard.writeText(sha);
      setCopiedShaId(releaseId);
      pushToast({ tone: 'info', title: 'Đã sao chép mã SHA-256' });
      window.setTimeout(() => setCopiedShaId(null), 1800);
    } catch {
      pushToast({ tone: 'error', title: 'Không thể sao chép vào bộ nhớ tạm' });
    }
  };

  return (
    <div className="mx-auto max-w-7xl px-4 py-8 sm:px-6">
      <nav aria-label="Breadcrumb">
        <Link
          to="/"
          className="btn-boutique inline-flex h-9 items-center gap-1.5 rounded-xl px-3.5 text-xs font-semibold text-[var(--ink-secondary)] hover:text-[var(--ink-primary)]"
        >
          <ArrowLeft aria-hidden="true" className="h-3.5 w-3.5" />
          <span>Quay lại danh mục</span>
        </Link>
      </nav>

      <div className="mt-6 grid grid-cols-1 gap-7 lg:grid-cols-12">
        <div className="space-y-6 lg:col-span-8">
          <div className="aurora-card overflow-hidden">
            <div className="aspect-video w-full overflow-hidden border-b border-[var(--border-subtle)] bg-[var(--bg-subtle)]">
              <img
                src={product.coverUrl}
                alt={`Ảnh giao diện phần mềm ${product.name}`}
                width={960}
                height={540}
                loading="eager"
                fetchPriority="high"
                className="h-full w-full object-cover"
              />
            </div>

            <div className="p-6 sm:p-7">
              <div className="flex flex-wrap items-center gap-2">
                <Badge tone="neutral">{CATEGORY_LABELS[product.category]}</Badge>
                <ToolStatusBadge status={product.status} />
                <Badge tone="brand">
                  <span className="font-mono-code">{product.currentVersion}</span>
                </Badge>
              </div>

              <h1 className="font-display mt-3.5 text-3xl font-extrabold tracking-tight text-[var(--ink-primary)] sm:text-4xl">
                {product.name}
              </h1>
              <p className="mt-3 text-base leading-relaxed text-[var(--ink-secondary)]">
                {product.description}
              </p>

              <div
                className={`mt-5 rounded-xl border px-4 py-3.5 text-sm ${
                  product.status === 'undetected'
                    ? 'border-[var(--status-ok-border)] bg-[var(--status-ok-bg)] text-[var(--status-ok)]'
                    : product.status === 'updating'
                      ? 'border-[var(--status-warn-border)] bg-[var(--status-warn-bg)] text-[var(--status-warn)]'
                      : 'border-[var(--status-danger-border)] bg-[var(--status-danger-bg)] text-[var(--status-danger)]'
                }`}
              >
                <p className="font-semibold">
                  Trạng thái hiện tại: {statusMeta.label} ({statusMeta.shortLabel})
                </p>
                <p className="mt-0.5 text-xs opacity-90">
                  {product.statusNote || statusMeta.description}
                </p>
              </div>
            </div>
          </div>

          <div className="aurora-card p-6 sm:p-7">
            <h2 className="font-display text-xl font-bold text-[var(--ink-primary)]">
              Tính năng cốt lõi
            </h2>
            <ul className="mt-4 space-y-3">
              {product.features.map((feat, idx) => (
                <li
                  key={idx}
                  className="flex items-start gap-3 text-sm text-[var(--ink-secondary)]"
                >
                  <span className="mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-[var(--accent-primary-soft)] text-[var(--accent-primary-text)]">
                    <Check aria-hidden="true" className="h-3 w-3" strokeWidth={3} />
                  </span>
                  <span>{feat}</span>
                </li>
              ))}
            </ul>

            <div className="mt-6 border-t border-[var(--border-subtle)] pt-5">
              <h3 className="flex items-center gap-2 text-sm font-semibold text-[var(--ink-primary)]">
                <Monitor aria-hidden="true" className="h-4 w-4 text-[var(--accent-indigo)]" />
                <span>Yêu cầu hệ thống &amp; Tương thích</span>
              </h3>
              <p className="mt-1.5 text-sm text-[var(--ink-muted)]">{product.requirements}</p>
            </div>
          </div>

          <div className="aurora-card p-6 sm:p-7">
            <div>
              <h2 className="font-display text-xl font-bold text-[var(--ink-primary)]">
                Lịch sử phiên bản &amp; Tệp tải ({releases.length})
              </h2>
              <p className="mt-1 text-xs text-[var(--ink-muted)]">
                Mua 1 lần được quyền tải bản mới nhất và mọi bản phát hành cũ kèm mã kiểm tra SHA-256.
              </p>
            </div>

            {releases.length === 0 ? (
              <p className="mt-6 text-sm text-[var(--ink-muted)]">
                Chưa có bản phát hành nào được đăng tải.
              </p>
            ) : (
              <div className="mt-5 space-y-4">
                {releases.map((rel) => (
                  <div
                    key={rel.id}
                    className="content-auto rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-canvas)] p-4 sm:p-5"
                  >
                    <div className="flex flex-wrap items-start justify-between gap-3">
                      <div>
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="rounded-full border border-[var(--accent-primary-border)] bg-[var(--accent-primary-soft)] px-2.5 py-0.5 font-mono-code text-sm font-bold text-[var(--accent-primary-text)]">
                            {rel.version}
                          </span>
                          {rel.isLatest ? <Badge tone="violet">MỚI NHẤT</Badge> : null}
                          <span className="inline-flex items-center gap-1 font-mono-code text-xs text-[var(--ink-muted)]">
                            <Clock aria-hidden="true" className="h-3.5 w-3.5" />
                            {formatDateTime(rel.releasedAt)}
                          </span>
                        </div>
                        <p className="mt-2 text-sm text-[var(--ink-secondary)]">
                          {rel.releaseNotes}
                        </p>
                      </div>

                      {canDownload ? (
                        <button
                          type="button"
                          onClick={() => void downloadRelease(product.id, rel.id)}
                          className="btn-aurora inline-flex h-9 shrink-0 items-center gap-1.5 rounded-xl px-3.5 text-xs font-semibold"
                        >
                          <Download aria-hidden="true" className="h-3.5 w-3.5" />
                          <span>Tải {rel.version}</span>
                        </button>
                      ) : (
                        <span className="inline-flex h-9 shrink-0 items-center gap-1.5 rounded-xl border border-[var(--border-subtle)] bg-white px-3 text-xs font-medium text-[var(--ink-muted)]">
                          <Lock aria-hidden="true" className="h-3.5 w-3.5" />
                          <span>Cần mua để tải</span>
                        </span>
                      )}
                    </div>

                    {rel.changes.length > 0 ? (
                      <ul className="mt-3.5 space-y-2 border-t border-[var(--border-subtle)] pt-3">
                        {rel.changes.map((c, idx) => (
                          <li
                            key={idx}
                            className="flex items-start gap-2.5 text-xs text-[var(--ink-secondary)]"
                          >
                            <span
                              className={`mt-0.5 inline-block shrink-0 rounded-md border px-1.5 py-0.5 font-mono-code text-[10px] font-bold ${
                                c.type === 'added'
                                  ? 'border-[var(--status-ok-border)] bg-[var(--status-ok-bg)] text-[var(--status-ok)]'
                                  : c.type === 'improved'
                                    ? 'border-[var(--accent-primary-border)] bg-[var(--accent-primary-soft)] text-[var(--accent-primary-text)]'
                                    : 'border-[var(--status-warn-border)] bg-[var(--status-warn-bg)] text-[var(--status-warn)]'
                              }`}
                            >
                              {c.type === 'added'
                                ? 'MỚI'
                                : c.type === 'improved'
                                  ? 'TỐI ƯU'
                                  : 'SỬA LỖI'}
                            </span>
                            <span className="leading-relaxed">{c.text}</span>
                          </li>
                        ))}
                      </ul>
                    ) : null}

                    <div className="mt-3.5 flex flex-wrap items-center justify-between gap-2 border-t border-[var(--border-subtle)] pt-3 text-xs text-[var(--ink-muted)]">
                      <div className="flex flex-wrap items-center gap-3">
                        <span
                          translate="no"
                          className="inline-flex items-center gap-1.5 font-mono-code font-medium text-[var(--ink-secondary)]"
                        >
                          <FileArchive aria-hidden="true" className="h-3.5 w-3.5" />
                          {rel.fileName}
                        </span>
                        <span translate="no" className="font-mono-code">
                          {rel.fileSize}
                        </span>
                      </div>
                      <button
                        type="button"
                        onClick={() => void handleCopySha(rel.id, rel.sha256)}
                        className="inline-flex cursor-pointer items-center gap-1 font-mono-code text-[11px] font-medium text-[var(--ink-muted)] transition-colors hover:text-[var(--accent-indigo)]"
                      >
                        {copiedShaId === rel.id ? (
                          <Check aria-hidden="true" className="h-3.5 w-3.5 text-[var(--status-ok)]" />
                        ) : (
                          <Copy aria-hidden="true" className="h-3.5 w-3.5" />
                        )}
                        <span translate="no">SHA-256: {rel.sha256.slice(0, 16)}…</span>
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>

        <aside className="lg:col-span-4">
          <div className="sticky top-24 space-y-5">
            <div className="aurora-spotlight p-6">
              <p className="font-mono-code text-xs font-semibold tracking-wider text-[var(--accent-primary-text)]">
                BẢN QUYỀN TẢI TRỌN ĐỜI
              </p>
              <div className="mt-2.5 flex items-baseline gap-2.5">
                <span className="font-mono-code text-3xl font-extrabold tracking-tight text-[var(--ink-primary)] tabular-nums">
                  {formatVND(product.price)}
                </span>
                {product.originalPrice && product.originalPrice > product.price ? (
                  <span className="font-mono-code text-sm text-[var(--ink-muted)] line-through tabular-nums">
                    {formatVND(product.originalPrice)}
                  </span>
                ) : null}
              </div>

              <div className="mt-5 space-y-2.5">
                {isOwned ? (
                  <>
                    <button
                      type="button"
                      onClick={() => void downloadRelease(product.id)}
                      className="btn-aurora flex h-12 w-full items-center justify-center gap-2 rounded-xl px-4 text-sm font-semibold"
                    >
                      <Download aria-hidden="true" className="h-4 w-4" />
                      <span>Tải bản mới nhất ({product.currentVersion})</span>
                    </button>
                    <p className="text-center text-xs font-semibold text-[var(--status-ok)]">
                      Đã mở khóa vĩnh viễn trong Kho Tool của bạn.
                    </p>
                  </>
                ) : (
                  <button
                    type="button"
                    onClick={() => addToCart(product.id)}
                    className={`flex h-12 w-full items-center justify-center gap-2 rounded-xl px-4 text-sm font-semibold ${
                      inCart ? 'btn-tint' : 'btn-aurora'
                    }`}
                  >
                    <ShoppingBag aria-hidden="true" className="h-4 w-4" />
                    <span>{inCart ? 'Mở giỏ hàng thanh toán' : 'Thêm vào giỏ hàng'}</span>
                  </button>
                )}
              </div>

              <dl className="mt-6 space-y-3 border-t border-[var(--border-subtle)] pt-5 text-sm">
                <div className="flex justify-between gap-3">
                  <dt className="text-[var(--ink-muted)]">Phiên bản hiện tại</dt>
                  <dd className="font-mono-code font-semibold text-[var(--accent-primary-text)]">
                    {product.currentVersion}
                  </dd>
                </div>
                <div className="flex justify-between gap-3">
                  <dt className="text-[var(--ink-muted)]">Dung lượng gói</dt>
                  <dd className="font-mono-code font-medium text-[var(--ink-primary)]">
                    {latestRelease?.fileSize ?? 'Đang cập nhật'}
                  </dd>
                </div>
                <div className="flex justify-between gap-3">
                  <dt className="text-[var(--ink-muted)]">Nền tảng</dt>
                  <dd className="text-right font-medium text-[var(--ink-primary)]">
                    {product.platform}
                  </dd>
                </div>
                <div className="flex justify-between gap-3">
                  <dt className="text-[var(--ink-muted)]">Mục tiêu hỗ trợ</dt>
                  <dd className="text-right font-medium text-[var(--ink-primary)]">
                    {product.targetName}
                  </dd>
                </div>
                <div className="flex justify-between gap-3">
                  <dt className="text-[var(--ink-muted)]">Lượt tải tích lũy</dt>
                  <dd className="font-mono-code font-semibold text-[var(--ink-primary)] tabular-nums">
                    {formatNumber(product.totalDownloads)}
                  </dd>
                </div>
              </dl>
            </div>

            <div className="aurora-card p-5 text-xs text-[var(--ink-secondary)]">
              <div className="flex items-center gap-2 font-semibold text-[var(--ink-primary)]">
                <ShieldCheck aria-hidden="true" className="h-4 w-4 text-[#059669]" />
                <span>Cam kết phân phối sạch</span>
              </div>
              <p className="mt-1.5 leading-relaxed text-[var(--ink-muted)]">
                Mọi bản cập nhật đều công khai lịch sử thay đổi và mã băm SHA-256 để bạn tự đối
                chiếu toàn vẹn trước khi chạy.
              </p>
            </div>
          </div>
        </aside>
      </div>
    </div>
  );
};
