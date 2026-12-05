import React, { useEffect, useId, useLayoutEffect, useRef, useState } from 'react';
import { Search } from 'lucide-react';

export const PageHeader: React.FC<{
  readonly title: string;
  readonly subtitle?: string;
  readonly actions?: React.ReactNode;
}> = ({ title, subtitle, actions }) => (
  <div className="flex flex-wrap items-end justify-between gap-4 border-b border-[var(--border-subtle)] pb-5">
    <div className="min-w-0">
      <h1 className="font-display text-2xl font-extrabold tracking-tight text-[var(--ink-primary)] sm:text-3xl">
        {title}
      </h1>
      {subtitle ? (
        <p className="mt-1.5 max-w-2xl text-sm leading-relaxed text-[var(--ink-muted)]">
          {subtitle}
        </p>
      ) : null}
    </div>
    {actions ? <div className="shrink-0">{actions}</div> : null}
  </div>
);

export const SearchField: React.FC<{
  readonly value: string;
  readonly onChange: (value: string) => void;
  readonly placeholder: string;
  readonly label: string;
  readonly className?: string;
}> = ({ value, onChange, placeholder, label, className = 'w-full max-w-sm' }) => {
  const id = useId();
  return (
    <div className={`relative ${className}`}>
      <label htmlFor={id} className="sr-only">
        {label}
      </label>
      <Search
        aria-hidden="true"
        className="pointer-events-none absolute top-1/2 left-3.5 h-4 w-4 -translate-y-1/2 text-[var(--ink-muted)]"
      />
      <input
        id={id}
        name="search"
        type="search"
        autoComplete="off"
        spellCheck={false}
        value={value}
        onChange={(e) => onChange(e.target.value)}
        placeholder={placeholder}
        className="aurora-input h-10 w-full pr-3 pl-10 text-sm font-medium"
      />
    </div>
  );
};

export interface SegmentedTabItem<T extends string> {
  readonly id: T;
  readonly label: string;
  readonly icon?: React.ReactNode;
  readonly badgeCount?: number;
}

/**
 * WAI-ARIA tablist with Emil Kowalski's clip-path synced active overlay.
 * Aurora Cobalt-Violet gradient pill and pure white ink swap atomically (240ms --ease-in-out).
 */
export function SegmentedTabs<T extends string>({
  items,
  activeId,
  onChange,
  ariaLabel,
}: {
  readonly items: readonly SegmentedTabItem<T>[];
  readonly activeId: T;
  readonly onChange: (next: T) => void;
  readonly ariaLabel: string;
}) {
  const baseId = useId();
  const containerRef = useRef<HTMLDivElement>(null);
  const buttonRefs = useRef<Map<string, HTMLButtonElement>>(new Map());
  const [clipPath, setClipPath] = useState<string>('inset(0 100% 0 0 round 10px)');

  const updateClip = () => {
    const container = containerRef.current;
    const activeBtn = buttonRefs.current.get(activeId);
    if (!container || !activeBtn) return;

    const cWidth = container.offsetWidth;
    const cHeight = container.offsetHeight;
    if (cWidth === 0 || cHeight === 0) return;

    const top = activeBtn.offsetTop;
    const left = activeBtn.offsetLeft;
    const right = Math.max(0, cWidth - (left + activeBtn.offsetWidth));
    const bottom = Math.max(0, cHeight - (top + activeBtn.offsetHeight));

    setClipPath(`inset(${top}px ${right}px ${bottom}px ${left}px round 10px)`);
  };

  useLayoutEffect(() => {
    updateClip();
  }, [activeId, items]);

  useEffect(() => {
    const container = containerRef.current;
    if (!container || typeof ResizeObserver === 'undefined') return;
    const observer = new ResizeObserver(() => updateClip());
    observer.observe(container);
    return () => observer.disconnect();
  }, [activeId]);

  const handleKeyDown = (e: React.KeyboardEvent<HTMLButtonElement>, idx: number) => {
    let nextIndex: number | null = null;
    if (e.key === 'ArrowRight') nextIndex = (idx + 1) % items.length;
    else if (e.key === 'ArrowLeft') nextIndex = (idx - 1 + items.length) % items.length;
    else if (e.key === 'Home') nextIndex = 0;
    else if (e.key === 'End') nextIndex = items.length - 1;

    if (nextIndex !== null) {
      e.preventDefault();
      const target = items[nextIndex];
      if (target) {
        onChange(target.id);
        document.getElementById(`${baseId}-tab-${target.id}`)?.focus();
      }
    }
  };

  return (
    <div
      ref={containerRef}
      role="tablist"
      aria-label={ariaLabel}
      className="relative inline-flex flex-wrap gap-1 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-subtle)] p-1"
    >
      {items.map((item, idx) => {
        const selected = item.id === activeId;
        return (
          <button
            key={item.id}
            ref={(el) => {
              if (el) buttonRefs.current.set(item.id, el);
              else buttonRefs.current.delete(item.id);
            }}
            id={`${baseId}-tab-${item.id}`}
            role="tab"
            type="button"
            aria-selected={selected}
            tabIndex={selected ? 0 : -1}
            onClick={() => onChange(item.id)}
            onKeyDown={(e) => handleKeyDown(e, idx)}
            className="inline-flex cursor-pointer items-center gap-1.5 rounded-[10px] px-3.5 py-2 text-xs font-semibold text-[var(--ink-secondary)] transition-colors hover:text-[var(--ink-primary)]"
          >
            {item.icon}
            <span>{item.label}</span>
            {item.badgeCount !== undefined && item.badgeCount > 0 ? (
              <span className="rounded-full bg-[var(--accent-primary-soft)] px-1.5 py-0.5 font-mono-code text-[11px] font-bold leading-none text-[var(--accent-primary-text)] tabular-nums">
                {item.badgeCount}
              </span>
            ) : null}
          </button>
        );
      })}

      <div
        aria-hidden="true"
        style={{ clipPath, background: 'var(--accent-gradient)' }}
        className="tabs-active-layer pointer-events-none absolute inset-0 flex flex-wrap gap-1 p-1"
      >
        {items.map((item) => (
          <div
            key={item.id}
            className="inline-flex items-center gap-1.5 rounded-[10px] px-3.5 py-2 text-xs font-semibold text-white"
          >
            {item.icon}
            <span>{item.label}</span>
            {item.badgeCount !== undefined && item.badgeCount > 0 ? (
              <span className="rounded-full bg-white/25 px-1.5 py-0.5 font-mono-code text-[11px] font-bold leading-none text-white tabular-nums">
                {item.badgeCount}
              </span>
            ) : null}
          </div>
        ))}
      </div>
    </div>
  );
}

