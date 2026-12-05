import { memo } from 'react';
import { Link } from 'react-router-dom';
import { Download, ShoppingBag, CheckCircle2, ArrowUpRight, Check } from 'lucide-react';
import type { Product } from '../../types';
import { CATEGORY_LABELS, formatDate, formatVND } from '../../lib/format';
import { Badge, ToolStatusBadge } from '../ui/Badge';
import { useApp, useCart } from '../../context/AppContext';

export type ProductCardVariant = 'standard' | 'featured';

export const ProductCard = memo(function ProductCard({
  product,
  index,
  variant = 'standard',
}: {
  readonly product: Product;
  readonly index?: number;
  readonly variant?: ProductCardVariant;
}) {
  const { ownedProductIds, downloadRelease } = useApp();
  const { cartProductIdSet, addToCart } = useCart();
  const isOwned = ownedProductIds.has(product.id);
  const inCart = cartProductIdSet.has(product.id);

  const discountPct =
    product.originalPrice && product.originalPrice > product.price
      ? Math.round(((product.originalPrice - product.price) / product.originalPrice) * 100)
      : 0;

  const serialLabel = index !== undefined ? `#${String(index).padStart(2, '0')}` : null;

  if (variant === 'featured') {
    return (
      <article className="aurora-enter aurora-spotlight aurora-card-interactive group grid grid-cols-1 overflow-hidden md:grid-cols-12 lg:col-span-2">
        {/* Left: Luminous Aurora Studio Showcase */}
        <Link
          to={`/san-pham/${product.slug}`}
          className="relative block aspect-video overflow-hidden border-b border-[var(--border-subtle)] bg-[var(--bg-subtle)] md:col-span-6 md:aspect-auto md:border-r md:border-b-0"
        >
          <img
            src={product.coverUrl}
            alt={`Ảnh minh họa phần mềm ${product.name}`}
            width={760}
            height={440}
            loading="eager"
            fetchPriority="high"
            className="media-zoom h-full w-full object-cover"
          />
          <div className="absolute top-3.5 left-3.5 flex flex-wrap items-center gap-2">
            {serialLabel ? (
              <span
                style={{ background: 'var(--accent-gradient)' }}
                className="rounded-full px-2.5 py-0.5 font-mono-code text-[11px] font-bold text-white shadow-sm"
              >
                {serialLabel} · NỔI BẬT
              </span>
            ) : null}
            <ToolStatusBadge status={product.status} display="code" />
          </div>
          {discountPct > 0 ? (
            <span className="absolute right-3.5 bottom-3.5 rounded-full bg-[#0f172a]/90 px-2.5 py-1 font-mono-code text-xs font-bold text-white shadow-sm backdrop-blur-md">
              GIẢM {discountPct}%
            </span>
          ) : null}
        </Link>

        {/* Right: Boutique Specs + Gradient CTA */}
        <div className="flex flex-col justify-between p-6 md:col-span-6">
          <div>
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <Badge tone="neutral">{CATEGORY_LABELS[product.category]}</Badge>
                <Badge tone="brand">
                  <span translate="no" className="font-mono-code">
                    {product.currentVersion}
                  </span>
                </Badge>
              </div>
              <span className="font-mono-code text-xs text-[var(--ink-muted)]">
                {formatDate(product.updatedAt)}
              </span>
            </div>

            <Link to={`/san-pham/${product.slug}`} className="mt-3.5 block">
              <h3 className="font-display text-2xl font-extrabold leading-tight text-[var(--ink-primary)] transition-colors group-hover:text-[var(--accent-indigo)]">
                {product.name}
              </h3>
            </Link>

            <p className="mt-2.5 text-sm leading-relaxed text-[var(--ink-secondary)]">
              {product.shortDescription}
            </p>

            <ul className="mt-4 space-y-2">
              {product.features.slice(0, 2).map((feat, i) => (
                <li
                  key={i}
                  className="flex items-start gap-2.5 text-xs text-[var(--ink-secondary)]"
                >
                  <span className="mt-0.5 flex h-4 w-4 shrink-0 items-center justify-center rounded-full bg-[var(--accent-primary-soft)] text-[var(--accent-primary-text)]">
                    <Check aria-hidden="true" className="h-2.5 w-2.5" strokeWidth={3} />
                  </span>
                  <span className="line-clamp-1">{feat}</span>
                </li>
              ))}
            </ul>
          </div>

          <div className="mt-6 flex flex-wrap items-end justify-between gap-4 border-t border-[var(--border-subtle)] pt-4">
            <div>
              <span className="font-mono-code text-2xl font-bold text-[var(--ink-primary)] tabular-nums">
                {formatVND(product.price)}
              </span>
              {product.originalPrice && product.originalPrice > product.price ? (
                <span className="ml-2 font-mono-code text-xs text-[var(--ink-muted)] line-through tabular-nums">
                  {formatVND(product.originalPrice)}
                </span>
              ) : null}
              <p className="mt-0.5 text-xs text-[var(--ink-muted)]">
                Mua 1 lần · Tải mọi bản cập nhật trọn đời
              </p>
            </div>

            {isOwned ? (
              <button
                type="button"
                onClick={() => void downloadRelease(product.id)}
                className="btn-aurora inline-flex h-11 items-center gap-2 rounded-xl px-5 text-sm font-semibold"
              >
                <Download aria-hidden="true" className="h-4 w-4" />
                <span>Tải ngay</span>
              </button>
            ) : (
              <button
                type="button"
                onClick={() => addToCart(product.id)}
                className={`inline-flex h-11 items-center gap-2 rounded-xl px-5 text-sm font-semibold ${
                  inCart ? 'btn-tint' : 'btn-aurora'
                }`}
              >
                {inCart ? (
                  <>
                    <CheckCircle2 aria-hidden="true" className="h-4 w-4" />
                    <span>Đã trong giỏ</span>
                  </>
                ) : (
                  <>
                    <ShoppingBag aria-hidden="true" className="h-4 w-4" />
                    <span>Sở hữu ngay</span>
                  </>
                )}
              </button>
            )}
          </div>
        </div>
      </article>
    );
  }

  return (
    <article className="content-auto aurora-enter aurora-card aurora-card-interactive group flex flex-col overflow-hidden">
      <Link
        to={`/san-pham/${product.slug}`}
        className="relative block aspect-video w-full overflow-hidden border-b border-[var(--border-subtle)] bg-[var(--bg-subtle)]"
      >
        <img
          src={product.coverUrl}
          alt={`Ảnh minh họa phần mềm ${product.name}`}
          width={640}
          height={360}
          loading="lazy"
          decoding="async"
          className="media-zoom h-full w-full object-cover"
        />
        <div className="absolute top-3 left-3 flex items-center gap-1.5">
          {serialLabel ? (
            <span className="rounded-full border border-white/70 bg-white/85 px-2 py-0.5 font-mono-code text-[11px] font-semibold text-[var(--ink-primary)] shadow-2xs backdrop-blur-md">
              {serialLabel}
            </span>
          ) : null}
          <ToolStatusBadge status={product.status} display="code" />
        </div>
        <div className="absolute top-3 right-3">
          <span
            translate="no"
            className="rounded-full border border-[var(--accent-primary-border)] bg-white/90 px-2.5 py-0.5 font-mono-code text-xs font-semibold text-[var(--accent-primary-text)] shadow-2xs backdrop-blur-md"
          >
            {product.currentVersion}
          </span>
        </div>
        {discountPct > 0 ? (
          <span className="absolute right-3 bottom-3 rounded-full bg-[#0f172a]/90 px-2.5 py-0.5 font-mono-code text-[11px] font-bold text-white backdrop-blur-md">
            -{discountPct}%
          </span>
        ) : null}
      </Link>

      <div className="flex flex-1 flex-col p-5">
        <div className="flex items-center justify-between gap-2">
          <Badge tone="neutral">{CATEGORY_LABELS[product.category]}</Badge>
          <span className="font-mono-code text-xs text-[var(--ink-muted)]">
            {formatDate(product.updatedAt)}
          </span>
        </div>

        <Link to={`/san-pham/${product.slug}`} className="mt-3 block">
          <h3 className="font-display text-lg font-bold leading-snug text-[var(--ink-primary)] transition-colors group-hover:text-[var(--accent-indigo)]">
            {product.name}
          </h3>
        </Link>

        <p className="mt-1.5 line-clamp-2 text-sm leading-relaxed text-[var(--ink-muted)]">
          {product.shortDescription}
        </p>

        <div className="mt-3 mb-5 text-xs text-[var(--ink-muted)]">
          Hỗ trợ:{' '}
          <span className="font-semibold text-[var(--ink-secondary)]">{product.targetName}</span>
        </div>

        <div className="mt-auto flex items-end justify-between gap-3 border-t border-[var(--border-subtle)] pt-4">
          <div>
            <span className="font-mono-code text-lg font-bold text-[var(--ink-primary)] tabular-nums">
              {formatVND(product.price)}
            </span>
            {product.originalPrice && product.originalPrice > product.price ? (
              <span className="block font-mono-code text-xs text-[var(--ink-muted)] line-through tabular-nums">
                {formatVND(product.originalPrice)}
              </span>
            ) : (
              <span className="block text-xs text-[var(--ink-muted)]">Tải trọn đời</span>
            )}
          </div>

          {isOwned ? (
            <button
              type="button"
              onClick={() => void downloadRelease(product.id)}
              className="btn-aurora inline-flex h-10 items-center gap-1.5 rounded-xl px-3.5 text-sm font-semibold"
            >
              <Download aria-hidden="true" className="h-4 w-4" />
              <span>Tải về</span>
            </button>
          ) : (
            <button
              type="button"
              onClick={() => addToCart(product.id)}
              className={`inline-flex h-10 items-center gap-1.5 rounded-xl px-3.5 text-sm font-semibold ${
                inCart ? 'btn-tint' : 'btn-aurora'
              }`}
            >
              {inCart ? (
                <>
                  <CheckCircle2 aria-hidden="true" className="h-4 w-4" />
                  <span>Trong giỏ</span>
                </>
              ) : (
                <>
                  <ShoppingBag aria-hidden="true" className="h-4 w-4" />
                  <span>Mua ngay</span>
                </>
              )}
            </button>
          )}
        </div>
      </div>
    </article>
  );
});

export const ProductCompactRow = memo(function ProductCompactRow({
  product,
}: {
  readonly product: Product;
}) {
  return (
    <Link
      to={`/san-pham/${product.slug}`}
      className="flex items-center justify-between gap-3 rounded-xl border border-[var(--border-subtle)] bg-white px-3.5 py-2.5 transition-colors hover:border-[var(--accent-primary-border)] hover:bg-[var(--bg-canvas)]"
    >
      <div className="min-w-0">
        <p className="truncate text-sm font-semibold text-[var(--ink-primary)]">{product.name}</p>
        <div className="mt-0.5 flex items-center gap-2 text-xs text-[var(--ink-muted)]">
          <span
            translate="no"
            className="font-mono-code font-semibold text-[var(--accent-primary-text)]"
          >
            {product.currentVersion}
          </span>
          <span className="truncate">{CATEGORY_LABELS[product.category]}</span>
        </div>
      </div>
      <div className="flex shrink-0 items-center gap-2">
        <ToolStatusBadge status={product.status} display="code" />
        <ArrowUpRight aria-hidden="true" className="h-4 w-4 text-[var(--ink-muted)]" />
      </div>
    </Link>
  );
});
