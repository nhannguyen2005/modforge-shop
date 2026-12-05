import type {
  DepositStatus,
  OrderStatus,
  ProductCategory,
  ToolStatus,
  TransactionType,
} from '../types';

export function formatVND(amount: number): string {
  const abs = Math.abs(Math.round(amount));
  const formatted = new Intl.NumberFormat('vi-VN').format(abs);
  return amount < 0 ? `-${formatted} ₫` : `${formatted} ₫`;
}

export function formatSignedVND(amount: number): string {
  const abs = Math.abs(Math.round(amount));
  const formatted = new Intl.NumberFormat('vi-VN').format(abs);
  if (amount > 0) return `+${formatted} ₫`;
  if (amount < 0) return `-${formatted} ₫`;
  return `0 ₫`;
}

export function formatCompactVND(amount: number): string {
  if (amount >= 1_000_000_000) {
    return `${(amount / 1_000_000_000).toFixed(1)} tỷ`;
  }
  if (amount >= 1_000_000) {
    const m = amount / 1_000_000;
    return `${Number.isInteger(m) ? m : m.toFixed(1)} tr`;
  }
  if (amount >= 1_000) {
    return `${Math.round(amount / 1_000)}k`;
  }
  return `${amount}₫`;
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

export function formatNumber(value: number): string {
  return new Intl.NumberFormat('vi-VN').format(value);
}

export function formatDayMonth(date: Date): string {
  return new Intl.DateTimeFormat('vi-VN', {
    day: '2-digit',
    month: '2-digit',
  }).format(date);
}

export function formatDate(iso: string): string {
  try {
    return new Intl.DateTimeFormat('vi-VN', {
      day: '2-digit',
      month: '2-digit',
      year: 'numeric',
    }).format(new Date(iso));
  } catch {
    return iso;
  }
}

export function slugify(input: string): string {
  return input
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/đ/g, 'd')
    .replace(/Đ/g, 'D')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '');
}

export const MIN_DEPOSIT_AMOUNT = 10_000;
export const MAX_DEPOSIT_AMOUNT = 500_000_000;

const ALPHANUMERIC_CHARS = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';

/**
 * Generates an unpredictable uppercase alphanumeric token using Web Crypto CSPRNG.
 */
export function randomAlphanumeric(length: number): string {
  const safeLen = Math.max(1, Math.min(64, Math.floor(length)));
  if (typeof globalThis.crypto !== 'undefined' && typeof globalThis.crypto.getRandomValues === 'function') {
    const bytes = new Uint8Array(safeLen);
    globalThis.crypto.getRandomValues(bytes);
    let out = '';
    for (let i = 0; i < safeLen; i += 1) {
      const byte = bytes[i] ?? 0;
      out += ALPHANUMERIC_CHARS[byte % ALPHANUMERIC_CHARS.length] ?? 'A';
    }
    return out;
  }
  let fallback = '';
  for (let i = 0; i < safeLen; i += 1) {
    fallback += ALPHANUMERIC_CHARS[Math.floor(Math.random() * ALPHANUMERIC_CHARS.length)] ?? 'A';
  }
  return fallback;
}

/**
 * Validates that an external link strictly uses HTTPS, preventing `javascript:` / `data:` XSS.
 */
export function toSafeExternalUrl(raw: string | undefined | null, fallback = '#'): string {
  const trimmed = (raw ?? '').trim();
  if (!trimmed) return fallback;
  try {
    const parsed = new URL(trimmed);
    if (parsed.protocol === 'https:') {
      return parsed.toString();
    }
  } catch {
    // Reject malformed URLs
  }
  return fallback;
}

/**
 * Validates an image/cover URL: allows either HTTPS URLs or root-relative local asset paths (`/covers/...`).
 */
