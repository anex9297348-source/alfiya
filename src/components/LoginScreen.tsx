import React, { useState } from 'react';
import { Eye, EyeOff, Lock } from 'lucide-react';
import { useI18n } from '../i18n';
import { AlfiyaFullLogo } from './AlfiyaLogo';

interface LoginScreenProps {
  onAuthenticated: (token: string, expiresAt: number) => void;
}

export const LoginScreen: React.FC<LoginScreenProps> = ({ onAuthenticated }) => {
  const { t } = useI18n();
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    if (!password.trim()) {
      setError(t.auth.emptyPassword);
      return;
    }

    setSubmitting(true);
    try {
      const res = await fetch('/api/login', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ password }),
      });
      const data = (await res.json().catch(() => ({}))) as {
        token?: string;
        expiresAt?: number;
        error?: string;
      };
      if (res.ok && data.token && data.expiresAt) {
        setPassword('');
        onAuthenticated(data.token, data.expiresAt);
      } else {
        setError(data.error || t.common.error);
      }
    } catch {
      setError(t.auth.networkError);
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <main className="min-h-screen w-full flex items-center justify-center px-4 py-10 bg-[#F8F6F1] dark:bg-[#16101F] transition-colors">
      <div className="w-full max-w-md rounded-2xl bg-white dark:bg-[#211833] p-8 sm:p-10 shadow-xl shadow-[#2D1146]/8 border border-[#EFE8F7] dark:border-[#34264F]">
        <AlfiyaFullLogo />

        <form onSubmit={handleSubmit} className="mt-8 space-y-5" noValidate>
          <div>
            <label
              htmlFor="teacher-password"
              className="block text-sm font-medium text-[#2D1146] dark:text-[#EDE7F6] mb-2"
            >
              {t.auth.passwordLabel}
            </label>
            <div className="relative">
              <span className="pointer-events-none absolute inset-y-0 left-0 flex items-center pl-3.5 text-[#6B4A8E] dark:text-[#B79ADB]">
                <Lock className="w-4 h-4" />
              </span>
              <input
                id="teacher-password"
                type={showPassword ? 'text' : 'password'}
                autoComplete="current-password"
                autoFocus
                value={password}
                onChange={(e) => {
                  setPassword(e.target.value);
                  if (error) setError(null);
                }}
                placeholder={t.auth.passwordPlaceholder}
                className="w-full min-h-[48px] rounded-2xl border border-[#D9CBEB] dark:border-[#3E2E5E] bg-[#F8F6F1] dark:bg-[#16101F] pl-10 pr-12 text-base text-[#2D1146] dark:text-[#EDE7F6] placeholder:text-[#6B4A8E]/55 dark:placeholder:text-[#B79ADB]/50 focus:border-[#6B4A8E] dark:focus:border-[#B79ADB] focus:outline-none transition-colors"
              />
              <button
                type="button"
                onClick={() => setShowPassword((prev) => !prev)}
                aria-label={showPassword ? 'Hide password' : 'Show password'}
                className="absolute inset-y-0 right-1 flex items-center justify-center min-w-[44px] min-h-[44px] text-[#6B4A8E] dark:text-[#B79ADB] hover:text-[#2D1146] dark:hover:text-[#EDE7F6]"
              >
                {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
              </button>
            </div>
          </div>

          {error && (
            <div
              role="alert"
              className="rounded-xl bg-red-50 dark:bg-red-950/40 border border-red-200 dark:border-red-900/60 px-4 py-3 text-sm text-red-700 dark:text-red-300"
            >
              {error}
            </div>
          )}

          <button
            type="submit"
            disabled={submitting}
            className="w-full min-h-[48px] rounded-2xl bg-[#6B4A8E] hover:bg-[#5A3B7A] active:scale-[0.99] disabled:opacity-60 text-white font-medium text-base shadow-md shadow-[#6B4A8E]/20 transition cursor-pointer"
          >
            {submitting ? t.auth.signingIn : t.auth.signIn}
          </button>
        </form>
      </div>
    </main>
  );
};
