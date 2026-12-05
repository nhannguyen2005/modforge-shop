import React, { useEffect, useState } from 'react';
import { CheckCircle2, AlertTriangle, Info, XCircle, X } from 'lucide-react';
import { useToasts, type ToastItem } from '../../context/ToastContext';

const ToastCard: React.FC<{
  readonly toast: ToastItem;
  readonly onDismiss: (id: string) => void;
}> = ({ toast, onDismiss }) => {
  const [mounted, setMounted] = useState(false);

  useEffect(() => {
    const raf = window.requestAnimationFrame(() => setMounted(true));
    return () => window.cancelAnimationFrame(raf);
  }, []);

  const Icon =
    toast.tone === 'success'
      ? CheckCircle2
      : toast.tone === 'error'
        ? XCircle
        : toast.tone === 'warning'
          ? AlertTriangle
          : Info;

  const accentBadge =
    toast.tone === 'success'
      ? 'bg-[var(--status-ok-bg)] text-[var(--status-ok)] border-[var(--status-ok-border)]'
      : toast.tone === 'error'
        ? 'bg-[var(--status-danger-bg)] text-[var(--status-danger)] border-[var(--status-danger-border)]'
        : toast.tone === 'warning'
          ? 'bg-[var(--status-warn-bg)] text-[var(--status-warn)] border-[var(--status-warn-border)]'
          : 'bg-[var(--accent-primary-soft)] text-[var(--accent-primary-text)] border-[var(--accent-primary-border)]';

  return (
    <div
      role={toast.tone === 'error' ? 'alert' : 'status'}
      data-mounted={mounted ? 'true' : 'false'}
      data-exiting={toast.exiting ? 'true' : 'false'}
      className="aurora-toast pointer-events-auto flex items-start gap-3 rounded-2xl border border-[var(--border-subtle)] bg-white/95 p-3.5 shadow-[var(--shadow-modal)] backdrop-blur-md"
    >
      <span
        className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-xl border ${accentBadge}`}
      >
        <Icon aria-hidden="true" className="h-4 w-4" strokeWidth={2.2} />
      </span>
      <div className="min-w-0 flex-1">
        <p className="text-sm font-semibold text-[var(--ink-primary)]">{toast.title}</p>
        {toast.message ? (
          <p className="mt-0.5 text-xs leading-relaxed text-[var(--ink-muted)]">{toast.message}</p>
        ) : null}
      </div>
      <button
        type="button"
        onClick={() => onDismiss(toast.id)}
        aria-label="Đóng thông báo"
        className="btn-tactile flex h-7 w-7 shrink-0 items-center justify-center rounded-lg text-[var(--ink-muted)] hover:bg-[var(--bg-subtle)] hover:text-[var(--ink-primary)]"
      >
        <X aria-hidden="true" className="h-4 w-4" />
      </button>
    </div>
  );
};

export const ToastContainer: React.FC = () => {
  const { toasts, dismissToast } = useToasts();

  if (toasts.length === 0) return null;

  return (
    <div
      aria-live="polite"
      aria-atomic="false"
      className="pointer-events-none fixed right-[max(1rem,env(safe-area-inset-right))] bottom-[max(1rem,env(safe-area-inset-bottom))] z-50 flex w-[calc(100%-2rem)] max-w-sm flex-col gap-3"
    >
      {toasts.map((toast) => (
        <ToastCard key={toast.id} toast={toast} onDismiss={dismissToast} />
      ))}
    </div>
  );
};