export function toSafeAssetUrl(
  raw: string | undefined | null,
  fallback = '/covers/cover-mmo-farm.jpg',
): string {
  const trimmed = (raw ?? '').trim();
  if (!trimmed) return fallback;
  if (
    trimmed.startsWith('/') &&
    !trimmed.startsWith('//') &&
    !trimmed.includes('..') &&
    !/[\u0000-\u001f\\]/.test(trimmed)
  ) {
    return trimmed;
  }
  return toSafeExternalUrl(trimmed, fallback);
}

/**
 * Validates a Supabase Storage object path inside the private `releases` bucket.
 * Blocks path traversal (`..`), protocol schemes, leading slashes, and control characters.
 */
export function isSafeStoragePath(raw: string | undefined | null): boolean {
  const trimmed = (raw ?? '').trim();
  if (!trimmed || trimmed.length > 512) return false;
  if (trimmed.startsWith('/') || trimmed.includes('\\') || trimmed.includes('..')) return false;
  if (trimmed.includes('://') || /[\u0000-\u001f]/.test(trimmed)) return false;
  return /^[a-zA-Z0-9._/-]+$/.test(trimmed);
}

/**
 * Strips path separators and unsafe characters from download filenames.
 */
export function sanitizeFileName(raw: string): string {
  const base = raw.split(/[\\/]/).pop() ?? 'package';
  const cleaned = base.replace(/[^a-zA-Z0-9._-]/g, '_').replace(/^\.+/, '');
  return cleaned || 'package';
}

export function buildVietQrUrl(params: {
  bankCode: string;
  accountNo: string;
  accountName: string;
  amount: number;
  addInfo: string;
}): string {
  const { bankCode, accountNo, accountName, amount, addInfo } = params;
  const clampedAmount = Math.min(MAX_DEPOSIT_AMOUNT, Math.max(0, Math.round(amount)));
  const query = new URLSearchParams({
    amount: String(clampedAmount),
    addInfo,
    accountName,
  });
  return `https://img.vietqr.io/image/${encodeURIComponent(bankCode)}-${encodeURIComponent(accountNo)}-compact2.png?${query.toString()}`;
}

export const CATEGORY_LABELS: Record<ProductCategory, string> = {
  tool_mmo: 'Tool MMO',
  mod_game: 'Mod Game',
  script_auto: 'Auto Script',
  utility: 'Tiện ích hệ thống',
};

export const TOOL_STATUS_META: Record<
  ToolStatus,
  { label: string; shortLabel: string; description: string; tone: 'ok' | 'warn' | 'danger' }
> = {
  undetected: {
    label: 'Undetected',
    shortLabel: 'Undetected',
    description: 'Hoạt động ổn định, vượt kiểm tra phiên bản mới nhất',
    tone: 'ok',
  },
  updating: {
    label: 'Updating',
    shortLabel: 'Đang cập nhật',
    description: 'Đang đồng bộ theo bản vá mới, khuyến nghị chờ build kế tiếp',
    tone: 'warn',
  },
  maintenance: {
    label: 'Maintenance',
    shortLabel: 'Bảo trì',
    description: 'Tạm ngưng để nâng cấp lõi xử lý và kiểm định an toàn',
    tone: 'danger',
  },
};

export const DEPOSIT_STATUS_META: Record<
  DepositStatus,
  { label: string; tone: 'warn' | 'ok' | 'danger' }
> = {
  pending: { label: 'Chờ duyệt', tone: 'warn' },
  approved: { label: 'Đã duyệt', tone: 'ok' },
  rejected: { label: 'Từ chối', tone: 'danger' },
};

export const ORDER_STATUS_META: Record<
  OrderStatus,
  { label: string; tone: 'ok' | 'danger' }
> = {
  completed: { label: 'Hoàn tất', tone: 'ok' },
  refunded: { label: 'Đã hoàn tiền', tone: 'danger' },
};

export const TX_TYPE_LABELS: Record<TransactionType, string> = {
  deposit: 'Nạp ví VietQR',
  purchase: 'Mua sản phẩm',
  refund: 'Hoàn tiền đơn hàng',
  admin_credit: 'Admin cộng số dư',
  admin_debit: 'Admin trừ số dư',
};

