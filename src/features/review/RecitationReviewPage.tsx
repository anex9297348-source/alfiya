import React, { useEffect, useMemo, useState } from 'react';
import {
  AlertCircle,
  BookOpen,
  CheckCircle2,
  Trash2,
} from 'lucide-react';
import { ConfirmDialog } from '../../components/ConfirmDialog';
import { NeedsCorrectionDialog } from '../../components/RecitationLockDialogs';
import {
  CHAPTERS,
  getChapterForVerse,
  getChapterPdfPage,
  getChaptersForVerseRange,
} from '../../data/chapters';
import { useI18n } from '../../i18n';
import { TOTAL_VERSES } from '../../lib/config';
import { formatNumber } from '../../lib/dates';
import { alfiyaStore, createEntityId } from '../../lib/indexedDb';
import { getStudentNextRecitation, sortStudentsByRollNo } from '../../lib/stats';
import type {
  Recitation,
  RecitationResult,
  RecitationType,
  Student,
} from '../../lib/types';
import { isValidVerseRange } from '../../lib/verses';

interface RecitationReviewPageProps {
  students: Student[];
  recitations: Recitation[];
  selectedStudentId: string;
  initialRecitationId?: string;
  todayDate: string;
  sessionToken: string | null;
  onSelectStudent: (studentId: string) => void;
  onOpenInBook: (pdfPage: number) => void;
  onToast: (text: string, opts?: { variant?: 'default' | 'error' }) => void;
}

