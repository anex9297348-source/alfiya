import React, { useEffect, useState } from 'react';
import { AlertCircle, Eye, EyeOff, Lock, ShieldAlert, X } from 'lucide-react';
import { useI18n } from '../i18n';
import { verifyUnlockCodeOnServer } from '../lib/recitationLock';

interface LockWarningDialogProps {
  open: boolean;
  actionLabel: string;
  message?: string;
  onYes: () => void;
  onCancel: () => void;
}

export const LockWarningDialog: React.FC<LockWarningDialogProps> = ({
  open,
  actionLabel,
  message,
  onYes,
  onCancel,
}) => {
  const { t } = useI18n();

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onCancel();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open, onCancel]);

  if (!open) return null;

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="lock-warning-title"
      className="fixed inset-0 z-50 flex items-center justify-center bg-[#16101F]/65 backdrop-blur-xs p-4"
    >
      <div className="w-full max-w-sm rounded-2xl bg-white dark:bg-[#211833] p-6 shadow-2xl border border-[#EFE8F7] dark:border-[#34264F]">
        <div className="flex items-start gap-3">
          <div className="shrink-0 w-10 h-10 rounded-xl bg-amber-100 dark:bg-amber-900/40 flex items-center justify-center text-amber-700 dark:text-amber-300">
            <ShieldAlert className="w-5 h-5" />
          </div>
          <div className="flex-1 min-w-0">
            <h3
              id="lock-warning-title"
              className="font-display text-2xl font-semibold text-[#2D1146] dark:text-[#EDE7F6]"
            >
              {t.dashboard.confirmSaveResultTitle}
            </h3>
            <p className="mt-1 text-sm font-medium text-[#6B4A8E] dark:text-[#B79ADB]">
              {actionLabel}
            </p>
            <p className="mt-2 text-sm leading-relaxed text-[#4B3663] dark:text-[#CFC3E3]">
              {message ?? t.dashboard.confirmSaveResultMessage}
            </p>
          </div>
        </div>

        <div className="mt-6 flex items-center justify-end gap-3">
          <button
            type="button"
            onClick={onCancel}
            className="min-h-[44px] px-5 rounded-2xl border border-[#D9CBEB] dark:border-[#3E2E5E] text-sm font-medium text-[#2D1146] dark:text-[#EDE7F6] hover:bg-[#EFE8F7] dark:hover:bg-[#2E2147] transition cursor-pointer whitespace-nowrap"
          >
            {t.dashboard.cancel}
          </button>
          <button
            type="button"
            onClick={onYes}
            className="min-h-[44px] px-5 rounded-2xl bg-[#6B4A8E] hover:bg-[#5A3B7A] text-white text-sm font-medium transition cursor-pointer whitespace-nowrap"
          >
            {t.dashboard.yes}
          </button>
        </div>
      </div>
    </div>
  );
};

interface UnlockCodeDialogProps {
  open: boolean;
  sessionToken: string | null;
  onUnlocked: () => void;
  onCancel: () => void;
}

export const UnlockCodeDialog: React.FC<UnlockCodeDialogProps> = ({
  open,
  sessionToken,
  onUnlocked,
  onCancel,
}) => {
  const { t } = useI18n();
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [verifying, setVerifying] = useState(false);

  useEffect(() => {
    if (!open) {
      setPassword('');
      setShowPassword(false);
      setError(null);
      setVerifying(false);
    }
  }, [open]);

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onCancel();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open, onCancel]);

  if (!open) return null;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    if (!password.trim()) {
      setError(t.auth.emptyPassword);
      return;
    }
    setVerifying(true);
    try {
      const result = await verifyUnlockCodeOnServer(password, sessionToken);
      if (result.ok) {
        setPassword('');
        setShowPassword(false);
        onUnlocked();
      } else {
        setError(result.error || t.common.error);
      }
    } finally {
      setVerifying(false);
    }
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="unlock-dialog-title"
      className="fixed inset-0 z-50 flex items-center justify-center bg-[#16101F]/65 backdrop-blur-xs p-4"
    >
      <div className="w-full max-w-sm rounded-2xl bg-white dark:bg-[#211833] p-6 shadow-2xl border border-[#EFE8F7] dark:border-[#34264F]">
        <div className="flex items-start justify-between gap-2">
          <div className="flex items-center gap-2.5">
            <div className="w-9 h-9 rounded-xl bg-[#EFE8F7] dark:bg-[#2E2147] flex items-center justify-center text-[#6B4A8E] dark:text-[#B79ADB]">
              <Lock className="w-4 h-4" />
            </div>
            <h3
              id="unlock-dialog-title"
              className="font-display text-2xl font-semibold text-[#2D1146] dark:text-[#EDE7F6]"
            >
              {t.dashboard.unlockTitle}
            </h3>
          </div>
          <button
            type="button"
            onClick={onCancel}
            aria-label={t.common.close}
            className="min-w-[44px] min-h-[44px] -mt-2 -mr-2 flex items-center justify-center rounded-xl text-[#6B4A8E] dark:text-[#B79ADB] hover:bg-[#EFE8F7] dark:hover:bg-[#2E2147] cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <p className="mt-2 text-sm text-[#4B3663] dark:text-[#CFC3E3]">
          {t.dashboard.unlockMessage}
        </p>

        <form onSubmit={handleSubmit} className="mt-5 space-y-4" noValidate>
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
              placeholder={t.dashboard.unlockCodePlaceholder}
              aria-label={t.dashboard.unlockCodePlaceholder}
              className="w-full min-h-[48px] rounded-2xl border border-[#D9CBEB] dark:border-[#3E2E5E] bg-[#F8F6F1] dark:bg-[#16101F] pl-10 pr-12 text-base text-[#2D1146] dark:text-[#EDE7F6] placeholder:text-[#6B4A8E]/55 dark:placeholder:text-[#B79ADB]/50 focus:border-[#6B4A8E] dark:focus:border-[#B79ADB] focus:outline-none transition-colors"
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
            <div
              role="alert"
              className="rounded-xl bg-red-50 dark:bg-red-950/40 border border-red-200 dark:border-red-900/60 px-3.5 py-2.5 text-sm text-red-700 dark:text-red-300"
            >
              {error}
            </div>
          )}

          <div className="flex items-center justify-end gap-3">
            <button
              type="button"
              onClick={onCancel}
              className="min-h-[44px] px-4 rounded-2xl border border-[#D9CBEB] dark:border-[#3E2E5E] text-sm font-medium text-[#2D1146] dark:text-[#EDE7F6] hover:bg-[#EFE8F7] dark:hover:bg-[#2E2147] transition cursor-pointer whitespace-nowrap"
            >
              {t.dashboard.cancel}
            </button>
            <button
              type="submit"
              disabled={verifying || password.trim().length === 0}
              className="min-h-[44px] px-5 rounded-2xl bg-[#6B4A8E] hover:bg-[#5A3B7A] disabled:opacity-50 text-white text-sm font-medium transition cursor-pointer whitespace-nowrap"
            >
              {verifying ? t.dashboard.verifying : t.dashboard.unlockConfirm}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};

