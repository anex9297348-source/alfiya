import React, { useState } from 'react';
import { Eye, EyeOff, Lock } from 'lucide-react';
import { useI18n } from '../i18n';
import { verifyPin } from '../lib/pinLock';
import { verifyUnlockCodeOnServer } from '../lib/recitationLock';
import type { PinLockConfig } from '../lib/types';
import { AlfiyaMark } from './AlfiyaLogo';

interface PinLockGateProps {
  config: PinLockConfig;
  sessionToken: string | null;
  onUnlocked: () => void;
  onSignOut?: () => void;
}

export const PinLockGate: React.FC<PinLockGateProps> = ({
  config,
  sessionToken,
  onUnlocked,
  onSignOut,
}) => {
  const { t } = useI18n();
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [checking, setChecking] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    if (!password.trim()) {
      setError(t.auth.emptyPassword);
      return;
    }
    setChecking(true);
    try {
      const serverRes = await verifyUnlockCodeOnServer(password, sessionToken);
      if (serverRes.ok) {
        setPassword('');
        onUnlocked();
        return;
      }
      // Fallback to local salted hash when offline
      if (config.salt && config.hash && serverRes.error?.toLowerCase().includes('offline')) {
        const localOk = await verifyPin(password, config.salt, config.hash);
        if (localOk) {
          setPassword('');
          onUnlocked();
          return;
        }
      }
      setError(serverRes.error || t.auth.wrongPin);
    } finally {
      setChecking(false);
    }
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="pin-lock-heading"
      className="fixed inset-0 z-50 flex items-center justify-center bg-[#2D1146]/90 backdrop-blur-md p-4"
    >
      <div className="w-full max-w-sm rounded-2xl bg-white dark:bg-[#211833] p-7 shadow-2xl border border-[#EFE8F7] dark:border-[#34264F]">
        <div className="flex flex-col items-center text-center">
          <AlfiyaMark className="w-12 h-12" variant="plum" />
          <h2
            id="pin-lock-heading"
            className="font-display mt-3 text-3xl font-semibold text-[#2D1146] dark:text-[#EDE7F6]"
          >
            {t.auth.pinLockTitle}
          </h2>
          <p className="mt-1 text-sm text-[#6B4A8E] dark:text-[#B79ADB]">
            {t.auth.pinLockSubtitle}
          </p>
        </div>

        <form onSubmit={handleSubmit} className="mt-6 space-y-4" noValidate>
          <div className="relative">
            <span className="pointer-events-none absolute inset-y-0 left-0 flex items-center pl-3.5 text-[#6B4A8E] dark:text-[#B79ADB]">
              <Lock className="w-4 h-4" />
            </span>
            <input
              type={showPassword ? 'text' : 'password'}
              autoComplete="current-password"
              autoFocus
              value={password}
              onChange={(e) => {
                setPassword(e.target.value);
                if (error) setError(null);
              }}
              placeholder={t.auth.passwordPlaceholder}
              aria-label={t.auth.passwordPlaceholder}
              className="w-full min-h-[48px] rounded-2xl border border-[#D9CBEB] dark:border-[#3E2E5E] bg-[#F8F6F1] dark:bg-[#16101F] pl-10 pr-12 text-base text-[#2D1146] dark:text-[#EDE7F6] placeholder:text-[#6B4A8E]/55 dark:placeholder:text-[#B79ADB]/50 focus:border-[#6B4A8E] focus:outline-none"
            />
            <button
              type="button"
              onClick={() => setShowPassword((prev) => !prev)}
              aria-label={showPassword ? 'Hide password' : 'Show password'}
              className="absolute inset-y-0 right-1 flex items-center justify-center min-w-[44px] min-h-[44px] text-[#6B4A8E] dark:text-[#B79ADB] hover:text-[#2D1146] dark:hover:text-[#EDE7F6] cursor-pointer"
            >
              {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
            </button>
          </div>

          {error && (
            <p role="alert" className="text-sm text-red-600 dark:text-red-300 text-center">
              {error}
            </p>
          )}

          <button
            type="submit"
            disabled={checking || password.trim().length === 0}
            className="w-full min-h-[44px] rounded-2xl bg-[#6B4A8E] hover:bg-[#5A3B7A] disabled:opacity-50 text-white font-medium text-sm transition cursor-pointer"
          >
            {t.auth.unlock}
          </button>

          {onSignOut && (
            <button
              type="button"
              onClick={onSignOut}
              className="w-full min-h-[44px] rounded-2xl text-sm font-medium text-[#6B4A8E] dark:text-[#B79ADB] hover:bg-[#EFE8F7] dark:hover:bg-[#2E2147] transition cursor-pointer"
            >
              {t.auth.signOut}
            </button>
          )}
        </form>
      </div>
    </div>
  );
};
