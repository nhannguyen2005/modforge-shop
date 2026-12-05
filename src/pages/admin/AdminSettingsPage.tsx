import React, { useEffect, useMemo, useState } from 'react';
import { Save, Database, QrCode, Bot } from 'lucide-react';
import { useApp } from '../../context/AppContext';
import { SUPPORTED_BANKS } from '../../config/site';
import { buildVietQrUrl } from '../../lib/format';
import { Badge } from '../../components/ui/Badge';
import { FormField, PageHeader } from '../../components/ui/Primitives';

export const AdminSettingsPage: React.FC = () => {
  const { db, isConfigured, updateSettings } = useApp();
  const [form, setForm] = useState(db.settings);
  const [qrFailed, setQrFailed] = useState(false);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    setForm(db.settings);
  }, [db.settings]);

  const isDirty = useMemo(
    () =>
      form.brandName !== db.settings.brandName ||
      form.tagline !== db.settings.tagline ||
      form.announcement !== db.settings.announcement ||
      form.supportTelegram !== db.settings.supportTelegram ||
      form.supportDiscord !== db.settings.supportDiscord ||
      form.bankCode !== db.settings.bankCode ||
      form.accountNo !== db.settings.accountNo ||
      form.accountName !== db.settings.accountName ||
      form.transferPrefix !== db.settings.transferPrefix,
    [form, db.settings],
  );

  useEffect(() => {
    if (!isDirty) return;
    const onBeforeUnload = (e: BeforeUnloadEvent) => {
      e.preventDefault();
    };
    window.addEventListener('beforeunload', onBeforeUnload);
    return () => window.removeEventListener('beforeunload', onBeforeUnload);
  }, [isDirty]);

  const previewQrUrl = useMemo(
    () =>
      buildVietQrUrl({
        bankCode: form.bankCode,
        accountNo: form.accountNo,
        accountName: form.accountName,
        amount: 200000,
        addInfo: `${form.transferPrefix}TEST01`,
      }),
    [form.bankCode, form.accountNo, form.accountName, form.transferPrefix],
  );

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    await updateSettings(form);
    setSaving(false);
  };

  return (
    <div className="space-y-6">
      <PageHeader
        title="Cài đặt VietQR, Thương hiệu & Kết nối Supabase"
        subtitle="Tùy chỉnh tài khoản ngân hàng nhận nạp ví tự động, thông báo toàn trang và cấu hình cơ sở dữ liệu."
      />

      <form onSubmit={handleSave} className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        <div className="space-y-6 lg:col-span-8">
          <div className="aurora-card space-y-4 p-6">
            <h2 className="font-display text-base font-bold text-[var(--ink-primary)]">
              Thông tin cửa hàng
            </h2>

            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <FormField label="Tên thương hiệu" required>
                {(props) => (
                  <input
                    {...props}
                    name="brandName"
                    type="text"
                    autoComplete="off"
                    required
                    value={form.brandName}
                    onChange={(e) => setForm({ ...form, brandName: e.target.value })}
                    className="aurora-input h-10 w-full px-3 text-sm"
                  />
                )}
              </FormField>
              <FormField label="Khẩu hiệu (Tagline)">
                {(props) => (
                  <input
                    {...props}
                    name="tagline"
                    type="text"
                    autoComplete="off"
                    value={form.tagline}
                    onChange={(e) => setForm({ ...form, tagline: e.target.value })}
                    className="aurora-input h-10 w-full px-3 text-sm"
                  />
                )}
              </FormField>
            </div>

            <FormField label="Thông báo chạy trên thanh đầu trang">
              {(props) => (
                <input
                  {...props}
                  name="announcement"
                  type="text"
                  autoComplete="off"
                  value={form.announcement}
                  onChange={(e) => setForm({ ...form, announcement: e.target.value })}
                  className="aurora-input h-10 w-full px-3 text-sm"
                />
              )}
            </FormField>

            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <FormField label="Link Telegram hỗ trợ">
                {(props) => (
                  <input
                    {...props}
                    name="supportTelegram"
                    type="url"
                    autoComplete="off"
                    spellCheck={false}
                    value={form.supportTelegram}
                    onChange={(e) => setForm({ ...form, supportTelegram: e.target.value })}
                    className="aurora-input h-10 w-full px-3 text-sm"
                  />
                )}
              </FormField>
              <FormField label="Link Cộng đồng Discord">
                {(props) => (
                  <input
                    {...props}
                    name="supportDiscord"
                    type="url"
                    autoComplete="off"
                    spellCheck={false}
                    value={form.supportDiscord}
                    onChange={(e) => setForm({ ...form, supportDiscord: e.target.value })}
                    className="aurora-input h-10 w-full px-3 text-sm"
                  />
                )}
              </FormField>
            </div>
          </div>

          <div className="aurora-card space-y-4 p-6">
            <h2 className="font-display text-base font-bold text-[var(--ink-primary)]">
              Tài khoản ngân hàng nhận nạp VietQR
            </h2>

            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <FormField label="Ngân hàng nhận tiền">
                {(props) => (
                  <select
                    {...props}
                    name="bankCode"
                    value={form.bankCode}
                    onChange={(e) => {
                      const bank = SUPPORTED_BANKS.find((b) => b.code === e.target.value);
                      setForm({
                        ...form,
                        bankCode: e.target.value,
                        bankName: bank?.name ?? e.target.value,
                      });
                      setQrFailed(false);
                    }}
                    className="aurora-input h-10 w-full px-3 text-sm"
                  >
                    {SUPPORTED_BANKS.map((b) => (
                      <option key={b.code} value={b.code}>
                        {b.name} ({b.code})
                      </option>
                    ))}
                  </select>
                )}
              </FormField>
              <FormField label="Số tài khoản" required>
                {(props) => (
                  <input
                    {...props}
                    name="accountNo"
                    type="text"
                    inputMode="numeric"
                    autoComplete="off"
                    spellCheck={false}
                    required
                    value={form.accountNo}
                    onChange={(e) => {
                      setForm({ ...form, accountNo: e.target.value.trim() });
                      setQrFailed(false);
                    }}
                    className="aurora-input h-10 w-full px-3 font-mono-code text-sm"
                  />
                )}
              </FormField>
            </div>

            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <FormField label="Tên chủ tài khoản (không dấu)" required>
                {(props) => (
                  <input
                    {...props}
                    name="accountName"
                    type="text"
                    autoComplete="off"
                    spellCheck={false}
                    required
                    value={form.accountName}
                    onChange={(e) => {
                      setForm({ ...form, accountName: e.target.value.toUpperCase() });
                      setQrFailed(false);
                    }}
                    className="aurora-input h-10 w-full px-3 text-sm uppercase"
                  />
                )}
              </FormField>
              <FormField label="Tiền tố nội dung chuyển khoản" required>
                {(props) => (
                  <input
                    {...props}
                    name="transferPrefix"
                    type="text"
                    autoComplete="off"
                    spellCheck={false}
                    required
                    value={form.transferPrefix}
                    onChange={(e) =>
                      setForm({
                        ...form,
                        transferPrefix: e.target.value.toUpperCase().replace(/[^A-Z0-9]/g, ''),
                      })
                    }
                    className="aurora-input h-10 w-full px-3 font-mono-code text-sm uppercase"
                  />
                )}
              </FormField>
            </div>

            <div className="pt-2">
              <button
                type="submit"
                disabled={saving}
                className="btn-aurora inline-flex h-11 items-center gap-2 rounded-xl px-5 text-sm font-semibold disabled:opacity-60"
              >
                <Save aria-hidden="true" className="h-4 w-4" />
                <span>{saving ? 'Đang lưu cấu hình…' : 'Lưu cấu hình'}</span>
              </button>
            </div>
          </div>
        </div>

        <div className="space-y-6 lg:col-span-4">
          <div className="aurora-spotlight p-5 text-center">
            <p className="font-mono-code text-xs font-semibold text-[var(--accent-primary-text)]">
              XEM TRƯỚC VIETQR
            </p>
            <p className="mt-0.5 text-xs text-[var(--ink-muted)]">Mẫu nạp thử 200.000 ₫</p>
            <div className="mx-auto mt-4 flex max-w-[220px] items-center justify-center rounded-2xl border border-[var(--accent-primary-border)] bg-white p-2.5 shadow-sm">
              {!qrFailed ? (
                <img
                  src={previewQrUrl}
                  alt={`Xem trước mã VietQR ngân hàng ${form.bankCode}`}
                  width={200}
                  height={200}
                  decoding="async"
                  onError={() => setQrFailed(true)}
                  className="aspect-square w-full rounded-xl bg-white object-contain"
                />
              ) : (
                <div className="flex aspect-square w-full flex-col items-center justify-center rounded-xl bg-white p-4">
                  <QrCode aria-hidden="true" className="h-14 w-14 text-[var(--ink-primary)]" />
                  <p className="mt-2 font-mono-code text-xs text-[var(--ink-muted)]">
                    {form.bankCode} / {form.accountNo}
                  </p>
                </div>
              )}
            </div>
          </div>

          <div className="aurora-card space-y-3 p-5">
            <div className="flex items-center justify-between">
              <span className="flex items-center gap-2 text-sm font-bold text-[var(--ink-primary)]">
                <Database aria-hidden="true" className="h-4 w-4 text-[var(--accent-indigo)]" />
                <span>Kết nối Supabase</span>
              </span>
              <Badge tone={isConfigured ? 'ok' : 'warn'}>
                {isConfigured ? 'Đã kết nối Live' : 'Chưa cấu hình'}
              </Badge>
            </div>
            <p className="text-xs leading-relaxed text-[var(--ink-muted)]">
              Hệ thống vận hành trực tiếp trên <strong>Supabase Production</strong> (Auth,
              PostgreSQL RLS/RPC và Private Storage bucket{' '}
              <code translate="no" className="font-mono-code text-[var(--ink-secondary)]">
                releases
              </code>
              ). Các thay đổi cấu hình tại đây sẽ lưu vào bảng{' '}
              <code translate="no" className="font-mono-code text-[var(--ink-secondary)]">
                shop_settings
              </code>{' '}
              và đồng bộ tức thì với Bot Telegram.
            </p>
          </div>

          <div className="aurora-card space-y-3 p-5">
            <div className="flex items-center justify-between">
              <span className="flex items-center gap-2 text-sm font-bold text-[var(--ink-primary)]">
                <Bot aria-hidden="true" className="h-4 w-4 text-[#7c3aed]" />
                <span>Bot Telegram hỗ trợ</span>
              </span>
              <Badge tone="neutral">telegram-bot/</Badge>
            </div>
            <p className="text-xs leading-relaxed text-[var(--ink-muted)]">
              Chạy trợ lý tự động hỗ trợ khách hàng (FAQ, xem tool, trạng thái live, tạo ảnh VietQR,
              ticket 2 chiều) và duyệt nạp VietQR ngay trên Telegram.
            </p>
            <div className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-canvas)] p-3 font-mono-code text-[11px] text-[var(--accent-primary-text)]">
              <p translate="no">cd telegram-bot</p>
              <p translate="no">npm run build &amp;&amp; npm run start:prod</p>
            </div>
            <p className="text-[11px] text-[var(--ink-muted)]">
              Lệnh Admin nhanh: <code translate="no" className="font-mono-code text-[var(--ink-secondary)]">/admin</code>,{' '}
              <code translate="no" className="font-mono-code text-[var(--ink-secondary)]">/pending</code>,{' '}
              <code translate="no" className="font-mono-code text-[var(--ink-secondary)]">/status</code>,{' '}
              <code translate="no" className="font-mono-code text-[var(--ink-secondary)]">/traloi</code>,{' '}
              <code translate="no" className="font-mono-code text-[var(--ink-secondary)]">/broadcast</code>.
            </p>
          </div>
        </div>
      </form>
    </div>
  );
};
