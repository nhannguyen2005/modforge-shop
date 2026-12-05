import React, { useEffect, useId, useMemo, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  X,
  Trash2,
  Tag,
  Wallet,
  ArrowRight,
  ShoppingBag,
  CheckCircle2,
  AlertCircle,
} from 'lucide-react';
import { useApp, useCart } from '../../context/AppContext';
import { CATEGORY_LABELS, formatVND } from '../../lib/format';
import { ToolStatusBadge } from '../ui/Badge';
import type { Product } from '../../types';

const FOCUSABLE_SELECTOR =
  'button:not([disabled]), [href], input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])';

const DRAWER_EXIT_MS = 250;

export const CartDrawer: React.FC = () => {
  const { productByIdMap, currentUser, validateCoupon, checkoutWithWallet } = useApp();
  const { cartProductIds, isCartOpen, setCartOpen, removeFromCart } = useCart();
  const navigate = useNavigate();

  const titleId = useId();
  const couponFieldId = useId();
  const drawerRef = useRef<HTMLElement>(null);
  const previousFocusRef = useRef<HTMLElement | null>(null);

  const [rendered, setRendered] = useState(isCartOpen);
  const [phase, setPhase] = useState<'open' | 'closed'>('closed');

  const [couponInput, setCouponInput] = useState('');
  const [appliedCode, setAppliedCode] = useState('');
  const [couponFeedback, setCouponFeedback] = useState<{ ok: boolean; text: string } | null>(null);
  const [checkoutError, setCheckoutError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    if (isCartOpen) {
      setRendered(true);
      let raf2 = 0;
      const raf1 = window.requestAnimationFrame(() => {
        raf2 = window.requestAnimationFrame(() => setPhase('open'));
      });
      return () => {
        window.cancelAnimationFrame(raf1);
        window.cancelAnimationFrame(raf2);
      };
    }

    setPhase('closed');
    const timer = window.setTimeout(() => setRendered(false), DRAWER_EXIT_MS);
    return () => window.clearTimeout(timer);
  }, [isCartOpen]);

  useEffect(() => {
    if (!isCartOpen) return;
    previousFocusRef.current = document.activeElement as HTMLElement | null;
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';

    const panel = drawerRef.current;
    const focusTimer = window.setTimeout(() => {
      panel?.querySelector<HTMLElement>(FOCUSABLE_SELECTOR)?.focus();
    }, 30);

    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        setCartOpen(false);
        return;
      }
      if (e.key === 'Tab' && panel) {
        const nodes = panel.querySelectorAll<HTMLElement>(FOCUSABLE_SELECTOR);
        const first = nodes[0];
        const last = nodes[nodes.length - 1];
        if (!first || !last) return;
        if (e.shiftKey && document.activeElement === first) {
          e.preventDefault();
          last.focus();
        } else if (!e.shiftKey && document.activeElement === last) {
          e.preventDefault();
          first.focus();
        }
      }
    };

    window.addEventListener('keydown', onKeyDown);
    return () => {
      window.clearTimeout(focusTimer);
      window.removeEventListener('keydown', onKeyDown);
      document.body.style.overflow = prevOverflow;
      previousFocusRef.current?.focus();
    };
  }, [isCartOpen, setCartOpen]);

  const items = useMemo<Product[]>(() => {
    const resolved: Product[] = [];
    for (const id of cartProductIds) {
      const found = productByIdMap.get(id);
      if (found) resolved.push(found);
    }
    return resolved;
  }, [cartProductIds, productByIdMap]);

  const subtotal = useMemo(() => items.reduce((sum, p) => sum + p.price, 0), [items]);

  const couponEval = useMemo(() => {
    if (!appliedCode) return null;
    return validateCoupon(appliedCode, subtotal);
  }, [appliedCode, subtotal, validateCoupon]);

  const discountAmount = couponEval?.valid ? couponEval.discountAmount : 0;
  const totalAmount = Math.max(0, subtotal - discountAmount);
  const balance = currentUser?.balance ?? 0;
  const shortfall = Math.max(0, totalAmount - balance);

  if (!rendered) return null;

  const handleApplyCoupon = (e: React.FormEvent) => {
    e.preventDefault();
    setCheckoutError(null);
    const res = validateCoupon(couponInput, subtotal);
    if (res.valid) {
      setAppliedCode(couponInput.trim().toUpperCase());
      setCouponFeedback({ ok: true, text: res.message });
    } else {
      setAppliedCode('');
      setCouponFeedback({ ok: false, text: res.message });
    }
  };

  const handleCheckout = async () => {
    if (!currentUser) {
      setCartOpen(false);
      navigate('/dang-nhap');
      return;
    }
    setSubmitting(true);
    setCheckoutError(null);
    const res = await checkoutWithWallet(cartProductIds, appliedCode || undefined);
    setSubmitting(false);
    if (!res.ok) {
      setCheckoutError(res.message);
      return;
    }
    setAppliedCode('');
    setCouponInput('');
    setCouponFeedback(null);
    navigate('/kho-tool');
  };

  return (
    <div
      data-state={phase}
      className="aurora-backdrop fixed inset-0 z-50 flex justify-end bg-[#0f172a]/35 backdrop-blur-sm"
      onMouseDown={(e) => {
        if (e.target === e.currentTarget) setCartOpen(false);
      }}
    >
      <aside
        ref={drawerRef}
        role="dialog"
        aria-modal="true"
        aria-labelledby={titleId}
        data-state={phase}
        className="aurora-drawer flex h-full w-full max-w-md flex-col border-l border-[var(--border-subtle)] bg-white shadow-[-20px_0_60px_rgba(15,23,42,0.16)]"
      >
        <div className="flex items-center justify-between border-b border-[var(--border-subtle)] bg-[var(--bg-canvas)] px-5 py-4">
          <div className="flex items-center gap-2.5">
            <span
              style={{ background: 'var(--accent-gradient)' }}
              className="flex h-9 w-9 items-center justify-center rounded-xl text-white shadow-sm"
            >
              <ShoppingBag aria-hidden="true" className="h-4 w-4" strokeWidth={2.2} />
            </span>
            <h2 id={titleId} className="font-display text-base font-bold text-[var(--ink-primary)]">
              Giỏ thanh toán ({items.length})
            </h2>
          </div>
          <button
            type="button"
            onClick={() => setCartOpen(false)}
            aria-label="Đóng giỏ hàng"
            className="btn-boutique flex h-9 w-9 items-center justify-center rounded-xl text-[var(--ink-muted)] hover:text-[var(--ink-primary)]"
          >
            <X aria-hidden="true" className="h-4 w-4" />
          </button>
        </div>

        <div className="overscroll-contain flex-1 overflow-y-auto px-5 py-4">
          {items.length === 0 ? (
            <div className="flex flex-col items-center justify-center py-16 text-center">
              <div className="flex h-14 w-14 items-center justify-center rounded-2xl border border-[var(--accent-primary-border)] bg-[var(--accent-primary-soft)] text-[var(--accent-primary-text)]">
                <ShoppingBag aria-hidden="true" className="h-6 w-6" />
              </div>
              <p className="font-display mt-4 text-base font-bold text-[var(--ink-primary)]">
                Giỏ hàng đang trống
              </p>
              <p className="mt-1 max-w-xs text-xs text-[var(--ink-muted)]">
                Chọn Tool MMO hoặc Mod Game để mua 1 lần và mở khóa tải cập nhật trọn đời.
              </p>
            </div>
          ) : (
            <div className="space-y-3">
              {items.map((item) => (
                <div
                  key={item.id}
                  className="flex gap-3 rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-canvas)] p-3"
                >
                  <img
                    src={item.coverUrl}
                    alt={item.name}
                    width={96}
                    height={64}
                    className="h-16 w-24 shrink-0 rounded-xl border border-[var(--border-subtle)] object-cover"
                  />
                  <div className="min-w-0 flex-1">
                    <div className="flex items-start justify-between gap-2">
                      <p className="truncate text-sm font-semibold text-[var(--ink-primary)]">
                        {item.name}
                      </p>
                      <button
                        type="button"
                        onClick={() => removeFromCart(item.id)}
                        aria-label={`Xóa ${item.name} khỏi giỏ hàng`}
                        className="btn-tactile flex h-7 w-7 shrink-0 items-center justify-center rounded-lg text-[var(--ink-muted)] hover:bg-[var(--status-danger-bg)] hover:text-[var(--status-danger)]"
                      >
                        <Trash2 aria-hidden="true" className="h-4 w-4" />
                      </button>
                    </div>
                    <div className="mt-1 flex flex-wrap items-center gap-1.5">
                      <span className="text-xs text-[var(--ink-muted)]">
                        {CATEGORY_LABELS[item.category]}
                      </span>
                      <span
                        translate="no"
                        className="font-mono-code text-xs font-semibold text-[var(--accent-primary-text)]"
                      >
                        {item.currentVersion}
                      </span>
                      <ToolStatusBadge status={item.status} display="code" />
                    </div>
                    <p className="mt-2 font-mono-code text-sm font-bold text-[var(--ink-primary)] tabular-nums">
                      {formatVND(item.price)}
                    </p>
                  </div>
                </div>
              ))}

              <form onSubmit={handleApplyCoupon} className="pt-2">
                <label
                  htmlFor={couponFieldId}
                  className="mb-1.5 block text-xs font-semibold text-[var(--ink-secondary)]"
                >
                  Mã giảm giá (Coupon)
                </label>
                <div className="flex gap-2">
                  <div className="relative flex-1">
                    <Tag
                      aria-hidden="true"
                      className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-[var(--ink-muted)]"
                    />
                    <input
                      id={couponFieldId}
                      name="couponCode"
                      type="text"
                      autoComplete="off"
                      spellCheck={false}
                      value={couponInput}
                      onChange={(e) => setCouponInput(e.target.value.toUpperCase())}
                      placeholder="Nhập mã giảm giá…"
                      className="aurora-input h-10 w-full pr-3 pl-9 font-mono-code text-sm font-semibold uppercase placeholder:font-sans placeholder:font-normal placeholder:normal-case"
                    />
                  </div>
                  <button
                    type="submit"
                    className="btn-tint h-10 shrink-0 rounded-xl px-4 text-sm font-semibold"
                  >
                    Áp dụng
                  </button>
                </div>
                {couponFeedback ? (
                  <p
                    role={couponFeedback.ok ? 'status' : 'alert'}
                    className={`mt-1.5 flex items-center gap-1.5 text-xs font-medium ${
                      couponFeedback.ok ? 'text-[var(--status-ok)]' : 'text-[var(--status-danger)]'
                    }`}
                  >
                    {couponFeedback.ok ? (
                      <CheckCircle2 aria-hidden="true" className="h-3.5 w-3.5 shrink-0" />
                    ) : (
                      <AlertCircle aria-hidden="true" className="h-3.5 w-3.5 shrink-0" />
                    )}
                    <span>{couponFeedback.text}</span>
                  </p>
                ) : null}
              </form>
            </div>
          )}
        </div>

        {items.length > 0 ? (
          <div className="space-y-3 border-t border-[var(--border-subtle)] bg-[var(--bg-canvas)] px-5 pt-4 pb-[max(1rem,env(safe-area-inset-bottom))]">
            <div className="space-y-1.5 text-sm">
              <div className="flex justify-between text-[var(--ink-muted)]">
                <span>Tạm tính</span>
                <span className="font-mono-code font-medium text-[var(--ink-secondary)] tabular-nums">
                  {formatVND(subtotal)}
                </span>
              </div>
              {discountAmount > 0 ? (
                <div className="flex justify-between font-semibold text-[var(--status-ok)]">
                  <span>Giảm giá ({appliedCode})</span>
                  <span className="font-mono-code tabular-nums">-{formatVND(discountAmount)}</span>
                </div>
              ) : null}
              <div className="flex justify-between border-t border-[var(--border-subtle)] pt-2.5 text-base font-bold text-[var(--ink-primary)]">
                <span>Tổng thanh toán</span>
                <span className="font-mono-code text-lg text-[var(--accent-primary-text)] tabular-nums">
                  {formatVND(totalAmount)}
                </span>
              </div>
            </div>

            {currentUser ? (
              <div className="flex items-center justify-between rounded-xl border border-[var(--border-subtle)] bg-white px-3.5 py-2.5 text-xs">
                <span className="flex items-center gap-1.5 font-medium text-[var(--ink-secondary)]">
                  <Wallet aria-hidden="true" className="h-3.5 w-3.5 text-[var(--accent-indigo)]" />
                  Số dư ví khả dụng
                </span>
                <span
                  className={`font-mono-code font-bold tabular-nums ${
                    shortfall > 0 ? 'text-[var(--status-danger)]' : 'text-[var(--status-ok)]'
                  }`}
                >
                  {formatVND(balance)}
                </span>
              </div>
            ) : null}

            {checkoutError ? (
              <div
                role="alert"
                className="rounded-xl border border-[var(--status-danger-border)] bg-[var(--status-danger-bg)] px-3.5 py-2.5 text-xs font-medium text-[var(--status-danger)]"
              >
                {checkoutError}
              </div>
            ) : null}

            {currentUser && shortfall > 0 ? (
              <button
                type="button"
                onClick={() => {
                  setCartOpen(false);
                  navigate(`/vi?amount=${shortfall}`);
                }}
                className="btn-tint flex h-12 w-full items-center justify-center gap-2 rounded-xl px-4 text-sm font-bold"
              >
                <Wallet aria-hidden="true" className="h-4 w-4" />
                <span>Nạp thêm {formatVND(shortfall)} qua VietQR</span>
              </button>
            ) : (
              <button
                type="button"
                disabled={submitting}
                onClick={handleCheckout}
                className="btn-aurora flex h-12 w-full items-center justify-center gap-2 rounded-xl px-4 text-sm font-bold disabled:opacity-60"
              >
                <span>
                  {!currentUser
                    ? 'Đăng nhập để thanh toán'
                    : submitting
                      ? 'Đang xử lý…'
                      : `Thanh toán ${formatVND(totalAmount)}`}
                </span>
                <ArrowRight aria-hidden="true" className="h-4 w-4" />
              </button>
            )}
          </div>
        ) : null}
      </aside>
    </div>
  );
};