interface NeedsCorrectionDialogProps {
  open: boolean;
  initialRemarks: string;
  saving?: boolean;
  onSave: (remarks: string) => void;
  onCancel: () => void;
}

export const NeedsCorrectionDialog: React.FC<NeedsCorrectionDialogProps> = ({
  open,
  initialRemarks,
  saving = false,
  onSave,
  onCancel,
}) => {
  const { t } = useI18n();
  const [remarks, setRemarks] = useState(initialRemarks);

  useEffect(() => {
    if (open) {
      setRemarks(initialRemarks);
    }
  }, [open, initialRemarks]);

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onCancel();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open, onCancel]);

  if (!open) return null;

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (saving) return;
    onSave(remarks.trim());
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="needs-correction-board-title"
      className="fixed inset-0 z-50 flex items-center justify-center bg-[#16101F]/65 backdrop-blur-xs p-4"
    >
      <div className="w-full max-w-md rounded-2xl bg-white dark:bg-[#211833] p-6 shadow-2xl border border-[#EFE8F7] dark:border-[#34264F]">
        <div className="flex items-start justify-between gap-2">
          <div className="flex items-center gap-2.5">
            <div className="shrink-0 w-9 h-9 rounded-xl bg-amber-100 dark:bg-amber-900/40 flex items-center justify-center text-amber-700 dark:text-amber-300">
              <AlertCircle className="w-5 h-5" />
            </div>
            <h3
              id="needs-correction-board-title"
              className="font-display text-2xl font-semibold text-[#2D1146] dark:text-[#EDE7F6]"
            >
              {t.review.needsCorrectionBoardTitle}
            </h3>
          </div>
          <button
            type="button"
            onClick={onCancel}
            aria-label={t.common.close}
            className="min-w-[44px] min-h-[44px] -mt-2 -mr-2 flex items-center justify-center rounded-xl text-[#6B4A8E] dark:text-[#B79ADB] hover:bg-[#EFE8F7] dark:hover:bg-[#2E2147] cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <p className="mt-2 text-sm leading-relaxed text-[#4B3663] dark:text-[#CFC3E3]">
          {t.review.needsCorrectionBoardSubtitle}
        </p>

        <form onSubmit={handleSubmit} className="mt-4 space-y-4">
          <div>
            <label
              htmlFor="needs-correction-remarks"
              className="block text-xs font-medium text-[#6B4A8E] dark:text-[#B79ADB] mb-1.5"
            >
              {t.review.needsCorrectionRemarksLabel}
            </label>
            <textarea
              id="needs-correction-remarks"
              rows={4}
              autoFocus
              value={remarks}
              onChange={(e) => setRemarks(e.target.value)}
              placeholder={t.review.needsCorrectionRemarksPlaceholder}
              className="w-full rounded-2xl border border-[#D9CBEB] dark:border-[#3E2E5E] bg-[#F8F6F1] dark:bg-[#16101F] px-3.5 py-3 text-sm text-[#2D1146] dark:text-[#EDE7F6] placeholder:text-[#6B4A8E]/60 dark:placeholder:text-[#B79ADB]/50 focus:border-amber-600 focus:outline-none resize-y"
            />
          </div>

          <div className="flex items-center justify-end gap-3">
            <button
              type="button"
              onClick={onCancel}
              className="min-h-[44px] px-5 rounded-2xl border border-[#D9CBEB] dark:border-[#3E2E5E] text-sm font-medium text-[#2D1146] dark:text-[#EDE7F6] hover:bg-[#EFE8F7] dark:hover:bg-[#2E2147] transition cursor-pointer whitespace-nowrap"
            >
              {t.dashboard.cancel}
            </button>
            <button
              type="submit"
              disabled={saving}
              className="min-h-[44px] px-5 rounded-2xl bg-amber-600 hover:bg-amber-700 disabled:opacity-50 text-white text-sm font-medium transition cursor-pointer whitespace-nowrap"
            >
              {t.review.needsCorrectionSave}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
