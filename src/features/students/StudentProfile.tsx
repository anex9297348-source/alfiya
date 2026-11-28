import React, { useMemo, useState } from 'react';
import {
  ArrowLeft,
  Pencil,
  RotateCcw,
  Trash2,
} from 'lucide-react';
import { ConfirmDialog } from '../../components/ConfirmDialog';
import { useI18n } from '../../i18n';
import { formatDateShort, formatNumber } from '../../lib/dates';
import { alfiyaStore } from '../../lib/indexedDb';
import {
  getStudentLastRecitation,
  getStudentNextRecitation,
  getStudentOpenCorrection,
} from '../../lib/stats';
import type { Recitation, RecitationResult, RecitationType, Student } from '../../lib/types';
import { getRangeChapterTitles } from '../../lib/verses';
import { AudioRecorderPlayer } from '../review/AudioRecorderPlayer';
import { RecitationReviewPage } from '../review/RecitationReviewPage';
import { StudentFormModal } from './StudentFormModal';

interface StudentProfileProps {
  student: Student;
  allStudents: Student[];
  recitations: Recitation[];
  todayDate: string;
  initialTab?: 'review' | 'history';
  initialRecitationId?: string;
  sessionToken: string | null;
  onBack: () => void;
  onSwitchStudent: (studentId: string) => void;
  onOpenInBook: (pdfPage: number) => void;
  onToast: (text: string, opts?: { variant?: 'default' | 'error' }) => void;
}

