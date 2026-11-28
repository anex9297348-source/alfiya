import React, { useEffect, useState } from 'react';
import { X } from 'lucide-react';
import { useI18n } from '../i18n';

interface ConfirmDialogProps {
  open: boolean;
  title: string;
  description: string;
  confirmLabel?: string;
  cancelLabel?: string;
  destructive?: boolean;
  requiredMatchText?: string;
  requiredMatchPlaceholder?: string;
  onConfirm: () => void;
  onCancel: () => void;
}

export const ConfirmDialog: React.FC<ConfirmDialogProps> = ({
  open,
  title,
  description,
  confirmLabel,
  cancelLabel,
  destructive = false,
  requiredMatchText,
  requiredMatchPlaceholder,
  onConfirm,
  onCancel,
}) => {
  const { t } = useI18n();
  const [typedText, setTypedText] = useState('');

  useEffect(() => {
    if (!open) setTypedText('');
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

  const canConfirm = requiredMatchText
    ? typedText.trim() === requiredMatchText.trim()
    : true;

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="confirm-dialog-title"
      className="fixed inset-0 z-50 flex items-center justify-center bg-[#16101F]/65 backdrop-blur-xs p-4"
    >
      <div className="w-full max-w-md rounded-2xl bg-white dark:bg-[#211833] p-6 shadow-2xl border border-[#EFE8F7] dark:border-[#34264F]">
        <div className="flex items-start justify-between gap-3">
          <h3
            id="confirm-dialog-title"
            className="font-display text-2xl font-semibold text-[#2D1146] dark:text-[#EDE7F6]"
          >
            {title}
          </h3>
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
          {description}
        </p>

        {requiredMatchText && (
          <div className="mt-4">
            <p className="text-xs font-medium text-[#6B4A8E] dark:text-[#B79ADB] mb-1.5">
              {requiredMatchText}
            </p>
            <input
              type="text"
              value={typedText}
              onChange={(e) => setTypedText(e.target.value)}
              placeholder={requiredMatchPlaceholder || requiredMatchText}
              aria-label={requiredMatchPlaceholder || requiredMatchText}
              className="w-full min-h-[44px] rounded-xl border border-[#D9CBEB] dark:border-[#3E2E5E] bg-[#F8F6F1] dark:bg-[#16101F] px-3.5 text-sm text-[#2D1146] dark:text-[#EDE7F6] focus:border-[#6B4A8E] focus:outline-none"
            />
          </div>
        )}

        <div className="mt-6 flex items-center justify-end gap-3">
          <button
            type="button"
            onClick={onCancel}
            className="min-h-[44px] px-5 rounded-2xl border border-[#D9CBEB] dark:border-[#3E2E5E] text-sm font-medium text-[#2D1146] dark:text-[#EDE7F6] hover:bg-[#EFE8F7] dark:hover:bg-[#2E2147] transition cursor-pointer whitespace-nowrap"
          >
            {cancelLabel || t.common.cancel}
          </button>
          <button
            type="button"
            disabled={!canConfirm}
            onClick={onConfirm}
            className={`min-h-[44px] px-5 rounded-2xl text-sm font-medium text-white transition disabled:opacity-45 cursor-pointer whitespace-nowrap ${
              destructive
                ? 'bg-red-600 hover:bg-red-700'
                : 'bg-[#6B4A8E] hover:bg-[#5A3B7A]'
            }`}
          >
            {confirmLabel || t.common.confirm}
          </button>
        </div>
      </div>
    </div>
  );
};