/** Measured smooth 200ms accordion. */
export const CollapsePanel: React.FC<{
  readonly open: boolean;
  readonly children: React.ReactNode;
}> = ({ open, children }) => {
  const innerRef = useRef<HTMLDivElement>(null);
  const [height, setHeight] = useState<number | 'auto'>(open ? 'auto' : 0);

  useLayoutEffect(() => {
    const inner = innerRef.current;
    if (!inner) return;

    if (open) {
      const targetHeight = inner.scrollHeight;
      setHeight(targetHeight);
      const timer = window.setTimeout(() => setHeight('auto'), 210);
      return () => window.clearTimeout(timer);
    }

    const currentHeight = inner.scrollHeight;
    setHeight(currentHeight);
    const raf = window.requestAnimationFrame(() => setHeight(0));
    return () => window.cancelAnimationFrame(raf);
  }, [open]);

  return (
    <div
      className="collapse-panel"
      aria-hidden={!open}
      inert={!open || undefined}
      style={{
        height: height === 'auto' ? 'auto' : `${height}px`,
        opacity: open ? 1 : 0,
      }}
    >
      <div ref={innerRef}>{children}</div>
    </div>
  );
};

/** Marketing-only once scroll reveal. */
export const ScrollReveal: React.FC<{
  readonly children: React.ReactNode;
  readonly className?: string;
}> = ({ children, className = '' }) => {
  const ref = useRef<HTMLDivElement>(null);
  const [visible, setVisible] = useState(
    () => typeof window === 'undefined' || typeof IntersectionObserver === 'undefined',
  );

  useEffect(() => {
    if (visible) return;
    const node = ref.current;
    if (!node) return;

    const observer = new IntersectionObserver(
      (entries) => {
        if (entries.some((e) => e.isIntersecting)) {
          setVisible(true);
          observer.disconnect();
        }
      },
      { rootMargin: '0px 0px -60px 0px', threshold: 0.08 },
    );
    observer.observe(node);
    return () => observer.disconnect();
  }, [visible]);

  return (
    <div ref={ref} data-visible={visible ? 'true' : 'false'} className={`scroll-reveal ${className}`}>
      {children}
    </div>
  );
};

export const FormField: React.FC<{
  readonly label: string;
  readonly required?: boolean;
  readonly error?: string | null;
  readonly children: (inputProps: { id: string; 'aria-invalid'?: boolean }) => React.ReactNode;
}> = ({ label, required = false, error, children }) => {
  const id = useId();
  return (
    <div>
      <label
        htmlFor={id}
        className="mb-1.5 block text-xs font-semibold text-[var(--ink-secondary)]"
      >
        {label}
        {required ? <span className="ml-0.5 text-[var(--status-danger)]">*</span> : null}
      </label>
      {children({ id, 'aria-invalid': Boolean(error) || undefined })}
      {error ? (
        <p role="alert" className="mt-1 text-xs font-medium text-[var(--status-danger)]">
          {error}
        </p>
      ) : null}
    </div>
  );
};

export const EmptyState: React.FC<{
  readonly icon?: React.ReactNode;
  readonly title: string;
  readonly description: string;
  readonly action?: React.ReactNode;
}> = ({ icon, title, description, action }) => (
  <div className="aurora-card px-6 py-14 text-center">
    {icon ? (
      <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl border border-[var(--accent-primary-border)] bg-[var(--accent-primary-soft)] text-[var(--accent-primary-text)]">
        {icon}
      </div>
    ) : null}
    <p className="font-display mt-4 text-lg font-bold text-[var(--ink-primary)]">{title}</p>
    <p className="mx-auto mt-1 max-w-sm text-sm text-[var(--ink-muted)]">{description}</p>
    {action ? <div className="mt-5">{action}</div> : null}
  </div>
);