export const StudentProfile: React.FC<StudentProfileProps> = ({
  student,
  allStudents,
  recitations,
  todayDate,
  initialTab = 'review',
  initialRecitationId,
  sessionToken,
  onBack,
  onSwitchStudent,
  onOpenInBook,
  onToast,
}) => {
  const { t, lang } = useI18n();
  const [activeTab, setActiveTab] = useState<'review' | 'history'>(initialTab);
  const [historyResultFilter, setHistoryResultFilter] = useState<RecitationResult | 'all'>('all');
  const [historyTypeFilter, setHistoryTypeFilter] = useState<RecitationType | 'all'>('all');
  const [editOpen, setEditOpen] = useState(false);
  const [deleteOpen, setDeleteOpen] = useState(false);

  const studentRecitations = useMemo(
    () =>
      recitations
        .filter((r) => r.studentId === student.id)
        .sort((a, b) =>
          `${b.date}|${b.updatedAt}`.localeCompare(`${a.date}|${a.updatedAt}`),
        ),
    [recitations, student.id],
  );

  const lastRecitation = useMemo(
    () => getStudentLastRecitation(student.id, recitations),
    [student.id, recitations],
  );
  const nextRecitation = useMemo(
    () => getStudentNextRecitation(student.id, recitations, todayDate),
    [student.id, recitations, todayDate],
  );
  const openCorrection = useMemo(
    () => getStudentOpenCorrection(student.id, recitations),
    [student.id, recitations],
  );

  const filteredHistory = useMemo(() => {
    return studentRecitations.filter((r) => {
      if (historyResultFilter !== 'all' && r.result !== historyResultFilter) return false;
      if (historyTypeFilter !== 'all' && r.type !== historyTypeFilter) return false;
      return true;
    });
  }, [studentRecitations, historyResultFilter, historyTypeFilter]);

  const formatResultLabel = (res: RecitationResult) => {
    if (res === 'approved') return t.dashboard.actions.approved;
    if (res === 'needs_correction') return t.dashboard.actions.completedNeedsCorrection;
    if (res === 'not_recited') return t.dashboard.actions.notRecited;
    return t.dashboard.actions.pending;
  };

  return (
    <div className="space-y-6">
      {/* Top Bar Back + Actions */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <button
          type="button"
          onClick={onBack}
          className="min-h-[44px] px-3 -ml-2 rounded-xl flex items-center gap-2 text-sm font-medium text-[#6B4A8E] dark:text-[#B79ADB] hover:bg-[#EFE8F7] dark:hover:bg-[#2E2147] cursor-pointer"
        >
          <ArrowLeft className="w-4 h-4" />
          {t.students.backToStudents}
        </button>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => setEditOpen(true)}
            className="min-h-[44px] px-4 rounded-2xl border border-[#D9CBEB] dark:border-[#3E2E5E] bg-white dark:bg-[#211833] text-sm font-medium text-[#2D1146] dark:text-[#EDE7F6] hover:bg-[#EFE8F7] dark:hover:bg-[#2E2147] flex items-center gap-2 cursor-pointer"
          >
            <Pencil className="w-4 h-4" />
            {t.students.editStudent}
          </button>

          {student.status === 'archived' && (
            <>
              <button
                type="button"
                onClick={async () => {
                  await alfiyaStore.restoreStudent(student.id);
                  onToast(`${t.students.restore}: ${student.name}`);
                }}
                className="min-h-[44px] px-4 rounded-2xl bg-emerald-600 text-white text-sm font-medium flex items-center gap-2 cursor-pointer"
              >
                <RotateCcw className="w-4 h-4" />
                {t.students.restore}
              </button>
              <button
                type="button"
                onClick={() => setDeleteOpen(true)}
                className="min-h-[44px] px-4 rounded-2xl bg-red-600 text-white text-sm font-medium flex items-center gap-2 cursor-pointer"
              >
                <Trash2 className="w-4 h-4" />
                {t.students.permanentDelete}
              </button>
            </>
          )}
        </div>
      </div>

      {/* Student Details & Overall Progress */}
      <section className="rounded-2xl bg-white dark:bg-[#211833] border border-[#E7DCF3] dark:border-[#34264F] p-6 shadow-xs space-y-5">
        <div className="flex flex-col md:flex-row md:items-start justify-between gap-4">
          <div>
            <div className="flex flex-wrap items-center gap-2.5">
              <h1 className="font-display text-3xl sm:text-4xl font-semibold text-[#2D1146] dark:text-[#EDE7F6]">
                {student.name}
              </h1>
              {student.status === 'archived' && (
                <span className="text-xs font-semibold text-amber-700 dark:text-amber-300">
                  ({t.students.archivedBadge})
                </span>
              )}
            </div>
            <div className="mt-1.5 flex flex-wrap items-center gap-x-2.5 gap-y-1 text-sm text-[#6B4A8E] dark:text-[#B79ADB] tabular-nums">
              <span>
                {t.students.rollNo}: <strong className="text-[#2D1146] dark:text-[#EDE7F6]">{formatNumber(student.rollNo, lang)}</strong>
              </span>
              <span aria-hidden="true">·</span>
              <span>
                {t.students.admissionNo}: <strong className="text-[#2D1146] dark:text-[#EDE7F6]">{student.admissionNo || '—'}</strong>
              </span>
              {student.className && (
                <>
                  <span aria-hidden="true">·</span>
                  <span>
                    {t.students.className}: {student.className}
                  </span>
                </>
              )}
              {student.phone && (
                <>
                  <span aria-hidden="true">·</span>
                  <span>{student.phone}</span>
                </>
              )}
              {student.startDate && (
                <>
                  <span aria-hidden="true">·</span>
                  <span>
                    {t.students.startDate}: {formatDateShort(student.startDate, lang)}
                  </span>
                </>
              )}
            </div>
            {student.notes && (
              <p className="mt-2 text-sm text-[#4B3663] dark:text-[#CFC3E3]">
                {student.notes}
              </p>
            )}
          </div>
        </div>

        {/* Last Recitation, Next Recitation, Open Correction */}
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 pt-2">
          <div className="rounded-xl bg-[#F8F6F1] dark:bg-[#16101F] p-3.5 border border-[#EFE8F7] dark:border-[#2F2248]">
            <p className="text-xs font-medium text-[#6B4A8E] dark:text-[#B79ADB]">
              {t.students.lastRecitation}
            </p>
            {lastRecitation ? (
              <p className="mt-1 text-sm font-semibold text-[#2D1146] dark:text-[#EDE7F6] tabular-nums">
                {formatDateShort(lastRecitation.date, lang)} · {formatNumber(lastRecitation.fromVerse, lang)}–
                {formatNumber(lastRecitation.toVerse, lang)} ({formatResultLabel(lastRecitation.result)})
              </p>
            ) : (
              <p className="mt-1 text-sm text-[#6B4A8E]/70 dark:text-[#B79ADB]/70">
                {t.students.noneYet}
              </p>
            )}
          </div>

          <div className="rounded-xl bg-[#F8F6F1] dark:bg-[#16101F] p-3.5 border border-[#EFE8F7] dark:border-[#2F2248]">
            <p className="text-xs font-medium text-[#6B4A8E] dark:text-[#B79ADB]">
              {t.students.nextRecitation}
            </p>
            {nextRecitation ? (
              <p className="mt-1 text-sm font-semibold text-[#2D1146] dark:text-[#EDE7F6] tabular-nums">
                {formatDateShort(nextRecitation.date, lang)} · {formatNumber(nextRecitation.fromVerse, lang)}–
                {formatNumber(nextRecitation.toVerse, lang)}
              </p>
            ) : (
              <p className="mt-1 text-sm text-[#6B4A8E]/70 dark:text-[#B79ADB]/70">
                {t.students.noneYet}
              </p>
            )}
          </div>

          <div className="rounded-xl bg-[#F8F6F1] dark:bg-[#16101F] p-3.5 border border-[#EFE8F7] dark:border-[#2F2248]">
            <p className="text-xs font-medium text-[#6B4A8E] dark:text-[#B79ADB]">
              {t.students.openCorrection}
            </p>
            {openCorrection ? (
              <p className="mt-1 text-sm font-semibold text-amber-700 dark:text-amber-300 tabular-nums">
                {formatNumber(openCorrection.fromVerse, lang)}–{formatNumber(openCorrection.toVerse, lang)}
                {openCorrection.remarks ? ` · ${openCorrection.remarks}` : ''}
              </p>
            ) : (
              <p className="mt-1 text-sm text-[#6B4A8E]/70 dark:text-[#B79ADB]/70">
                {t.students.noneYet}
              </p>
            )}
          </div>
        </div>
      </section>

      {/* Two Tabs: Review and History */}
      <div className="space-y-4">
        <div
          role="tablist"
          aria-label="Student profile tabs"
          className="inline-flex items-center p-1 rounded-2xl bg-[#EFE8F7] dark:bg-[#2A1F40] border border-[#E2D6F2] dark:border-[#3B2C59]"
        >
          <button
            type="button"
            role="tab"
            aria-selected={activeTab === 'review'}
            onClick={() => setActiveTab('review')}
            className={`min-h-[42px] px-5 rounded-xl text-sm font-medium transition cursor-pointer ${
              activeTab === 'review'
                ? 'bg-white dark:bg-[#211833] text-[#2D1146] dark:text-[#EDE7F6] shadow-xs'
                : 'text-[#6B4A8E] dark:text-[#B79ADB]'
            }`}
          >
            {t.students.tabReview}
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={activeTab === 'history'}
            onClick={() => setActiveTab('history')}
            className={`min-h-[42px] px-5 rounded-xl text-sm font-medium transition cursor-pointer ${
              activeTab === 'history'
                ? 'bg-white dark:bg-[#211833] text-[#2D1146] dark:text-[#EDE7F6] shadow-xs'
                : 'text-[#6B4A8E] dark:text-[#B79ADB]'
            }`}
          >
            {t.students.tabHistory} ({formatNumber(studentRecitations.length, lang)})
          </button>
        </div>

        {activeTab === 'review' ? (
          <RecitationReviewPage
            students={allStudents}
            recitations={recitations}
            selectedStudentId={student.id}
            initialRecitationId={initialRecitationId}
            todayDate={todayDate}
            sessionToken={sessionToken}
            onSelectStudent={onSwitchStudent}
            onOpenInBook={onOpenInBook}
            onToast={onToast}
          />
        ) : (
          <section className="rounded-2xl bg-white dark:bg-[#211833] border border-[#E7DCF3] dark:border-[#34264F] p-5 shadow-xs space-y-4">
            {/* History Filters */}
            <div className="flex flex-wrap items-center gap-3">
              <select
                aria-label={t.students.historyFilters.allResults}
                value={historyResultFilter}
                onChange={(e) =>
                  setHistoryResultFilter(e.target.value as RecitationResult | 'all')
                }
                className="min-h-[42px] px-3.5 rounded-xl border border-[#D9CBEB] dark:border-[#3E2E5E] bg-[#F8F6F1] dark:bg-[#16101F] text-sm text-[#2D1146] dark:text-[#EDE7F6]"
              >
                <option value="all">{t.students.historyFilters.allResults}</option>
                <option value="approved">{t.dashboard.actions.approved}</option>
                <option value="needs_correction">{t.dashboard.actions.needsCorrection}</option>
                <option value="pending">{t.dashboard.actions.pending}</option>
              </select>

              <select
                aria-label={t.students.historyFilters.allTypes}
                value={historyTypeFilter}
                onChange={(e) =>
                  setHistoryTypeFilter(e.target.value as RecitationType | 'all')
                }
                className="min-h-[42px] px-3.5 rounded-xl border border-[#D9CBEB] dark:border-[#3E2E5E] bg-[#F8F6F1] dark:bg-[#16101F] text-sm text-[#2D1146] dark:text-[#EDE7F6]"
              >
                <option value="all">{t.students.historyFilters.allTypes}</option>
                <option value="new">{t.dashboard.typeNew}</option>
                <option value="revision">{t.dashboard.typeRevision}</option>
              </select>
            </div>

            {filteredHistory.length === 0 ? (
              <p className="py-10 text-center text-sm text-[#6B4A8E] dark:text-[#B79ADB]">
                {t.students.emptyHistory}
              </p>
            ) : (
              <ol className="divide-y divide-[#EFE8F7] dark:divide-[#2F2248]">
                {filteredHistory.map((rec) => {
                  const titles = getRangeChapterTitles(rec.fromVerse, rec.toVerse);
                  return (
                    <li key={rec.id} className="py-4 space-y-2.5">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <div className="flex flex-wrap items-center gap-x-2 text-sm">
                          <span className="font-semibold tabular-nums text-[#2D1146] dark:text-[#EDE7F6]">
                            {formatDateShort(rec.date, lang)}
                          </span>
                          <span aria-hidden="true">·</span>
                          <span className="tabular-nums text-[#4B3663] dark:text-[#CFC3E3]">
                            {t.dashboard.versesLabel} {formatNumber(rec.fromVerse, lang)}–
                            {formatNumber(rec.toVerse, lang)}
                          </span>
                          <span aria-hidden="true">·</span>
                          <span className="text-xs font-medium text-[#6B4A8E] dark:text-[#B79ADB]">
                            {rec.type === 'revision'
                              ? t.dashboard.typeRevision
                              : t.dashboard.typeNew}
                          </span>
                        </div>
                        <span
                          className={`text-xs font-semibold ${
                            rec.result === 'approved'
                              ? 'text-emerald-700 dark:text-emerald-300'
                              : rec.result === 'needs_correction'
                              ? 'text-amber-700 dark:text-amber-300'
                              : 'text-[#6B4A8E] dark:text-[#B79ADB]'
                          }`}
                        >
                          {formatResultLabel(rec.result)}
                        </span>
                      </div>

                      <p
                        lang="ar"
                        dir="rtl"
                        className="font-arabic text-base text-[#2D1146] dark:text-[#EDE7F6]"
                      >
                        {titles.join(' ، ')}
                      </p>

                      {rec.mistakeVerses.length > 0 && (
                        <p className="text-xs text-amber-700 dark:text-amber-300 tabular-nums">
                          {t.review.mistakeVersesLabel}: {rec.mistakeVerses.join(', ')}
                        </p>
                      )}

                      {rec.remarks && (
                        <p className="text-sm text-[#4B3663] dark:text-[#CFC3E3]">
                          {rec.remarks}
                        </p>
                      )}

                      {rec.audioBlobKey && (
                        <AudioRecorderPlayer audioBlobKey={rec.audioBlobKey} readOnly />
                      )}
                    </li>
                  );
                })}
              </ol>
            )}
          </section>
        )}
      </div>

      <StudentFormModal
        open={editOpen}
        editingStudent={student}
        suggestedNextRollNo={student.rollNo}
        onClose={() => setEditOpen(false)}
        onSubmit={async (data) => {
          await alfiyaStore.updateStudent(student.id, data);
          onToast(t.dashboard.savedWithUndo);
        }}
      />

      <ConfirmDialog
        open={deleteOpen}
        title={t.students.deleteConfirmTitle}
        description={t.students.deleteConfirmBody}
        confirmLabel={t.students.permanentDelete}
        destructive
        requiredMatchText={student.name}
        requiredMatchPlaceholder={t.students.typeNameToConfirm}
        onConfirm={async () => {
          await alfiyaStore.permanentlyDeleteArchivedStudent(student.id);
          onToast(`${t.common.delete}: ${student.name}`);
          setDeleteOpen(false);
          onBack();
        }}
        onCancel={() => setDeleteOpen(false)}
      />
    </div>
  );
};
