import React, { createContext, use, useCallback, useMemo, useRef, useState } from 'react';

export interface ToastItem {
  readonly id: string;
  readonly tone: 'success' | 'error' | 'info' | 'warning';
  readonly title: string;
  readonly message?: string;
  readonly exiting?: boolean;
}

interface ToastContextValue {
  readonly toasts: readonly ToastItem[];
  readonly pushToast: (toast: Omit<ToastItem, 'id' | 'exiting'>) => void;
  readonly dismissToast: (id: string) => void;
}

const ToastContext = createContext<ToastContextValue | null>(null);
const TOAST_EXIT_MS = 220;

export const ToastProvider: React.FC<{ readonly children: React.ReactNode }> = ({ children }) => {
  const [toasts, setToasts] = useState<ToastItem[]>([]);
  const timersRef = useRef<Map<string, number>>(new Map());

  const dismissToast = useCallback((id: string) => {
    const existing = timersRef.current.get(id);
    if (existing !== undefined) {
      window.clearTimeout(existing);
      timersRef.current.delete(id);
    }

    // Mark exiting first so CSS transition glides symmetrically out the bottom
    setToasts((prev) => prev.map((t) => (t.id === id ? { ...t, exiting: true } : t)));

    const removeTimer = window.setTimeout(() => {
      timersRef.current.delete(`rm:${id}`);
      setToasts((prev) => prev.filter((t) => t.id !== id));
    }, TOAST_EXIT_MS);
    timersRef.current.set(`rm:${id}`, removeTimer);
  }, []);

  const pushToast = useCallback(
    (toast: Omit<ToastItem, 'id' | 'exiting'>) => {
      const id = `toast-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 6)}`;
      setToasts((prev) => [...prev.slice(-3), { ...toast, id, exiting: false }]);
      const timer = window.setTimeout(() => {
        dismissToast(id);
      }, 4200);
      timersRef.current.set(id, timer);
    },
    [dismissToast],
  );

  const value = useMemo<ToastContextValue>(
    () => ({ toasts, pushToast, dismissToast }),
    [toasts, pushToast, dismissToast],
  );

  return <ToastContext value={value}>{children}</ToastContext>;
};

export function useToasts(): ToastContextValue {
  const ctx = use(ToastContext);
  if (!ctx) throw new Error('useToasts must be used inside ToastProvider');
  return ctx;
}
