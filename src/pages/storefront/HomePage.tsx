import React, { useCallback, useDeferredValue, useMemo } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import {
  ShieldCheck,
  QrCode,
  FileArchive,
  History,
  ArrowRight,
  SlidersHorizontal,
  ArrowUpRight,
  Sparkles,
  Layers,
} from 'lucide-react';
import { useApp } from '../../context/AppContext';
import { useDocumentMeta } from '../../hooks/useDocumentMeta';
import { CATEGORY_LABELS, formatVND } from '../../lib/format';
import type { ProductCategory, ToolStatus } from '../../types';
import { ProductCard, ProductCompactRow } from '../../components/storefront/ProductCard';
import { ToolStatusBadge } from '../../components/ui/Badge';
import { EmptyState, ScrollReveal, SearchField } from '../../components/ui/Primitives';

const CATEGORY_OPTIONS: readonly (ProductCategory | 'all')[] = [
  'all',
  'tool_mmo',
  'mod_game',
  'script_auto',
  'utility',
];

const STATUS_OPTIONS = [
  { key: 'all', label: 'Mọi trạng thái' },
  { key: 'undetected', label: 'Undetected' },
  { key: 'updating', label: 'Updating' },
  { key: 'maintenance', label: 'Maintenance' },
] as const;

const VALID_CATEGORIES = new Set<string>(CATEGORY_OPTIONS);
const VALID_STATUSES = new Set<string>(['all', 'undetected', 'updating', 'maintenance']);
const VALID_SORTS = new Set<string>(['popular', 'updated', 'price_asc', 'price_desc']);

