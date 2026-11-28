import React, { useMemo, useState } from 'react';
import {
  CalendarPlus,
  ChevronRight,
  FileSpreadsheet,
  Pencil,
  Plus,
  RotateCcw,
  Search,
  Trash2,
} from 'lucide-react';
import { AssignAllPortionModal } from '../../components/AssignAllPortionModal';
import { ConfirmDialog } from '../../components/ConfirmDialog';
import { useI18n } from '../../i18n';
import { formatDateShort, formatNumber } from '../../lib/dates';
import { alfiyaStore } from '../../lib/indexedDb';
import {
  getStudentRowStatus,
  matchesStudentSearch,
  sortStudentsByRollNo,
} from '../../lib/stats';
import type { Recitation, Revision, Student } from '../../lib/types';
import { StudentFormModal } from './StudentFormModal';

interface StudentsPageProps {
  students: Student[];
  recitations: Recitation[];
  revisions: Revision[];
  todayDate: string;
  selectedDate: string;
  onSelectDate: (dateStr: string) => void;
  onSelectStudent: (studentId: string) => void;
  onToast: (text: string, opts?: { variant?: 'default' | 'error' }) => void;
}

type StudentFilterTab = 'active' | 'all';

export const StudentsPage: React.FC<StudentsPageProps> = ({
  students,
  recitations,
  revisions,
  todayDate,
  selectedDate,
  onSelectDate,
  onSelectStudent,
  onToast,
}) => {
  const { t, lang } = useI18n();
  const [filter, setFilter] = useState<StudentFilterTab>('active');
  const [search, setSearch] = useState('');
  const [formOpen, setFormOpen] = useState(false);
  const [assignAllOpen, setAssignAllOpen] = useState(false);
  const [clearAllOpen, setClearAllOpen] = useState(false);
  const [savingSheet, setSavingSheet] = useState(false);
  const [editingStudent, setEditingStudent] = useState<Student | null>(null);
  const [deletingStudent, setDeletingStudent] = useState<Student | null>(null);

  const totalPortalRecords = recitations.length + revisions.length;

  const filteredStudents = useMemo(() => {
    return sortStudentsByRollNo(
      students.filter((s) => {
        if (filter === 'active' && s.status !== 'active') return false;
        return matchesStudentSearch(s, search);
      }),
    );
  }, [students, filter, search]);

  const suggestedNextRollNo = useMemo(() => {
    const maxRoll = students.reduce((acc, s) => Math.max(acc, s.rollNo), 0);
    return maxRoll + 1;
  }, [students]);

  const activeCount = useMemo(
    () => students.filter((s) => s.status === 'active').length,
    [students],
  );

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="font-display text-3xl sm:text-4xl font-semibold text-[#2D1146] dark:text-[#EDE7F6]">
            {t.students.title}
          </h1>
          <p className="mt-1 text-sm text-[#6B4A8E] dark:text-[#B79ADB]">
            {t.students.subtitle}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => setAssignAllOpen(true)}
            className="min-h-[44px] px-4 rounded-2xl border border-[#D9CBEB] dark:border-[#3E2E5E] bg-white dark:bg-[#211833] text-[#2D1146] dark:text-[#EDE7F6] hover:bg-[#EFE8F7] dark:hover:bg-[#2E2147] text-sm font-medium flex items-center gap-2 transition cursor-pointer whitespace-nowrap"
          >
            <CalendarPlus className="w-4 h-4 text-[#6B4A8E] dark:text-[#B79ADB]" />
            {t.dashboard.assignAllButton}
          </button>

          <button
            type="button"
            onClick={() => setClearAllOpen(true)}
            className="min-h-[44px] px-4 rounded-2xl border border-red-200 dark:border-red-900/60 bg-red-50/90 hover:bg-red-100 dark:bg-red-950/40 dark:hover:bg-red-950/65 text-red-700 dark:text-red-300 text-sm font-medium flex items-center gap-2 transition cursor-pointer whitespace-nowrap"
          >
            <Trash2 className="w-4 h-4" />
            {t.students.clearAllDataButton}
          </button>

          <button
            type="button"
            disabled={savingSheet}
            onClick={async () => {
              setSavingSheet(true);
              try {
                await alfiyaStore.saveStudentStatusSheet(todayDate, 'manual');
                onToast(t.sheets.savedSuccess);
              } catch {
                onToast(t.common.error, { variant: 'error' });
              } finally {
                setSavingSheet(false);
              }
            }}
            className="min-h-[44px] px-4 rounded-2xl border border-[#D9CBEB] dark:border-[#3E2E5E] bg-white dark:bg-[#211833] text-[#2D1146] dark:text-[#EDE7F6] hover:bg-[#EFE8F7] dark:hover:bg-[#2E2147] text-sm font-medium flex items-center gap-2 transition cursor-pointer whitespace-nowrap disabled:opacity-60"
          >
            <FileSpreadsheet className="w-4 h-4 text-[#6B4A8E] dark:text-[#B79ADB]" />
            {t.students.saveSheetButton}
          </button>

          <button
            type="button"
            onClick={() => {
              setEditingStudent(null);
              setFormOpen(true);
            }}
            className="min-h-[44px] px-5 rounded-2xl bg-[#6B4A8E] hover:bg-[#5A3B7A] text-white text-sm font-medium flex items-center gap-2 shadow-sm transition cursor-pointer whitespace-nowrap"
          >
            <Plus className="w-4 h-4" />
            {t.students.addStudent}
          </button>
        </div>
      </div>

      {/* Search + Segmented Status Filter */}
      <div className="flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-3">
        <div className="relative flex-1 max-w-md">
          <Search className="w-4 h-4 text-[#6B4A8E] dark:text-[#B79ADB] absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
          <input
            type="search"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder={t.students.searchPlaceholder}
            aria-label={t.students.searchPlaceholder}
            className="w-full min-h-[44px] rounded-2xl bg-white dark:bg-[#211833] border border-[#E2D6F2] dark:border-[#34264F] pl-10 pr-4 text-sm text-[#2D1146] dark:text-[#EDE7F6] placeholder:text-[#6B4A8E]/60 focus:border-[#6B4A8E] focus:outline-none"
          />
        </div>

        <div
          role="tablist"
          aria-label="Student status filter"
          className="inline-flex items-center p-1 rounded-2xl bg-[#EFE8F7] dark:bg-[#2A1F40] border border-[#E2D6F2] dark:border-[#3B2C59]"
        >
          {(
            [
              { id: 'active', label: `${t.students.filters.active} (${formatNumber(activeCount, lang)})` },
              { id: 'all', label: `${t.students.filters.all} (${formatNumber(students.length, lang)})` },
            ] as const
          ).map((tab) => (
            <button
              key={tab.id}
              type="button"
              role="tab"
              aria-selected={filter === tab.id}
              onClick={() => setFilter(tab.id)}
              className={`min-h-[38px] px-3.5 rounded-xl text-xs font-medium tabular-nums transition cursor-pointer whitespace-nowrap ${
                filter === tab.id
                  ? 'bg-white dark:bg-[#211833] text-[#2D1146] dark:text-[#EDE7F6] shadow-xs'
                  : 'text-[#6B4A8E] dark:text-[#B79ADB] hover:text-[#2D1146] dark:hover:text-white'
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>
      </div>

      {/* Students List */}
      <section className="rounded-2xl bg-white dark:bg-[#211833] border border-[#E7DCF3] dark:border-[#34264F] shadow-xs overflow-hidden">
        {filteredStudents.length === 0 ? (
          <div className="px-6 py-12 text-center text-sm text-[#6B4A8E] dark:text-[#B79ADB]">
            {t.students.emptyStudents}
          </div>
        ) : (
          <ul className="divide-y divide-[#EFE8F7] dark:divide-[#2F2248]">
            {filteredStudents.map((stu) => {
              const rowStatus = getStudentRowStatus(stu.id, recitations, todayDate);
              return (
                <li
                  key={stu.id}
                  className="px-4 sm:px-5 py-3.5 flex items-center justify-between gap-3 hover:bg-[#F8F6F1]/70 dark:hover:bg-[#2A1F40]/60 transition"
                >
                  <button
                    type="button"
                    onClick={() => onSelectStudent(stu.id)}
                    className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2 sm:gap-3.5 min-w-0 flex-1 text-left cursor-pointer"
                  >
                    <div className="flex items-center gap-3.5 min-w-0">
                      <div className="w-10 h-10 rounded-xl bg-[#EFE8F7] dark:bg-[#34264F] text-[#2D1146] dark:text-[#EDE7F6] font-semibold text-sm tabular-nums flex items-center justify-center shrink-0">
                        {formatNumber(stu.rollNo, lang)}
                      </div>
                      <div className="min-w-0 flex-1">
                        <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5">
                          <span className="font-semibold text-sm text-[#2D1146] dark:text-[#EDE7F6] truncate">
                            {stu.name}
                          </span>
                          {stu.status === 'archived' && (
                            <span className="text-xs font-medium text-amber-700 dark:text-amber-300">
                              · {t.students.archivedBadge}
                            </span>
                          )}
                        </div>
                        <div className="mt-0.5 flex flex-wrap items-center gap-x-2 text-xs text-[#6B4A8E] dark:text-[#B79ADB] tabular-nums">
                          <span>
                            {t.students.rollNo} {formatNumber(stu.rollNo, lang)}
                          </span>
                          <span aria-hidden="true">·</span>
                          <span>
                            {t.students.admissionNo} {stu.admissionNo || '—'}
                          </span>
                          {stu.className && (
                            <>
                              <span aria-hidden="true">·</span>
                              <span>{stu.className}</span>
                            </>
                          )}
                        </div>
                      </div>
                    </div>

                    {rowStatus && (
                      <span
                        data-testid={`student-status-${rowStatus}`}
                        className={`inline-flex items-center self-start sm:self-center shrink-0 rounded-lg px-2.5 py-1 text-xs font-semibold border whitespace-nowrap ${
                          rowStatus === 'completed'
                            ? 'bg-emerald-800 border-emerald-900 text-white dark:bg-emerald-700 dark:border-emerald-600'
                            : rowStatus === 'completed_needs_correction'
                            ? 'bg-emerald-100 border-emerald-300 text-emerald-900 dark:bg-emerald-950/60 dark:border-emerald-700 dark:text-emerald-200'
                            : 'bg-red-600 border-red-700 text-white dark:bg-red-600 dark:border-red-500'
                        }`}
                      >
                        {rowStatus === 'completed'
                          ? t.students.rowStatus.completed
                          : rowStatus === 'completed_needs_correction'
                          ? t.students.rowStatus.completedNeedsCorrection
                          : t.students.rowStatus.overdueNotCompleted}
                      </span>
                    )}
                  </button>

                  <div className="flex items-center gap-1 shrink-0">
                    <button
                      type="button"
                      onClick={() => {
                        setEditingStudent(stu);
                        setFormOpen(true);
                      }}
                      aria-label={`${t.students.editStudent} ${stu.name}`}
                      className="min-w-[40px] min-h-[40px] rounded-xl flex items-center justify-center text-[#6B4A8E] dark:text-[#B79ADB] hover:bg-[#EFE8F7] dark:hover:bg-[#34264F] cursor-pointer"
                    >
                      <Pencil className="w-4 h-4" />
                    </button>

                    {stu.status === 'archived' && (
                      <>
                        <button
                          type="button"
                          onClick={async () => {
                            await alfiyaStore.restoreStudent(stu.id);
                            onToast(`${t.students.restore}: ${stu.name}`);
                          }}
                          aria-label={`${t.students.restore} ${stu.name}`}
                          className="min-w-[40px] min-h-[40px] rounded-xl flex items-center justify-center text-emerald-700 dark:text-emerald-300 hover:bg-emerald-50 dark:hover:bg-emerald-950/40 cursor-pointer"
                        >
                          <RotateCcw className="w-4 h-4" />
                        </button>
                        <button
                          type="button"
                          onClick={() => setDeletingStudent(stu)}
                          aria-label={`${t.students.permanentDelete} ${stu.name}`}
                          className="min-w-[40px] min-h-[40px] rounded-xl flex items-center justify-center text-red-600 dark:text-red-300 hover:bg-red-50 dark:hover:bg-red-950/40 cursor-pointer"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </>
                    )}

                    <button
                      type="button"
                      onClick={() => onSelectStudent(stu.id)}
                      aria-label={`Open ${stu.name}`}
                      className="min-w-[36px] min-h-[40px] rounded-xl flex items-center justify-center text-[#B79ADB] hover:text-[#2D1146] dark:hover:text-white cursor-pointer"
                    >
                      <ChevronRight className="w-4 h-4" />
                    </button>
                  </div>
                </li>
              );
            })}
          </ul>
        )}
      </section>

      <StudentFormModal
        open={formOpen}
        editingStudent={editingStudent}
        suggestedNextRollNo={suggestedNextRollNo}
        onClose={() => {
          setFormOpen(false);
          setEditingStudent(null);
        }}
        onSubmit={async (data) => {
          if (editingStudent) {
            await alfiyaStore.updateStudent(editingStudent.id, data);
            onToast(t.dashboard.savedWithUndo);
          } else {
            await alfiyaStore.addStudent(data);
            onToast(t.dashboard.savedWithUndo);
          }
        }}
      />

      <AssignAllPortionModal
        open={assignAllOpen}
        defaultDate={selectedDate}
        activeStudentCount={activeCount}
        onClose={() => setAssignAllOpen(false)}
        onAssigned={({ date, fromVerse, toVerse, assignedCount }) => {
          onSelectDate(date);
          onToast(
            t.dashboard.assignAllSuccess
              .replace('{from}', formatNumber(fromVerse, lang))
              .replace('{to}', formatNumber(toVerse, lang))
              .replace('{count}', formatNumber(assignedCount, lang))
              .replace('{date}', formatDateShort(date, lang)),
          );
        }}
      />

      <ConfirmDialog
        open={Boolean(deletingStudent)}
        title={t.students.deleteConfirmTitle}
        description={t.students.deleteConfirmBody}
        confirmLabel={t.students.permanentDelete}
        destructive
        requiredMatchText={deletingStudent?.name}
        requiredMatchPlaceholder={t.students.typeNameToConfirm}
        onConfirm={async () => {
          if (deletingStudent) {
            await alfiyaStore.permanentlyDeleteArchivedStudent(deletingStudent.id);
            onToast(`${t.common.delete}: ${deletingStudent.name}`);
          }
          setDeletingStudent(null);
        }}
        onCancel={() => setDeletingStudent(null)}
      />

      <ConfirmDialog
        open={clearAllOpen}
        destructive
        title={t.students.clearAllDataTitle}
        description={t.students.clearAllDataMessage.replace(
          '{count}',
          formatNumber(totalPortalRecords, lang),
        )}
        confirmLabel={t.students.clearAllDataConfirm}
        cancelLabel={t.dashboard.cancel}
        onCancel={() => setClearAllOpen(false)}
        onConfirm={async () => {
          setClearAllOpen(false);
          try {
            const res = await alfiyaStore.saveSheetAndClearAllStudentsPortalData(todayDate);
            if (res.totalDeletedCount === 0) {
              onToast(t.students.clearAllDataEmpty);
            } else {
              onToast(
                t.students.clearAllDataSuccess.replace(
                  '{count}',
                  formatNumber(res.totalDeletedCount, lang),
                ),
              );
            }
          } catch {
            onToast(t.common.error, { variant: 'error' });
          }
        }}
      />
    </div>
  );
};
