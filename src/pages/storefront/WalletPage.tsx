import React, { useId, useMemo, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import {
  Wallet,
  QrCode,
  Copy,
  Check,
  Send,
  RefreshCw,
  ArrowDownLeft,
  ArrowUpRight,
  Clock,
  ShieldAlert,
  Bot,
  KeyRound,
} from 'lucide-react';
import { useApp } from '../../context/AppContext';
import { useToasts } from '../../context/ToastContext';
import { useDocumentMeta } from '../../hooks/useDocumentMeta';
import {
  buildVietQrUrl,
  DEPOSIT_STATUS_META,
  formatDateTime,
  formatSignedVND,
  formatVND,
  MAX_DEPOSIT_AMOUNT,
  MIN_DEPOSIT_AMOUNT,
  randomAlphanumeric,
  TX_TYPE_LABELS,
} from '../../lib/format';
import { Badge } from '../../components/ui/Badge';
import { PageHeader } from '../../components/ui/Primitives';

const PRESET_AMOUNTS = [100000, 200000, 500000, 1000000, 2000000] as const;

export const WalletPage: React.FC = () => {
  const { db, currentUser, createDepositRequest, generateTelegramLinkCode, refreshData } = useApp();
  const { pushToast } = useToasts();
  const [searchParams] = useSearchParams();
  const amountInputId = useId();
  const [refreshing, setRefreshing] = useState(false);

  useDocumentMeta({
    title: `Ví & Nạp VietQR — ${db.settings.brandName}`,
    noIndex: true,
  });

  const initialAmount = Math.min(
    MAX_DEPOSIT_AMOUNT,
    Math.max(
      50000,
      Math.ceil((Number(searchParams.get('amount')) || 200000) / 10000) * 10000,
    ),
  );
  const [amount, setAmount] = useState<number>(initialAmount);
  const [qrNonce, setQrNonce] = useState<string>(() => randomAlphanumeric(4));
  const [qrError, setQrError] = useState(false);
  const [copiedField, setCopiedField] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [amountError, setAmountError] = useState<string | null>(null);
  const [tgLinkCode, setTgLinkCode] = useState<{ code: string; expiresAt: string } | null>(null);
  const [generatingCode, setGeneratingCode] = useState(false);

  const transferContent = useMemo(() => {
    const shortUid = currentUser ? currentUser.id.slice(-3).toUpperCase() : 'USR';
    return `${db.settings.transferPrefix}${qrNonce}${shortUid}`;
  }, [db.settings.transferPrefix, qrNonce, currentUser]);

  const qrUrl = useMemo(
    () =>
      buildVietQrUrl({
        bankCode: db.settings.bankCode,
        accountNo: db.settings.accountNo,
        accountName: db.settings.accountName,
        amount,
        addInfo: transferContent,
      }),
    [db.settings, amount, transferContent],
  );

  const userDeposits = useMemo(
    () => (currentUser ? db.deposits.filter((d) => d.userId === currentUser.id) : []),
    [db.deposits, currentUser],
  );

  const userTransactions = useMemo(
    () => (currentUser ? db.transactions.filter((t) => t.userId === currentUser.id) : []),
    [db.transactions, currentUser],
  );

  const stats = useMemo(() => {
    let totalDeposited = 0;
    let totalSpent = 0;
    for (const t of userTransactions) {
      if (t.type === 'deposit' || t.type === 'admin_credit') totalDeposited += t.amount;
      else if (t.type === 'purchase') totalSpent += Math.abs(t.amount);
    }
    return { totalDeposited, totalSpent };
  }, [userTransactions]);

  if (!currentUser) {
    return (
      <div className="mx-auto max-w-xl px-4 py-20 text-center">
        <div className="aurora-spotlight p-10">
          <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl border border-[var(--accent-primary-border)] bg-[var(--accent-primary-soft)] text-[var(--accent-primary-text)]">
            <Wallet aria-hidden="true" className="h-6 w-6" />
          </div>
          <h1 className="font-display mt-4 text-2xl font-bold text-[var(--ink-primary)]">
            Đăng nhập để quản lý Ví &amp; Nạp VietQR
          </h1>
          <p className="mt-2 text-sm text-[var(--ink-muted)]">
            Số dư ví dùng để mua sản phẩm tức thì và lưu toàn bộ lịch sử biến động minh bạch.
          </p>
          <Link
            to="/dang-nhap"
            className="btn-aurora mt-6 inline-flex h-11 items-center rounded-xl px-6 text-sm font-semibold"
          >
            Đi tới trang Đăng nhập
          </Link>
        </div>
      </div>
    );
  }

  const copyValue = async (key: string, value: string, label: string) => {
    try {
      await navigator.clipboard.writeText(value);
      setCopiedField(key);
      pushToast({ tone: 'info', title: `Đã sao chép ${label}` });
      window.setTimeout(() => setCopiedField(null), 1600);
    } catch {
      pushToast({ tone: 'error', title: 'Không thể sao chép' });
    }
  };

  const handleDeposit = async () => {
    if (amount < MIN_DEPOSIT_AMOUNT || amount > MAX_DEPOSIT_AMOUNT) {
      setAmountError(
        `Vui lòng nhập số tiền nạp từ ${formatVND(MIN_DEPOSIT_AMOUNT)} đến ${formatVND(MAX_DEPOSIT_AMOUNT)}.`,
      );
      return;
    }
    setAmountError(null);
    setSubmitting(true);
    const res = await createDepositRequest(amount, transferContent);
    setSubmitting(false);
    if (res.ok) {
      setQrNonce(randomAlphanumeric(4));
    } else {
      pushToast({ tone: 'error', title: res.message });
    }
  };

  const handleRefreshWallet = async () => {
    setRefreshing(true);
    await refreshData();
    setRefreshing(false);
    pushToast({ tone: 'info', title: 'Đã cập nhật số dư & lịch sử nạp mới nhất' });
  };

  const handleGenerateTelegramCode = async () => {
    setGeneratingCode(true);
    const res = await generateTelegramLinkCode();
    setGeneratingCode(false);
    if (res.ok && 'data' in res && res.data) {
      setTgLinkCode({ code: res.data.code, expiresAt: res.data.expiresAt });
    } else if (!res.ok) {
      pushToast({ tone: 'error', title: res.message });
    }
  };

  return (
    <div className="mx-auto max-w-7xl px-4 py-10 sm:px-6">
      <PageHeader
        title="Ví cá nhân & Nạp tiền VietQR"
        subtitle="Quét mã QR ngân hàng — xác nhận chuyển khoản để Admin duyệt cộng số dư tức thời kèm thông báo qua Telegram."
        actions={
          <button
            type="button"
            disabled={refreshing}
            onClick={() => void handleRefreshWallet()}
            className="btn-boutique inline-flex h-10 items-center gap-2 rounded-xl px-4 text-xs font-semibold text-[var(--ink-primary)] disabled:opacity-50"
          >
            <RefreshCw
              aria-hidden="true"
              className={`h-3.5 w-3.5 text-[var(--accent-indigo)] ${refreshing ? 'animate-spin' : ''}`}
            />
            <span>{refreshing ? 'Đang cập nhật…' : 'Làm mới số dư'}</span>
          </button>
        }
      />

      {/* Boutique KPI Row */}
      <div className="mt-7 grid grid-cols-1 gap-5 sm:grid-cols-3">
        <div className="aurora-spotlight p-6">
          <p className="font-mono-code text-xs font-semibold text-[var(--accent-primary-text)]">
            SỐ DƯ KHẢ DỤNG
          </p>
          <p className="font-mono-code mt-2 text-3xl font-extrabold text-[var(--ink-primary)] tabular-nums">
            {formatVND(currentUser.balance)}
          </p>
          <p className="mt-1.5 text-xs text-[var(--ink-muted)]">Tài khoản: {currentUser.email}</p>
        </div>

        <div className="aurora-card p-6">
          <p className="font-mono-code text-xs font-semibold text-[var(--status-ok)]">
            TỔNG TIỀN ĐÃ NẠP
          </p>
          <p className="font-mono-code mt-2 text-3xl font-extrabold text-[var(--status-ok)] tabular-nums">
            +{formatVND(stats.totalDeposited)}
          </p>
          <p className="mt-1.5 text-xs text-[var(--ink-muted)]">
            {userDeposits.filter((d) => d.status === 'approved').length} lệnh nạp đã duyệt
          </p>
        </div>

        <div className="aurora-card p-6">
          <p className="font-mono-code text-xs font-semibold text-[var(--ink-muted)]">
            TỔNG CHI MUA TOOL
          </p>
          <p className="font-mono-code mt-2 text-3xl font-extrabold text-[var(--ink-primary)] tabular-nums">
            {formatVND(stats.totalSpent)}
          </p>
          <p className="mt-1.5 text-xs text-[var(--ink-muted)]">
            Mua 1 lần · Tải cập nhật miễn phí trọn đời
          </p>
        </div>
      </div>

      {/* Main Deposit Pass + QR Card */}
      <div className="mt-8 grid grid-cols-1 gap-6 lg:grid-cols-12">
        <div className="aurora-card p-6 lg:col-span-7">
          <div className="flex items-center gap-3 border-b border-[var(--border-subtle)] pb-4">
            <span
              style={{ background: 'var(--accent-gradient)' }}
              className="flex h-9 w-9 items-center justify-center rounded-xl text-white shadow-xs"
            >
              <QrCode aria-hidden="true" className="h-5 w-5" />
            </span>
            <h2 className="font-display text-xl font-bold text-[var(--ink-primary)]">
              Tạo lệnh nạp VietQR
            </h2>
          </div>

          <div className="mt-5">
            <p className="text-xs font-semibold text-[var(--ink-secondary)]">
              Chọn mệnh giá nạp nhanh (VNĐ)
            </p>
            <div className="mt-2.5 flex flex-wrap gap-2">
              {PRESET_AMOUNTS.map((val) => (
                <button
                  key={val}
                  type="button"
                  aria-pressed={amount === val}
                  onClick={() => {
                    setAmount(val);
                    setQrError(false);
                  }}
                  style={amount === val ? { background: 'var(--accent-gradient)' } : undefined}
                  className={`btn-tactile rounded-xl border px-3.5 py-2 font-mono-code text-sm font-semibold tabular-nums ${
                    amount === val
                      ? 'border-transparent text-white shadow-sm'
                      : 'border-[var(--border-subtle)] bg-[var(--bg-canvas)] text-[var(--ink-secondary)] hover:border-[var(--accent-primary-border)] hover:text-[var(--ink-primary)]'
                  }`}
                >
                  {formatVND(val)}
                </button>
              ))}
            </div>

            <div className="mt-4">
              <label
                htmlFor={amountInputId}
                className="block text-xs font-semibold text-[var(--ink-secondary)]"
              >
                Hoặc nhập số tiền tùy chỉnh (10.000 ₫ – 500.000.000 ₫)
              </label>
              <input
                id={amountInputId}
                name="amount"
                type="number"
                inputMode="numeric"
                autoComplete="off"
                min={MIN_DEPOSIT_AMOUNT}
                max={MAX_DEPOSIT_AMOUNT}
                step={10000}
                value={amount}
                aria-invalid={Boolean(amountError) || undefined}
                onChange={(e) => {
                  const raw = Number(e.target.value);
                  setAmount(Number.isFinite(raw) ? Math.min(MAX_DEPOSIT_AMOUNT, Math.max(0, raw)) : 0);
                  setAmountError(null);
                  setQrError(false);
                }}
                className="aurora-input mt-1.5 h-12 w-full px-3.5 font-mono-code text-lg font-bold tabular-nums"
              />
              {amountError ? (
                <p role="alert" className="mt-1.5 text-xs font-medium text-[var(--status-danger)]">
                  {amountError}
                </p>
              ) : null}
            </div>
          </div>

          <div className="mt-6 space-y-2.5 rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-canvas)] p-4">
            {[
              { key: 'bank', label: 'Ngân hàng', value: db.settings.bankName, copyable: false },
              { key: 'acc', label: 'Số tài khoản', value: db.settings.accountNo, copyable: true },
              {
                key: 'name',
                label: 'Chủ tài khoản',
                value: db.settings.accountName,
                copyable: true,
              },
              {
                key: 'amt',
                label: 'Số tiền chuyển',
                value: formatVND(amount),
                rawValue: String(amount),
                copyable: true,
              },
              {
                key: 'memo',
                label: 'Nội dung chuyển khoản',
                value: transferContent,
                copyable: true,
                highlight: true,
              },
            ].map((row) => (
              <div key={row.key} className="flex items-center justify-between gap-3 text-sm">
                <span className="text-[var(--ink-muted)]">{row.label}</span>
                <div className="flex items-center gap-2">
                  <span
                    translate={row.key === 'acc' || row.key === 'memo' ? 'no' : undefined}
                    className={`font-semibold ${
                      row.highlight
                        ? 'rounded-lg border border-[var(--accent-primary-border)] bg-[var(--accent-primary-soft)] px-2.5 py-0.5 font-mono-code text-[var(--accent-primary-text)]'
                        : 'text-[var(--ink-primary)]'
                    }`}
                  >
                    {row.value}
                  </span>
                  {row.copyable ? (
                    <button
                      type="button"
                      onClick={() => void copyValue(row.key, row.rawValue ?? row.value, row.label)}
                      aria-label={`Sao chép ${row.label}`}
                      className="btn-boutique flex h-8 w-8 items-center justify-center rounded-lg text-[var(--ink-secondary)] hover:text-[var(--accent-indigo)]"
                    >
                      {copiedField === row.key ? (
                        <Check aria-hidden="true" className="h-3.5 w-3.5 text-[var(--status-ok)]" />
                      ) : (
                        <Copy aria-hidden="true" className="h-3.5 w-3.5" />
                      )}
                    </button>
                  ) : null}
                </div>
              </div>
            ))}
          </div>

          <div className="mt-6 flex flex-col gap-3 sm:flex-row">
            <button
              type="button"
              disabled={submitting}
              onClick={() => void handleDeposit()}
              className="btn-aurora flex h-12 flex-1 items-center justify-center gap-2 rounded-xl px-4 text-sm font-semibold disabled:opacity-50"
            >
              <Send aria-hidden="true" className="h-4 w-4" />
              <span>{submitting ? 'Đang gửi lệnh…' : 'Tôi đã chuyển khoản (Gửi xác nhận)'}</span>
            </button>
          </div>

          <p className="mt-3.5 flex items-start gap-2 text-xs text-[var(--ink-muted)]">
            <ShieldAlert
              aria-hidden="true"
              className="mt-0.5 h-4 w-4 shrink-0 text-[var(--accent-indigo)]"
            />
            <span>
              Ghi đúng nội dung chuyển khoản{' '}
              <strong className="font-mono-code text-[var(--accent-primary-text)]">
                {transferContent}
              </strong>{' '}
              để Admin hoặc đối soát ngân hàng cộng ví nhanh nhất.
            </span>
          </p>
        </div>

        {/* Luminous Boutique VietQR Pass */}
        <div className="aurora-spotlight flex flex-col items-center justify-center p-6 text-center lg:col-span-5">
          <span className="rounded-full border border-[var(--accent-primary-border)] bg-[var(--accent-primary-soft)] px-3 py-1 font-mono-code text-[11px] font-semibold text-[var(--accent-primary-text)]">
            VIETQR NAPAS 24/7
          </span>
          <p className="font-display mt-3 text-lg font-bold text-[var(--ink-primary)]">
            Quét mã bằng ứng dụng Ngân hàng
          </p>
          <p className="mt-1 text-xs text-[var(--ink-muted)]">
            Tự động điền đúng STK, số tiền và nội dung giao dịch
          </p>

          <div className="mt-5 flex w-full max-w-[280px] items-center justify-center overflow-hidden rounded-2xl border border-[var(--accent-primary-border)] bg-white p-3 shadow-[0_14px_34px_-12px_rgba(79,70,229,0.22)]">
            {!qrError ? (
              <img
                src={qrUrl}
                alt={`Mã VietQR nạp ${formatVND(amount)} vào tài khoản ${db.settings.bankCode}`}
                width={256}
                height={256}
                decoding="async"
                onError={() => setQrError(true)}
                className="aspect-square w-full rounded-xl bg-white object-contain"
              />
            ) : (
              <div className="flex aspect-square w-full flex-col items-center justify-center rounded-xl bg-white p-5 text-center">
                <QrCode aria-hidden="true" className="h-20 w-20 text-[var(--ink-primary)]" strokeWidth={1.5} />
                <p className="mt-3 font-mono-code text-xs font-bold text-[var(--ink-primary)]">
                  {db.settings.bankCode} / {db.settings.accountNo}
                </p>
                <p className="mt-1 font-mono-code text-xs font-bold text-[var(--accent-primary-text)]">
                  {transferContent}
                </p>
              </div>
            )}
          </div>

          <div className="mt-5 inline-flex items-center gap-2 rounded-full border border-[var(--border-subtle)] bg-white px-3.5 py-1.5 font-mono-code text-xs text-[var(--ink-secondary)] shadow-2xs">
            <Clock aria-hidden="true" className="h-3.5 w-3.5 text-[var(--accent-indigo)]" />
            <span>Hỗ trợ mọi ngân hàng nội địa VN</span>
          </div>
        </div>
      </div>

      {/* Telegram One-Time Secure Link Card */}
      <div className="aurora-card mt-6 flex flex-col justify-between gap-4 p-5 sm:flex-row sm:items-center">
        <div className="flex items-start gap-3.5">
          <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-[var(--accent-primary-border)] bg-[var(--accent-primary-soft)] text-[var(--accent-primary-text)]">
            <Bot aria-hidden="true" className="h-5 w-5" />
          </span>
          <div>
            <h2 className="font-display text-base font-bold text-[var(--ink-primary)]">
              Liên kết Bot Telegram nhận thông báo duyệt nạp
            </h2>
            <p className="mt-0.5 text-xs text-[var(--ink-muted)]">
              Tạo mã xác thực dùng 1 lần (hết hạn sau 10 phút) rồi gửi lệnh cho Bot Telegram để bảo
              vệ tài khoản khỏi liên kết trái phép.
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          {tgLinkCode ? (
            <>
              <code
                translate="no"
                className="rounded-xl border border-[var(--accent-primary-border)] bg-[var(--accent-primary-soft)] px-3.5 py-2 font-mono-code text-xs font-bold text-[var(--accent-primary-text)]"
              >
                /lienket {tgLinkCode.code}
              </code>
              <button
                type="button"
                onClick={() =>
                  void copyValue('tg-code', `/lienket ${tgLinkCode.code}`, 'lệnh liên kết Telegram')
                }
                className="btn-tint inline-flex h-10 items-center gap-1.5 rounded-xl px-3.5 text-xs font-semibold"
              >
                {copiedField === 'tg-code' ? (
                  <Check aria-hidden="true" className="h-3.5 w-3.5 text-[var(--status-ok)]" />
                ) : (
                  <Copy aria-hidden="true" className="h-3.5 w-3.5" />
                )}
                <span>Sao chép lệnh</span>
              </button>
            </>
          ) : null}

          <button
            type="button"
            disabled={generatingCode}
            onClick={() => void handleGenerateTelegramCode()}
            className="btn-boutique inline-flex h-10 items-center gap-1.5 rounded-xl px-4 text-xs font-semibold text-[var(--ink-primary)] disabled:opacity-50"
          >
            <KeyRound aria-hidden="true" className="h-3.5 w-3.5 text-[var(--accent-indigo)]" />
            <span>{tgLinkCode ? 'Tạo mã mới' : 'Tạo mã liên kết 1 lần'}</span>
          </button>
        </div>
      </div>

      {/* History Tables */}
      <div className="mt-8 grid grid-cols-1 gap-6 lg:grid-cols-12">
        <div className="aurora-card overflow-hidden lg:col-span-5">
          <div className="border-b border-[var(--border-subtle)] bg-[var(--bg-canvas)] px-5 py-4">
            <h2 className="font-display text-base font-bold text-[var(--ink-primary)]">
              Yêu cầu nạp tiền ({userDeposits.length})
            </h2>
          </div>

          {userDeposits.length === 0 ? (
            <p className="px-5 py-10 text-center text-sm text-[var(--ink-muted)]">
              Bạn chưa tạo lệnh nạp tiền nào.
            </p>
          ) : (
            <div className="divide-y divide-[var(--border-subtle)]">
              {userDeposits.map((dep) => {
                const meta = DEPOSIT_STATUS_META[dep.status];
                return (
                  <div key={dep.id} className="px-5 py-4">
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-mono-code text-xs font-semibold text-[var(--ink-secondary)]">
                        {dep.depositCode}
                      </span>
                      <Badge tone={meta.tone}>{meta.label}</Badge>
                    </div>
                    <div className="mt-1.5 flex items-baseline justify-between gap-2">
                      <span className="font-mono-code text-base font-bold text-[var(--ink-primary)] tabular-nums">
                        +{formatVND(dep.amount)}
                      </span>
                      <span className="font-mono-code text-xs font-semibold text-[var(--accent-primary-text)]">
                        {dep.transferContent}
                      </span>
                    </div>
                    <p className="mt-1 text-xs text-[var(--ink-muted)]">
                      {formatDateTime(dep.createdAt)}
                      {dep.note ? ` — ${dep.note}` : ''}
                    </p>
                  </div>
                );
              })}
            </div>
          )}
        </div>

        <div className="aurora-card overflow-hidden lg:col-span-7">
          <div className="border-b border-[var(--border-subtle)] bg-[var(--bg-canvas)] px-5 py-4">
            <h2 className="font-display text-base font-bold text-[var(--ink-primary)]">
              Sổ cái biến động số dư ({userTransactions.length})
            </h2>
          </div>

          {userTransactions.length === 0 ? (
            <p className="px-5 py-10 text-center text-sm text-[var(--ink-muted)]">
              Chưa có giao dịch biến động số dư.
            </p>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full min-w-[540px] text-left text-sm">
                <thead>
                  <tr className="border-b border-[var(--border-subtle)] bg-white font-mono-code text-xs font-semibold text-[var(--ink-muted)]">
                    <th className="px-5 py-3">Giao dịch</th>
                    <th className="px-4 py-3 text-right">Biến động</th>
                    <th className="px-4 py-3 text-right">Số dư sau</th>
                    <th className="px-5 py-3 text-right">Thời gian</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[var(--border-subtle)]">
                  {userTransactions.map((tx) => {
                    const isPositive = tx.amount >= 0;
                    return (
                      <tr key={tx.id} className="transition-colors hover:bg-[var(--bg-canvas)]">
                        <td className="px-5 py-3.5">
                          <div className="flex items-center gap-2.5">
                            <span
                              className={`flex h-7 w-7 shrink-0 items-center justify-center rounded-lg border ${
                                isPositive
                                  ? 'border-[var(--status-ok-border)] bg-[var(--status-ok-bg)] text-[var(--status-ok)]'
                                  : 'border-[var(--border-subtle)] bg-[var(--bg-subtle)] text-[var(--ink-secondary)]'
                              }`}
                            >
                              {isPositive ? (
                                <ArrowDownLeft aria-hidden="true" className="h-4 w-4" />
                              ) : (
                                <ArrowUpRight aria-hidden="true" className="h-4 w-4" />
                              )}
                            </span>
                            <div className="min-w-0">
                              <p className="text-xs font-semibold text-[var(--ink-primary)]">
                                {TX_TYPE_LABELS[tx.type]}
                              </p>
                              <p className="truncate text-xs text-[var(--ink-muted)]">{tx.note}</p>
                            </div>
                          </div>
                        </td>
                        <td
                          className={`px-4 py-3.5 text-right font-mono-code font-bold tabular-nums ${
                            isPositive ? 'text-[var(--status-ok)]' : 'text-[var(--ink-primary)]'
                          }`}
                        >
                          {formatSignedVND(tx.amount)}
                        </td>
                        <td className="px-4 py-3.5 text-right font-mono-code text-xs text-[var(--ink-secondary)] tabular-nums">
                          {formatVND(tx.balanceAfter)}
                        </td>
                        <td className="px-5 py-3.5 text-right font-mono-code text-xs text-[var(--ink-muted)] tabular-nums">
                          {formatDateTime(tx.createdAt)}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