export const HomePage: React.FC = () => {
  const { db, loading, currentUser } = useApp();
  const [searchParams, setSearchParams] = useSearchParams();

  const search = searchParams.get('q') ?? '';
  const deferredSearch = useDeferredValue(search);

  const rawCat = searchParams.get('cat') ?? 'all';
  const category: ProductCategory | 'all' = VALID_CATEGORIES.has(rawCat)
    ? (rawCat as ProductCategory | 'all')
    : 'all';

  const rawStatus = searchParams.get('status') ?? 'all';
  const statusFilter: ToolStatus | 'all' = VALID_STATUSES.has(rawStatus)
    ? (rawStatus as ToolStatus | 'all')
    : 'all';

  const rawSort = searchParams.get('sort') ?? 'updated';
  const sortBy: 'popular' | 'updated' | 'price_asc' | 'price_desc' = VALID_SORTS.has(rawSort)
    ? (rawSort as 'popular' | 'updated' | 'price_asc' | 'price_desc')
    : 'updated';

  const updateParam = useCallback(
    (key: string, value: string, defaultValue: string) => {
      setSearchParams(
        (prev) => {
          const next = new URLSearchParams(prev);
          if (!value || value === defaultValue) next.delete(key);
          else next.set(key, value);
          return next;
        },
        { replace: true },
      );
    },
    [setSearchParams],
  );

  const setSearch = useCallback((v: string) => updateParam('q', v, ''), [updateParam]);
  const setCategory = useCallback(
    (v: ProductCategory | 'all') => updateParam('cat', v, 'all'),
    [updateParam],
  );
  const setStatusFilter = useCallback(
    (v: ToolStatus | 'all') => updateParam('status', v, 'all'),
    [updateParam],
  );
  const setSortBy = useCallback(
    (v: 'popular' | 'updated' | 'price_asc' | 'price_desc') => updateParam('sort', v, 'updated'),
    [updateParam],
  );

  useDocumentMeta({
    title: `${db.settings.brandName} — ${db.settings.tagline}`,
    description:
      'Kho Tool MMO, Mod Game và Auto Script mua 1 lần tải trực tiếp theo phiên bản, kiểm chứng SHA-256 và thanh toán ví VietQR.',
  });

  const publishedProducts = useMemo(
    () => db.products.filter((p) => p.isPublished),
    [db.products],
  );

  const filteredProducts = useMemo(() => {
    const q = deferredSearch.trim().toLowerCase();
    return publishedProducts
      .filter((p) => {
        if (category !== 'all' && p.category !== category) return false;
        if (statusFilter !== 'all' && p.status !== statusFilter) return false;
        if (!q) return true;
        return (
          p.name.toLowerCase().includes(q) ||
          p.shortDescription.toLowerCase().includes(q) ||
          p.targetName.toLowerCase().includes(q)
        );
      })
      .toSorted((a, b) => {
        if (sortBy === 'popular') return b.totalDownloads - a.totalDownloads;
        if (sortBy === 'price_asc') return a.price - b.price;
        if (sortBy === 'price_desc') return b.price - a.price;
        return new Date(b.updatedAt).getTime() - new Date(a.updatedAt).getTime();
      });
  }, [publishedProducts, deferredSearch, category, statusFilter, sortBy]);

  const liveCounts = useMemo(() => {
    let undetected = 0;
    let updating = 0;
    let maintenance = 0;
    for (const p of publishedProducts) {
      if (p.status === 'undetected') undetected += 1;
      else if (p.status === 'updating') updating += 1;
      else maintenance += 1;
    }
    return { undetected, updating, maintenance };
  }, [publishedProducts]);

  const recentFeed = useMemo(
    () =>
      publishedProducts
        .toSorted((a, b) => new Date(b.updatedAt).getTime() - new Date(a.updatedAt).getTime())
        .slice(0, 3),
    [publishedProducts],
  );

  const spotlightProduct = recentFeed[0];

  const showAsymmetricHeroCard =
    category === 'all' &&
    statusFilter === 'all' &&
    deferredSearch.trim() === '' &&
    filteredProducts.length >= 2;

  return (
    <div>
      {/* Luminous Aurora Boutique Hero */}
      <section className="mx-auto max-w-7xl px-4 pt-9 pb-6 sm:px-6 lg:pt-12">
        <div className="aurora-stagger grid grid-cols-1 gap-6 lg:grid-cols-12 lg:items-stretch">
          {/* Left 7 Cols: High-Craft Editorial + Trust Pills */}
          <div className="aurora-enter aurora-card-glass flex flex-col justify-between p-7 sm:p-10 lg:col-span-7">
            <div>
              <div className="inline-flex items-center gap-2 rounded-full border border-[var(--accent-primary-border)] bg-white px-3.5 py-1 text-xs font-semibold text-[var(--accent-primary-text)] shadow-2xs">
                <span className="live-beacon h-2 w-2 rounded-full bg-[#10b981]" />
                <Sparkles aria-hidden="true" className="h-3.5 w-3.5 text-[#7c3aed]" />
                <span>
                  {liveCounts.undetected}/{publishedProducts.length} Công cụ đang hoạt động Undetected
                </span>
              </div>

              <h1 className="font-display mt-5 text-3xl font-extrabold tracking-tight text-[var(--ink-primary)] sm:text-5xl sm:leading-[1.08]">
                Kho Tool MMO &amp; Mod Game{' '}
                <span className="aurora-text-gradient">theo phiên bản</span>
              </h1>

              <p className="mt-4 max-w-xl text-base leading-relaxed text-[var(--ink-secondary)]">
                Mua một lần bằng ví VietQR, mở khóa trọn đời gói cài đặt kèm lịch sử changelog, mã
                kiểm định SHA-256 và trạng thái tương thích minh bạch theo thời gian thực.
              </p>

              <div className="mt-7 flex flex-wrap items-center gap-3">
                <a
                  href="#danh-muc-tool"
                  className="btn-aurora inline-flex h-12 items-center gap-2 rounded-xl px-6 text-sm font-semibold"
                >
                  <span>Khám phá kho Tool</span>
                  <ArrowRight aria-hidden="true" className="h-4 w-4" />
                </a>
                <Link
                  to="/trang-thai"
                  className="btn-boutique inline-flex h-12 items-center gap-2 rounded-xl px-5 text-sm font-semibold"
                >
                  <ShieldCheck aria-hidden="true" className="h-4 w-4 text-[#059669]" />
                  <span>Bảng trạng thái live</span>
                </Link>
                <Link
                  to="/vi"
                  className="btn-tint inline-flex h-12 items-center gap-2 rounded-xl px-4 text-sm font-semibold"
                >
                  <QrCode aria-hidden="true" className="h-4 w-4" />
                  <span>Nạp VietQR</span>
                </Link>
              </div>
            </div>

            {/* Clean Boutique Metric Strip */}
            <div className="mt-8 grid grid-cols-3 gap-3 border-t border-[var(--border-subtle)] pt-6">
              <Link
                to="/trang-thai"
                className="rounded-2xl border border-[var(--border-subtle)] bg-white/90 p-3.5 transition-colors hover:border-[var(--accent-primary-border)]"
              >
                <span className="font-mono-code text-[11px] font-semibold text-[#059669]">
                  UNDETECTED
                </span>
                <p className="font-display mt-1 text-2xl font-extrabold text-[var(--ink-primary)] tabular-nums">
                  {liveCounts.undetected}/{publishedProducts.length}
                </p>
                <p className="text-[11px] text-[var(--ink-muted)]">Hoạt động ổn định</p>
              </Link>

              <Link
                to="/kho-tool"
                className="rounded-2xl border border-[var(--border-subtle)] bg-white/90 p-3.5 transition-colors hover:border-[var(--accent-primary-border)]"
              >
                <span className="font-mono-code text-[11px] font-semibold text-[var(--accent-primary-text)]">
                  BẢN PHÁT HÀNH
                </span>
                <p className="font-display mt-1 text-2xl font-extrabold text-[var(--ink-primary)] tabular-nums">
                  {db.releases.length}
                </p>
                <p className="text-[11px] text-[var(--ink-muted)]">Kiểm định SHA-256</p>
              </Link>

              <Link
                to="/vi"
                className="rounded-2xl border border-[var(--border-subtle)] bg-white/90 p-3.5 transition-colors hover:border-[var(--accent-primary-border)]"
              >
                <span className="font-mono-code text-[11px] font-semibold text-[#7c3aed]">
                  VIETQR 24/7
                </span>
                <p className="font-display mt-1 text-2xl font-extrabold text-[var(--ink-primary)]">
                  {db.settings.bankCode}
                </p>
                <p className="text-[11px] text-[var(--ink-muted)]">Nạp ví tự động</p>
              </Link>
            </div>
          </div>

          {/* Right 5 Cols: Floating Boutique Release Card */}
          <div className="aurora-enter aurora-spotlight flex flex-col justify-between p-5 lg:col-span-5">
            <div>
              <div className="flex items-center justify-between gap-2 border-b border-[var(--border-subtle)] pb-3.5">
                <div className="flex items-center gap-2.5">
                  <span
                    style={{ background: 'var(--accent-gradient)' }}
                    className="flex h-8 w-8 items-center justify-center rounded-xl text-white shadow-xs"
                  >
                    <Layers aria-hidden="true" className="h-4 w-4" />
                  </span>
                  <div>
                    <h2 className="font-display text-sm font-bold text-[var(--ink-primary)]">
                      Phát hành mới nhất
                    </h2>
                    <p className="font-mono-code text-[11px] text-[var(--ink-muted)]">
                      ĐỒNG BỘ TRỰC TIẾP TỪ ADMIN
                    </p>
                  </div>
                </div>
                <Link
                  to="/trang-thai"
                  className="btn-tint inline-flex items-center gap-1 rounded-full px-3 py-1 text-[11px] font-semibold"
                >
                  <span>Tất cả</span>
                  <ArrowUpRight aria-hidden="true" className="h-3 w-3" />
                </Link>
              </div>

              {spotlightProduct ? (
                <Link
                  to={`/san-pham/${spotlightProduct.slug}`}
                  className="group relative mt-4 block overflow-hidden rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-subtle)]"
                >
                  <img
                    src={spotlightProduct.coverUrl}
                    alt={spotlightProduct.name}
                    width={520}
                    height={230}
                    loading="eager"
                    fetchPriority="high"
                    className="media-zoom h-40 w-full object-cover"
                  />
                  <div className="absolute top-2.5 right-2.5">
                    <ToolStatusBadge status={spotlightProduct.status} display="code" />
                  </div>
                  <div className="flex items-center justify-between gap-2 border-t border-[var(--border-subtle)] bg-white/92 px-3.5 py-2.5 backdrop-blur-md">
                    <div className="min-w-0">
                      <span className="font-mono-code text-[11px] font-semibold text-[var(--accent-primary-text)]">
                        MỚI NHẤT · {spotlightProduct.currentVersion}
                      </span>
                      <p className="font-display truncate text-sm font-bold text-[var(--ink-primary)] group-hover:text-[var(--accent-indigo)]">
                        {spotlightProduct.name}
                      </p>
                    </div>
                    <span className="font-mono-code shrink-0 text-xs font-bold text-[var(--ink-primary)] tabular-nums">
                      {formatVND(spotlightProduct.price)}
                    </span>
                  </div>
                </Link>
              ) : null}

              <div className="mt-3.5 space-y-2">
                {recentFeed.map((prod) => (
                  <ProductCompactRow key={prod.id} product={prod} />
                ))}
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Floating Boutique Filter Bar & Catalog */}
      <section id="danh-muc-tool" className="mx-auto max-w-7xl px-4 pt-8 sm:px-6">
        <div className="aurora-card p-5 sm:p-6">
          <div className="flex flex-col gap-4 md:flex-row md:items-end md:justify-between">
            <div>
              <h2 className="font-display text-2xl font-extrabold tracking-tight text-[var(--ink-primary)] sm:text-3xl">
                Danh mục phần mềm &amp; Mod
              </h2>
              <p className="mt-1 font-mono-code text-xs text-[var(--ink-muted)]">
                HIỂN THỊ {filteredProducts.length} / {publishedProducts.length} SẢN PHẨM MỞ BÁN
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-2.5">
              <SearchField
                value={search}
                onChange={setSearch}
                label="Tìm kiếm tool, mod game hoặc tính năng"
                placeholder="Tìm tên tool, game, tính năng…"
                className="min-w-[220px] flex-1 sm:w-64 sm:flex-initial"
              />

              <div className="relative inline-flex items-center">
                <SlidersHorizontal
                  aria-hidden="true"
                  className="pointer-events-none absolute left-3 h-3.5 w-3.5 text-[var(--ink-muted)]"
                />
                <select
                  name="sortBy"
                  aria-label="Sắp xếp sản phẩm"
                  value={sortBy}
                  onChange={(e) => setSortBy(e.target.value as typeof sortBy)}
                  className="aurora-input h-10 pr-8 pl-8 text-sm font-medium"
                >
                  <option value="updated">Mới cập nhật</option>
                  <option value="popular">Tải nhiều nhất</option>
                  <option value="price_asc">Giá thấp đến cao</option>
                  <option value="price_desc">Giá cao đến thấp</option>
                </select>
              </div>
            </div>
          </div>

          <div className="mt-5 flex flex-wrap items-center justify-between gap-3 border-t border-[var(--border-subtle)] pt-4">
            <div
              className="flex flex-wrap items-center gap-2"
              role="group"
              aria-label="Lọc danh mục"
            >
              {CATEGORY_OPTIONS.map((cat) => (
                <button
                  key={cat}
                  type="button"
                  aria-pressed={category === cat}
                  onClick={() => setCategory(cat)}
                  style={category === cat ? { background: 'var(--accent-gradient)' } : undefined}
                  className={`btn-tactile rounded-full border px-4 py-1.5 text-sm font-semibold ${
                    category === cat
                      ? 'border-transparent text-white shadow-[0_6px_16px_-6px_rgba(79,70,229,0.55)]'
                      : 'border-[var(--border-subtle)] bg-[var(--bg-canvas)] text-[var(--ink-secondary)] hover:border-[var(--accent-primary-border)] hover:text-[var(--ink-primary)]'
                  }`}
                >
                  {cat === 'all' ? 'Tất cả' : CATEGORY_LABELS[cat]}
                </button>
              ))}
            </div>

            <div
              className="flex flex-wrap items-center gap-1.5"
              role="group"
              aria-label="Lọc trạng thái tool"
            >
              {STATUS_OPTIONS.map((st) => (
                <button
                  key={st.key}
                  type="button"
                  aria-pressed={statusFilter === st.key}
                  onClick={() => setStatusFilter(st.key)}
                  className={`cursor-pointer rounded-full border px-3 py-1 font-mono-code text-xs font-semibold transition-colors ${
                    statusFilter === st.key
                      ? 'border-[var(--accent-primary-border)] bg-[var(--accent-primary-soft)] text-[var(--accent-primary-text)]'
                      : 'border-transparent text-[var(--ink-muted)] hover:bg-[var(--bg-subtle)] hover:text-[var(--ink-primary)]'
                  }`}
                >
                  {st.label}
                </button>
              ))}
            </div>
          </div>
        </div>

        {/* Product Showcase Grid */}
        {loading ? (
          <div
            role="status"
            className="aurora-card mt-6 px-6 py-16 text-center text-sm text-[var(--ink-muted)]"
          >
            Đang tải danh mục sản phẩm từ máy chủ…
          </div>
        ) : publishedProducts.length === 0 ? (
          <div className="mt-6">
            <EmptyState
              title="Chưa có sản phẩm nào được mở bán"
              description="Quản trị viên có thể thêm sản phẩm Tool MMO / Mod Game và tải tệp phát hành trực tiếp trong Admin Dashboard."
              action={
                currentUser?.role === 'admin' ? (
                  <Link
                    to="/admin/san-pham"
                    className="btn-aurora inline-flex h-10 items-center rounded-xl px-5 text-sm font-semibold"
                  >
                    Thêm sản phẩm đầu tiên
                  </Link>
                ) : undefined
              }
            />
          </div>
        ) : filteredProducts.length === 0 ? (
          <div className="mt-6">
            <EmptyState
              title="Không tìm thấy sản phẩm phù hợp"
              description="Thử xóa bộ lọc trạng thái hoặc nhập từ khóa tìm kiếm khác."
              action={
                <button
                  type="button"
                  onClick={() => {
                    setSearchParams({}, { replace: true });
                  }}
                  className="btn-aurora rounded-xl px-4 py-2 text-sm font-semibold"
                >
                  Đặt lại bộ lọc
                </button>
              }
            />
          </div>
        ) : (
          <div className="aurora-stagger mt-6 grid grid-cols-1 gap-6 sm:grid-cols-2 lg:grid-cols-3">
            {filteredProducts.map((product, idx) => (
              <ProductCard
                key={product.id}
                product={product}
                index={idx + 1}
                variant={showAsymmetricHeroCard && idx === 0 ? 'featured' : 'standard'}
              />
            ))}
          </div>
        )}
      </section>

      {/* 3-Step Boutique Journey Strip */}
      <section className="mx-auto mt-16 max-w-7xl px-4 sm:px-6">
        <ScrollReveal>
          <div className="grid grid-cols-1 gap-5 md:grid-cols-3">
            {[
              {
                step: '01',
                icon: QrCode,
                title: 'Nạp ví bằng mã VietQR',
                body: `Quét mã QR ngân hàng ${db.settings.bankCode} điền sẵn số tiền và nội dung chuyển khoản, ghi nhận minh bạch vào sổ cái ví.`,
                badgeClass: 'bg-[#eff6ff] text-[#1d4ed8] border-[#bfdbfe]',
              },
              {
                step: '02',
                icon: FileArchive,
                title: 'Mua 1 lần, tải trực tiếp',
                body: `Áp mã giảm giá (từ ${formatVND(50000)}) và thanh toán từ số dư ví. Sản phẩm mở khóa tức thì trong Kho Tool.`,
                badgeClass: 'bg-[#f5f3ff] text-[#6d28d9] border-[#ddd6fe]',
              },
              {
                step: '03',
                icon: History,
                title: 'Changelog & SHA-256 trọn đời',
                body: 'Tải mọi bản cập nhật mới nhất hoặc bản build cũ bất kỳ lúc nào kèm mã băm SHA-256 đối chiếu toàn vẹn.',
                badgeClass: 'bg-[#ecfdf5] text-[#047857] border-[#a7f3d0]',
              },
            ].map((item) => {
              const Icon = item.icon;
              return (
                <div
                  key={item.step}
                  className="aurora-card aurora-card-interactive flex flex-col justify-between p-6"
                >
                  <div className="flex items-center justify-between">
                    <span
                      className={`rounded-full border px-3 py-1 font-mono-code text-xs font-semibold ${item.badgeClass}`}
                    >
                      BƯỚC {item.step}
                    </span>
                    <span className="flex h-10 w-10 items-center justify-center rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-canvas)] text-[var(--accent-indigo)]">
                      <Icon aria-hidden="true" className="h-5 w-5" />
                    </span>
                  </div>
                  <div className="mt-5">
                    <h3 className="font-display text-lg font-bold text-[var(--ink-primary)]">
                      {item.title}
                    </h3>
                    <p className="mt-1.5 text-sm leading-relaxed text-[var(--ink-muted)]">
                      {item.body}
                    </p>
                  </div>
                </div>
              );
            })}
          </div>
        </ScrollReveal>
      </section>
    </div>
  );
};
