import React from 'react';
import { ShieldCheck, RefreshCw, Wrench } from 'lucide-react';
import type { ToolStatus } from '../../types';
import { TOOL_STATUS_META } from '../../lib/format';

export type BadgeTone = 'neutral' | 'brand' | 'violet' | 'dark' | 'ok' | 'warn' | 'danger';
export type ToolStatusDisplay = 'label' | 'code';

const TONE_STYLES: Record<BadgeTone, string> = {
  neutral: 'bg-[var(--bg-subtle)] text-[var(--ink-secondary)] border-[var(--border-subtle)]',
  brand: 'bg-[var(--accent-primary-soft)] text-[var(--accent-primary-text)] border-[var(--accent-primary-border)]',
  violet: 'bg-[#f5f3ff] text-[#6d28d9] border-[#ddd6fe]',
  dark: 'bg-[#0f172a] text-white border-[#0f172a]',
  ok: 'bg-[var(--status-ok-bg)] text-[var(--status-ok)] border-[var(--status-ok-border)]',
  warn: 'bg-[var(--status-warn-bg)] text-[var(--status-warn)] border-[var(--status-warn-border)]',
  danger: 'bg-[var(--status-danger-bg)] text-[var(--status-danger)] border-[var(--status-danger-border)]',
};

export const Badge: React.FC<{
  readonly tone?: BadgeTone;
  readonly children: React.ReactNode;
  readonly className?: string;
}> = ({ tone = 'neutral', children, className = '' }) => {
  return (
    <span
      className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 text-xs font-semibold leading-5 whitespace-nowrap ${TONE_STYLES[tone]} ${className}`}
    >
      {children}
    </span>
  );
};

export const ToolStatusBadge: React.FC<{
  readonly status: ToolStatus;
  readonly display?: ToolStatusDisplay;
}> = ({ status, display = 'label' }) => {
  const meta = TOOL_STATUS_META[status];
  const Icon = status === 'undetected' ? ShieldCheck : status === 'updating' ? RefreshCw : Wrench;

  return (
    <Badge tone={meta.tone}>
      <Icon aria-hidden="true" className="h-3.5 w-3.5 shrink-0" strokeWidth={2.2} />
      <span>{display === 'code' ? meta.label : meta.shortLabel}</span>
    </Badge>
  );
};
