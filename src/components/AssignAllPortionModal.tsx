import React, { useEffect, useMemo, useState } from 'react';
import { CalendarDays, X } from 'lucide-react';
import { CHAPTERS, getChapterForVerse, getChaptersForVerseRange } from '../data/chapters';
import { useI18n } from '../i18n';
import { TOTAL_VERSES } from '../lib/config';
import { formatDateShort, formatNumber } from '../lib/dates';
import { alfiyaStore } from '../lib/indexedDb';
import type { RecitationType } from '../lib/types';
import { isValidVerseRange } from '../lib/verses';
import { FaslCombobox } from './FaslCombobox';

interface AssignAllPortionModalProps {
  open: boolean;
  defaultDate: string;
  activeStudentCount: number;
  onClose: () => void;
  onAssigned: (info: {
    date: string;
    fromVerse: number;
    toVerse: number;
    assignedCount: number;
  }) => void;
}

export const AssignAllPortionModal: React.FC<AssignAllPortionModalProps> = ({
  open,
  defaultDate,
  activeStudentCount,
  onClose,
  onAssigned,
}) => {
  const { t, lang } = useI18n();

  const [date, setDate] = useState(defaultDate);
  const [fromVerseStr, setFromVerseStr] = useState('113');
  const [toVerseStr, setToVerseStr] = useState('122');
  const [recType, setRecType] = useState<RecitationType>('new');
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (open) {
      setDate(defaultDate);
      setError(null);
    }
  }, [open, defaultDate]);

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open, onClose]);

  const fromNum = Number(fromVerseStr);
  const toNum = Number(toVerseStr);
  const rangeValid = isValidVerseRange(fromNum, toNum);

  const selectedChapterNo = useMemo(() => {
    if (!rangeValid) return null;
    return getChapterForVerse(fromNum)?.no ?? null;
  }, [fromNum, rangeValid]);

  const previewChapters = useMemo(() => {
    if (!rangeValid) return [];
    return getChaptersForVerseRange(fromNum, toNum);
  }, [fromNum, toNum, rangeValid]);

  if (!open) return null;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (saving) return;

    if (!date || !/^\d{4}-\d{2}-\d{2}$/.test(date)) {
      setError(t.dashboard.scheduleValidationError);
      return;
    }
    if (!isValidVerseRange(fromNum, toNum)) {
      setError(t.dashboard.scheduleVerseRangeError);
      return;
    }
    if (activeStudentCount === 0) {
      setError(t.dashboard.assignAllNoStudents);
      return;
    }

    setError(null);
    setSaving(true);
    try {
      const res = await alfiyaStore.assignPortionToAllActiveStudents({
        date,
        fromVerse: fromNum,
        toVerse: toNum,
        type: recType,
      });
      onAssigned({
        date,
        fromVerse: fromNum,
        toVerse: toNum,
        assignedCount: res.assignedCount,
      });
      onClose();
    } catch {
      setError(t.common.error);
    } finally {
      setSaving(false);
    }
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="assign-all-portion-title"
      className="fixed inset-0 z-50 flex items-center justify-center bg-[#16101F]/65 backdrop-blur-xs p-4"
    >
      <div className="w-full max-w-lg rounded-2xl bg-white dark:bg-[#211833] p-6 shadow-2xl border border-[#EFE8F7] dark:border-[#34264F] max-h-[90vh] overflow-y-auto">
        <div className="flex items-start justify-between gap-2">
          <div className="flex items-center gap-2.5">
            <div className="shrink-0 w-9 h-9 rounded-xl bg-[#EFE8F7] dark:bg-[#2E2147] flex items-center justify-center text-[#6B4A8E] dark:text-[#B79ADB]">
              <CalendarDays className="w-5 h-5" />
            </div>
            <div>
              <h3
                id="assign-all-portion-title"
                className="font-display text-2xl font-semibold text-[#2D1146] dark:text-[#EDE7F6]"
              >
                {t.dashboard.assignAllTitle}
              </h3>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label={t.common.close}
            className="min-w-[44px] min-h-[44px] -mt-2 -mr-2 flex items-center justify-center rounded-xl text-[#6B4A8E] dark:text-[#B79ADB] hover:bg-[#EFE8F7] dark:hover:bg-[#2E2147] cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <p className="mt-2 text-sm text-[#4B3663] dark:text-[#CFC3E3]">
          {t.dashboard.assignAllSubtitle.replace(
            '{count}',
            formatNumber(activeStudentCount, lang),
          )}
        </p>

        <form onSubmit={handleSubmit} className="mt-5 space-y-4">
          {/* Date + Type */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label
                htmlFor="assign-all-date"
                className="block text-xs font-medium text-[#6B4A8E] dark:text-[#B79ADB] mb-1.5"
              >
                {t.dashboard.selectDateLabel}
              </label>
              <input
                id="assign-all-date"
                type="date"
                required
                value={date}
                onChange={(e) => {
                  setDate(e.target.value);
                  if (error) setError(null);
                }}
                className="w-full min-h-[44px] px-3.5 rounded-xl border border-[#D9CBEB] dark:border-[#3E2E5E] bg-[#F8F6F1] dark:bg-[#16101F] text-sm text-[#2D1146] dark:text-[#EDE7F6] tabular-nums focus:border-[#6B4A8E] focus:outline-none"
              />
            </div>

            <div>
              <span className="block text-xs font-medium text-[#6B4A8E] dark:text-[#B79ADB] mb-1.5">
                {t.dashboard.assignAllTypeLabel}
              </span>
              <div className="inline-flex w-full items-center p-1 rounded-xl bg-[#EFE8F7] dark:bg-[#2A1F40] border border-[#E2D6F2] dark:border-[#3B2C59]">
                {(['new', 'revision'] as const).map((tp) => (
                  <button
                    key={tp}
                    type="button"
                    onClick={() => setRecType(tp)}
                    className={`flex-1 min-h-[36px] px-3 rounded-lg text-xs font-medium transition cursor-pointer ${
                      recType === tp
                        ? 'bg-white dark:bg-[#211833] text-[#2D1146] dark:text-[#EDE7F6] shadow-xs'
                        : 'text-[#6B4A8E] dark:text-[#B79ADB]'
                    }`}
                  >
                    {tp === 'new' ? t.dashboard.typeNew : t.dashboard.typeRevision}
                  </button>
                ))}
              </div>
            </div>
          </div>

          {/* Chapter quick picker */}
          <div>
            <span className="block text-xs font-medium text-[#6B4A8E] dark:text-[#B79ADB] mb-1.5">
              {t.review.chapterLabel}
            </span>
            <FaslCombobox
              value={selectedChapterNo}
              chapters={CHAPTERS}
              onChange={(ch) => {
                if (ch) {
                  setFromVerseStr(String(ch.fromVerse));
                  setToVerseStr(String(ch.toVerse));
                  if (error) setError(null);
                }
              }}
            />
          </div>

          {/* Verse Range Inputs */}
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label
                htmlFor="assign-all-from"
                className="block text-xs font-medium text-[#6B4A8E] dark:text-[#B79ADB] mb-1.5"
              >
                {t.review.fromVerse}
              </label>
              <input
                id="assign-all-from"
                type="number"
                min={1}
                max={TOTAL_VERSES}
                required
                value={fromVerseStr}
                onChange={(e) => {
                  setFromVerseStr(e.target.value);
                  if (error) setError(null);
                }}
                className="w-full min-h-[44px] px-3.5 rounded-xl border border-[#D9CBEB] dark:border-[#3E2E5E] bg-[#F8F6F1] dark:bg-[#16101F] text-sm tabular-nums text-[#2D1146] dark:text-[#EDE7F6] focus:border-[#6B4A8E] focus:outline-none"
              />
            </div>

            <div>
              <label
                htmlFor="assign-all-to"
                className="block text-xs font-medium text-[#6B4A8E] dark:text-[#B79ADB] mb-1.5"
              >
                {t.review.toVerse}
              </label>
              <input
                id="assign-all-to"
                type="number"
                min={1}
                max={TOTAL_VERSES}
                required
                value={toVerseStr}
                onChange={(e) => {
                  setToVerseStr(e.target.value);
                  if (error) setError(null);
                }}
                className="w-full min-h-[44px] px-3.5 rounded-xl border border-[#D9CBEB] dark:border-[#3E2E5E] bg-[#F8F6F1] dark:bg-[#16101F] text-sm tabular-nums text-[#2D1146] dark:text-[#EDE7F6] focus:border-[#6B4A8E] focus:outline-none"
              />
            </div>
          </div>

          {/* Live Summary Preview */}
          {rangeValid && date && (
            <div className="rounded-xl bg-[#EFE8F7]/70 dark:bg-[#16101F] border border-[#E2D6F2] dark:border-[#34264F] px-4 py-3 flex flex-wrap items-center justify-between gap-2">
              <div className="text-xs text-[#6B4A8E] dark:text-[#B79ADB] tabular-nums">
                <span className="font-semibold text-[#2D1146] dark:text-[#EDE7F6]">
                  {formatDateShort(date, lang)}
                </span>
                {' · '}
                {t.dashboard.versesLabel}{' '}
                <strong className="text-[#2D1146] dark:text-[#EDE7F6]">
                  {formatNumber(fromNum, lang)}–{formatNumber(toNum, lang)}
                </strong>
              </div>
              {previewChapters.length > 0 && (
                <div
                  lang="ar"
                  dir="rtl"
                  className="font-arabic text-base text-[#2D1146] dark:text-[#EDE7F6]"
                >
                  {previewChapters.map((c) => c.titleVocalized).join(' ، ')}
                </div>
              )}
            </div>
          )}

          {error && (
            <div
              role="alert"
              className="rounded-xl bg-red-50 dark:bg-red-950/40 border border-red-200 dark:border-red-900/60 px-3.5 py-2.5 text-sm text-red-700 dark:text-red-300"
            >
              {error}
            </div>
          )}

          <div className="pt-1 flex items-center justify-end gap-3">
            <button
              type="button"
              onClick={onClose}
              className="min-h-[44px] px-5 rounded-2xl border border-[#D9CBEB] dark:border-[#3E2E5E] text-sm font-medium text-[#2D1146] dark:text-[#EDE7F6] hover:bg-[#EFE8F7] dark:hover:bg-[#2E2147] transition cursor-pointer whitespace-nowrap"
            >
              {t.common.cancel}
            </button>
            <button
              type="submit"
              disabled={saving}
              className="min-h-[44px] px-5 rounded-2xl bg-[#6B4A8E] hover:bg-[#5A3B7A] disabled:opacity-50 text-white text-sm font-medium transition cursor-pointer whitespace-nowrap"
            >
              {t.dashboard.assignAllConfirm}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