export const RecitationReviewPage: React.FC<RecitationReviewPageProps> = ({
  students,
  recitations,
  selectedStudentId,
  initialRecitationId,
  todayDate,
  sessionToken,
  onSelectStudent,
  onOpenInBook,
  onToast,
}) => {
  const { t, lang } = useI18n();

  const activeStudents = useMemo(
    () => sortStudentsByRollNo(students.filter((s) => s.status === 'active')),
    [students],
  );

  const [pinnedRecitationId, setPinnedRecitationId] = useState<string | null>(null);

  useEffect(() => {
    setPinnedRecitationId(null);
  }, [selectedStudentId, initialRecitationId]);

  // Pick the recitation to review for this student
  const activeRecitation = useMemo(() => {
    if (initialRecitationId) {
      const explicit = recitations.find(
        (r) => r.id === initialRecitationId && r.studentId === selectedStudentId,
      );
      if (explicit) return explicit;
    }
    if (pinnedRecitationId) {
      const pinned = recitations.find(
        (r) => r.id === pinnedRecitationId && r.studentId === selectedStudentId,
      );
      if (pinned) return pinned;
    }
    const todayRecs = recitations
      .filter((r) => r.studentId === selectedStudentId && r.date === todayDate)
      .sort((a, b) => b.updatedAt.localeCompare(a.updatedAt));
    if (todayRecs.length > 0) return todayRecs[0];
    return getStudentNextRecitation(selectedStudentId, recitations, todayDate);
  }, [initialRecitationId, pinnedRecitationId, recitations, selectedStudentId, todayDate]);

  const [fromVerse, setFromVerse] = useState(113);
  const [toVerse, setToVerse] = useState(122);
  const [recType, setRecType] = useState<RecitationType>('new');
  const [result, setResult] = useState<RecitationResult>('approved');

  const [needsCorrectionOpen, setNeedsCorrectionOpen] = useState(false);
  const [deleteDataOpen, setDeleteDataOpen] = useState(false);
  const [saving, setSaving] = useState(false);

  // Hydrate fields when student or active recitation changes
  useEffect(() => {
    setNeedsCorrectionOpen(false);

    if (activeRecitation) {
      setFromVerse(activeRecitation.fromVerse);
      setToVerse(activeRecitation.toVerse);
      setRecType(activeRecitation.type);
      setResult(
        activeRecitation.result === 'pending' || activeRecitation.result === 'not_recited'
          ? 'approved'
          : activeRecitation.result,
      );
    } else {
      // Suggest continuing from student's last approved recitation, or Chapter 8 (113..122)
      const stuRecs = recitations
        .filter((r) => r.studentId === selectedStudentId && r.result === 'approved')
        .sort((a, b) => b.toVerse - a.toVerse);
      const start = stuRecs.length > 0 ? Math.min(TOTAL_VERSES, stuRecs[0].toVerse + 1) : 113;
      const end = Math.min(TOTAL_VERSES, start + 9);
      setFromVerse(start);
      setToVerse(end);
      setRecType('new');
      setResult('approved');
    }
  }, [activeRecitation, selectedStudentId, todayDate, recitations]);

  const rangeChapters = useMemo(
    () => getChaptersForVerseRange(fromVerse, toVerse),
    [fromVerse, toVerse],
  );

  const firstChapter = useMemo(
    () => getChapterForVerse(fromVerse) ?? CHAPTERS[1],
    [fromVerse],
  );

  const handleSave = async (
    advanceToNextStudent: boolean,
    overrideResult?: RecitationResult,
    options?: { remarksOverride?: string },
  ) => {
    const effectiveResult = overrideResult ?? result;

    if (!isValidVerseRange(fromVerse, toVerse)) {
      onToast(t.review.rangeError, { variant: 'error' });
      return;
    }

    setSaving(true);
    try {
      const nowIso = new Date().toISOString();
      const base: Recitation = activeRecitation
        ? { ...activeRecitation }
        : {
            id: createEntityId('rec'),
            studentId: selectedStudentId,
            date: todayDate,
            fromVerse,
            toVerse,
            type: recType,
            result: 'pending',
            locked: false,
            remarks: '',
            mistakeVerses: [],
            audioBlobKey: null,
            audioDurationSec: null,
            createdAt: nowIso,
            updatedAt: nowIso,
          };

      const wasAlreadyApproved = activeRecitation?.result === 'approved';
      const toSave: Recitation = {
        ...base,
        fromVerse,
        toVerse,
        type: recType,
        result: effectiveResult,
        locked: false,
        remarks:
          options?.remarksOverride !== undefined
            ? options.remarksOverride
            : (activeRecitation?.remarks ?? ''),
        mistakeVerses: activeRecitation?.mistakeVerses ?? [],
        audioBlobKey: activeRecitation?.audioBlobKey ?? null,
        audioDurationSec: activeRecitation?.audioDurationSec ?? null,
      };

      await alfiyaStore.saveRecitation(toSave, {
        applyRevisionLogic: effectiveResult === 'approved' && !wasAlreadyApproved,
        nextSchedule: null,
      });

      setPinnedRecitationId(toSave.id);
      onToast(
        effectiveResult === 'needs_correction'
          ? t.review.savedNeedsCorrectionToast
          : t.review.savedToast,
      );

      if (advanceToNextStudent && activeStudents.length > 1) {
        const idx = activeStudents.findIndex((s) => s.id === selectedStudentId);
        const nextIdx = idx >= 0 ? (idx + 1) % activeStudents.length : 0;
        onSelectStudent(activeStudents[nextIdx].id);
      }
    } catch {
      onToast(t.common.error, { variant: 'error' });
    } finally {
      setSaving(false);
    }
  };

  const handleResultButtonClick = (
    target: 'approved' | 'needs_correction',
  ) => {
    if (target === 'needs_correction') {
      setNeedsCorrectionOpen(true);
      return;
    }
    setResult(target);
    void handleSave(false, target);
  };

  return (
    <div className="space-y-4">
      {/* 1. Assigned Verses */}
      <section className="rounded-2xl bg-white dark:bg-[#211833] border border-[#E7DCF3] dark:border-[#34264F] p-5 shadow-xs space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h3 className="font-display text-xl font-semibold text-[#2D1146] dark:text-[#EDE7F6]">
            {t.review.section2}
          </h3>
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => onOpenInBook(getChapterPdfPage(firstChapter))}
              className="min-h-[42px] px-4 rounded-xl bg-[#6B4A8E] hover:bg-[#5A3B7A] text-white text-xs font-medium flex items-center gap-2 cursor-pointer whitespace-nowrap"
            >
              <BookOpen className="w-4 h-4" />
              {t.review.openInBook}
            </button>
            <button
              type="button"
              disabled={saving}
              onClick={() => setDeleteDataOpen(true)}
              className="min-h-[42px] px-3.5 rounded-xl border border-red-200 dark:border-red-900/60 bg-red-50/70 dark:bg-red-950/30 text-xs font-medium text-red-700 dark:text-red-300 hover:bg-red-100 dark:hover:bg-red-950/50 flex items-center gap-1.5 cursor-pointer whitespace-nowrap disabled:opacity-50"
            >
              <Trash2 className="w-3.5 h-3.5" />
              {t.review.deleteData}
            </button>
          </div>
        </div>

        <div className="rounded-2xl bg-[#EFE8F7]/70 dark:bg-[#16101F] border border-[#E2D6F2] dark:border-[#34264F] p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <p className="text-xs font-medium text-[#6B4A8E] dark:text-[#B79ADB]">
              {t.dashboard.versesLabel}
            </p>
            <p className="text-2xl font-bold tabular-nums text-[#2D1146] dark:text-[#EDE7F6]">
              {formatNumber(fromVerse, lang)} – {formatNumber(toVerse, lang)}
            </p>
          </div>
          <div lang="ar" dir="rtl" className="font-arabic text-xl sm:text-2xl text-[#2D1146] dark:text-[#EDE7F6] text-right">
            {rangeChapters.map((c) => c.titleVocalized).join(' ، ')}
          </div>
        </div>
      </section>

      {/* 3. Result (Two Large Buttons) */}
      <section className="rounded-2xl bg-white dark:bg-[#211833] border border-[#E7DCF3] dark:border-[#34264F] p-5 shadow-xs">
        <h3 className="font-display text-xl font-semibold text-[#2D1146] dark:text-[#EDE7F6] mb-3">
          {t.review.section4}
        </h3>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <button
            type="button"
            disabled={saving}
            onClick={() => handleResultButtonClick('approved')}
            aria-pressed={result === 'approved'}
            className={`min-h-[56px] px-4 rounded-2xl border-2 font-semibold text-sm flex items-center justify-center gap-2 transition cursor-pointer disabled:opacity-55 ${
              result === 'approved'
                ? 'bg-emerald-600 border-emerald-600 text-white shadow-md'
                : 'bg-emerald-50/70 dark:bg-emerald-950/25 border-emerald-200 dark:border-emerald-900/60 text-emerald-800 dark:text-emerald-300 hover:bg-emerald-100/70'
            }`}
          >
            <CheckCircle2 className="w-5 h-5" />
            {t.dashboard.actions.approved}
          </button>

          <button
            type="button"
            disabled={saving}
            onClick={() => handleResultButtonClick('needs_correction')}
            aria-pressed={result === 'needs_correction'}
            className={`min-h-[56px] px-4 rounded-2xl border-2 font-semibold text-sm flex items-center justify-center gap-2 transition cursor-pointer disabled:opacity-55 ${
              result === 'needs_correction'
                ? 'bg-amber-600 border-amber-600 text-white shadow-md'
                : 'bg-amber-50/70 dark:bg-amber-950/25 border-amber-200 dark:border-amber-900/60 text-amber-800 dark:text-amber-300 hover:bg-amber-100/70'
            }`}
          >
            <AlertCircle className="w-5 h-5" />
            {t.dashboard.actions.needsCorrection}
          </button>
        </div>
      </section>

      {/* Primary Action Buttons */}
      <div className="flex flex-wrap items-center justify-end gap-3 pt-2">
        <button
          type="button"
          disabled={saving}
          onClick={() => void handleSave(false)}
          className="min-h-[48px] px-6 rounded-2xl border border-[#6B4A8E] text-[#6B4A8E] dark:text-[#B79ADB] dark:border-[#B79ADB] hover:bg-[#EFE8F7] dark:hover:bg-[#2E2147] text-sm font-semibold transition cursor-pointer disabled:opacity-50 whitespace-nowrap"
        >
          {t.review.save}
        </button>
        <button
          type="button"
          disabled={saving}
          onClick={() => void handleSave(true)}
          className="min-h-[48px] px-6 rounded-2xl bg-[#6B4A8E] hover:bg-[#5A3B7A] text-white text-sm font-semibold shadow-md shadow-[#6B4A8E]/20 transition cursor-pointer disabled:opacity-50 whitespace-nowrap"
        >
          {t.review.saveAndNext}
        </button>
      </div>

      <NeedsCorrectionDialog
        open={needsCorrectionOpen}
        initialRemarks={activeRecitation?.remarks ?? ''}
        saving={saving}
        onSave={(typedRemarks) => {
          setNeedsCorrectionOpen(false);
          setResult('needs_correction');
          void handleSave(false, 'needs_correction', {
            remarksOverride: typedRemarks,
          });
        }}
        onCancel={() => setNeedsCorrectionOpen(false)}
      />

      <ConfirmDialog
        open={deleteDataOpen}
        title={t.review.deleteDataTitle}
        description={t.review.deleteDataBody}
        confirmLabel={t.review.deleteDataConfirm}
        destructive
        onConfirm={async () => {
          setDeleteDataOpen(false);
          try {
            await alfiyaStore.clearStudentData(selectedStudentId);
            setPinnedRecitationId(null);
            onToast(t.review.deleteDataSuccess);
          } catch {
            onToast(t.common.error, { variant: 'error' });
          }
        }}
        onCancel={() => setDeleteDataOpen(false)}
      />
    </div>
  );
};
