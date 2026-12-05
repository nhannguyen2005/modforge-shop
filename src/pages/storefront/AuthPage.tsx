import React, { useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { Boxes, ArrowRight, KeyRound, ArrowLeft } from 'lucide-react';
import { useApp } from '../../context/AppContext';
import { useDocumentMeta } from '../../hooks/useDocumentMeta';
import { FormField, SegmentedTabs } from '../../components/ui/Primitives';

export const AuthPage: React.FC = () => {
  const { db, isConfigured, login, register, resetPassword } = useApp();
  const navigate = useNavigate();
  const [searchParams, setSearchParams] = useSearchParams();

  const rawMode = searchParams.get('mode');
  const tab: 'login' | 'register' | 'forgot' =
    rawMode === 'register' ? 'register' : rawMode === 'forgot' ? 'forgot' : 'login';

  const setTab = (next: 'login' | 'register' | 'forgot') => {
    setSearchParams(next === 'login' ? {} : { mode: next }, { replace: true });
    setError(null);
    setInfoMessage(null);
  };

  const [fullName, setFullName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [infoMessage, setInfoMessage] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  useDocumentMeta({
    title: `${
      tab === 'login' ? 'Đăng nhập' : tab === 'register' ? 'Đăng ký' : 'Khôi phục mật khẩu'
    } — ${db.settings.brandName}`,
    noIndex: true,
  });

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setInfoMessage(null);
    setSubmitting(true);

    if (tab === 'forgot') {
      const res = await resetPassword(email);
      setSubmitting(false);
      if (!res.ok) {
        setError(res.message);
        return;
      }
      setInfoMessage('Đã gửi liên kết đặt lại mật khẩu tới email của bạn.');
      return;
    }

    const res =
      tab === 'login' ? await login(email, password) : await register(fullName, email, password);
    setSubmitting(false);
    if (!res.ok) {
      setError(res.message);
      return;
    }

    if (tab === 'register') {
      setInfoMessage(
        'Đăng ký thành công. Nếu dự án bật xác thực email, vui lòng kiểm tra hộp thư trước khi đăng nhập.',
      );
      navigate('/');
      return;
    }

    navigate('/');
  };

  return (
    <div className="mx-auto max-w-md px-4 py-14 sm:px-6">
      <div className="aurora-spotlight p-7">
        <div className="flex items-center gap-3">
          <div
            style={{ background: 'var(--accent-gradient)' }}
            className="flex h-11 w-11 items-center justify-center rounded-xl text-white shadow-sm"
          >
            <Boxes aria-hidden="true" className="h-5 w-5" strokeWidth={2.2} />
          </div>
          <div>
            <h1 translate="no" className="font-display text-xl font-extrabold text-[var(--ink-primary)]">
              {db.settings.brandName}
            </h1>
            <p className="font-mono-code text-xs text-[var(--accent-primary-text)]">
              TÀI KHOẢN KHÁCH HÀNG
            </p>
          </div>
        </div>

        {tab !== 'forgot' ? (
          <div className="mt-6 flex justify-center">
            <SegmentedTabs
              ariaLabel="Chọn đăng nhập hoặc đăng ký"
              activeId={tab}
              onChange={(next) => setTab(next)}
              items={[
                { id: 'login', label: 'Đăng nhập' },
                { id: 'register', label: 'Đăng ký mới' },
              ]}
            />
          </div>
        ) : (
          <div className="mt-6 flex items-center justify-between border-b border-[var(--border-subtle)] pb-3">
            <div className="flex items-center gap-2 text-sm font-bold text-[var(--ink-primary)]">
              <KeyRound aria-hidden="true" className="h-4 w-4 text-[var(--accent-indigo)]" />
              <span>Khôi phục mật khẩu</span>
            </div>
            <button
              type="button"
              onClick={() => setTab('login')}
              className="inline-flex cursor-pointer items-center gap-1 text-xs font-semibold text-[var(--accent-primary-text)] hover:underline"
            >
              <ArrowLeft aria-hidden="true" className="h-3.5 w-3.5" />
              <span>Quay lại</span>
            </button>
          </div>
        )}

        <form onSubmit={handleSubmit} className="mt-5 space-y-4">
          {tab === 'register' ? (
            <FormField label="Họ và tên" required>
              {(props) => (
                <input
                  {...props}
                  name="fullName"
                  type="text"
                  required
                  autoComplete="name"
                  value={fullName}
                  onChange={(e) => setFullName(e.target.value)}
                  placeholder="Nguyễn Văn A…"
                  className="aurora-input h-11 w-full px-3.5 text-sm"
                />
              )}
            </FormField>
          ) : null}

          <FormField label="Địa chỉ Email" required>
            {(props) => (
              <input
                {...props}
                name="email"
                type="email"
                inputMode="email"
                spellCheck={false}
                required
                autoComplete="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="ban@domain.vn"
                className="aurora-input h-11 w-full px-3.5 text-sm"
              />
            )}
          </FormField>

          {tab !== 'forgot' ? (
            <FormField label="Mật khẩu" required>
              {(props) => (
                <input
                  {...props}
                  name="password"
                  type="password"
                  required
                  minLength={6}
                  autoComplete={tab === 'login' ? 'current-password' : 'new-password'}
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="Tối thiểu 6 ký tự…"
                  className="aurora-input h-11 w-full px-3.5 text-sm"
                />
              )}
            </FormField>
          ) : null}

          {tab === 'login' ? (
            <div className="flex justify-end">
              <button
                type="button"
                onClick={() => setTab('forgot')}
                className="cursor-pointer text-xs font-semibold text-[var(--accent-primary-text)] hover:underline"
              >
                Quên mật khẩu?
              </button>
            </div>
          ) : null}

          {error ? (
            <div
              role="alert"
              className="rounded-xl border border-[var(--status-danger-border)] bg-[var(--status-danger-bg)] px-3.5 py-2.5 text-xs font-medium text-[var(--status-danger)]"
            >
              {error}
            </div>
          ) : null}

          {infoMessage ? (
            <div
              role="status"
              className="rounded-xl border border-[var(--status-ok-border)] bg-[var(--status-ok-bg)] px-3.5 py-2.5 text-xs font-medium text-[var(--status-ok)]"
            >
              {infoMessage}
            </div>
          ) : null}

          <button
            type="submit"
            disabled={submitting || !isConfigured}
            className="btn-aurora flex h-12 w-full items-center justify-center gap-2 rounded-xl text-sm font-semibold disabled:opacity-60"
          >
            <span>
              {submitting
                ? tab === 'login'
                  ? 'Đang đăng nhập…'
                  : tab === 'register'
                    ? 'Đang tạo tài khoản…'
                    : 'Đang gửi email…'
                : tab === 'login'
                  ? 'Đăng nhập'
                  : tab === 'register'
                    ? 'Tạo tài khoản'
                    : 'Gửi liên kết đặt lại mật khẩu'}
            </span>
            <ArrowRight aria-hidden="true" className="h-4 w-4" />
          </button>
        </form>
      </div>
    </div>
  );
};
