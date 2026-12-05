import type { ProductCategory, ToolStatus } from './types.js';

export function escapeHtml(text: string): string {
  return text
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

export function formatVND(amount: number): string {
  const formatted = new Intl.NumberFormat('vi-VN').format(Math.abs(Math.round(amount)));
  return amount < 0 ? `-${formatted} ₫` : `${formatted} ₫`;
}

export function formatDateTime(iso: string): string {
  try {
    return new Intl.DateTimeFormat('vi-VN', {
      day: '2-digit',
      month: '2-digit',
      year: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
    }).format(new Date(iso));
  } catch {
    return iso;
  }
}

export function buildVietQrUrl(params: {
  readonly bankCode: string;
  readonly accountNo: string;
  readonly accountName: string;
  readonly amount: number;
  readonly addInfo: string;
}): string {
  const query = new URLSearchParams({
    amount: String(Math.max(0, Math.round(params.amount))),
    addInfo: params.addInfo,
    accountName: params.accountName,
  });
  return `https://img.vietqr.io/image/${encodeURIComponent(params.bankCode)}-${encodeURIComponent(params.accountNo)}-compact2.png?${query.toString()}`;
}

export const CATEGORY_LABELS: Record<ProductCategory, string> = {
  tool_mmo: 'Tool MMO',
  mod_game: 'Mod Game',
  script_auto: 'Auto Script',
  utility: 'Tiện ích',
};

export const STATUS_BADGE: Record<ToolStatus, string> = {
  undetected: '🟢 Undetected (Ổn định)',
  updating: '🟡 Updating (Đang cập nhật)',
  maintenance: '🔴 Maintenance (Bảo trì)',
};

export const STATUS_SHORT: Record<ToolStatus, string> = {
  undetected: '🟢 Undetected',
  updating: '🟡 Updating',
  maintenance: '🔴 Maintenance',
};

