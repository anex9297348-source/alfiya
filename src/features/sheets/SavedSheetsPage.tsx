import React, { useEffect, useMemo, useState } from 'react';
import {
  BookOpen,
  Download,
  FileSpreadsheet,
  Printer,
  Save,
  Trash2,
} from 'lucide-react';
import { ConfirmDialog } from '../../components/ConfirmDialog';
import { useI18n } from '../../i18n';
import { formatDateShort, formatNumber } from '../../lib/dates';
import { alfiyaStore } from '../../lib/indexedDb';
import { studentSheetToCsv, studentSheetToHtml } from '../../lib/studentSheets';
import type { SheetStudentStatus, StudentStatusSheet } from '../../lib/types';

interface SavedSheetsPageProps {
  savedSheets: StudentStatusSheet[];
  todayDate: string;
  onToast: (text: string, opts?: { variant?: 'default' | 'error' }) => void;
}

type SheetFilter = 'all' | SheetStudentStatus;

function formatSavedTime(iso: string, lang: 'en' | 'ml'): string {
  const dt = new Date(iso);
  if (Number.isNaN(dt.getTime())) return '';
  return new Intl.DateTimeFormat(lang === 'ml' ? 'ml-IN' : 'en-IN', {
    hour: 'numeric',
    minute: '2-digit',
    hour12: true,
  }).format(dt);
}

function getStatusBadgeClasses(status: SheetStudentStatus): string {
  switch (status) {
    case 'completed':
      return 'bg-emerald-700 border-emerald-800 text-white dark:bg-emerald-700 dark:border-emerald-600';
    case 'needs_correction':
      return 'bg-emerald-100 border-emerald-300 text-emerald-900 dark:bg-emerald-950/60 dark:border-emerald-700 dark:text-emerald-200';
    case 'pending':
      return 'bg-amber-100 border-amber-300 text-amber-900 dark:bg-amber-950/60 dark:border-amber-700 dark:text-amber-200';
    case 'overdue':
      return 'bg-red-600 border-red-700 text-white dark:bg-red-600 dark:border-red-500';
    case 'not_completed':
    default:
      return 'bg-rose-50 border-rose-300 text-rose-800 dark:bg-rose-950/50 dark:border-rose-800 dark:text-rose-200';
  }
}

export const SavedSheetsPage: React.FC<SavedSheetsPageProps> = ({
  savedSheets,
  todayDate,
  onToast,
}) => {
  const { t, lang } = useI18n();
  const [selectedSheetId, setSelectedSheetId] = useState<string | null>(
    savedSheets[0]?.id ?? null,
  );
  const [statusFilter, setStatusFilter] = useState<SheetFilter>('all');
  const [showFaslVerses, setShowFaslVerses] = useState(true);
  const [deletingSheet, setDeletingSheet] = useState<StudentStatusSheet | null>(null);
  const [savingNow, setSavingNow] = useState(false);

  useEffect(() => {
    if (savedSheets.length === 0) {
      setSelectedSheetId(null);
      return;
    }
    if (!selectedSheetId || !savedSheets.some((s) => s.id === selectedSheetId)) {
      setSelectedSheetId(savedSheets[0].id);
    }
  }, [savedSheets, selectedSheetId]);

  const activeSheet = useMemo(
    () => savedSheets.find((s) => s.id === selectedSheetId) ?? savedSheets[0] ?? null,
    [savedSheets, selectedSheetId],
  );

  const visibleRows = useMemo(() => {
    if (!activeSheet) return [];
    if (statusFilter === 'all') return activeSheet.rows;
    return activeSheet.rows.filter((r) => r.status === statusFilter);
  }, [activeSheet, statusFilter]);

  const handleSaveCurrentSheet = async () => {
    setSavingNow(true);
    try {
      const sheet = await alfiyaStore.saveStudentStatusSheet(todayDate, 'manual');
      setSelectedSheetId(sheet.id);
      setStatusFilter('all');
      onToast(t.sheets.savedSuccess);
    } catch {
      onToast(t.common.error, { variant: 'error' });
    } finally {
      setSavingNow(false);
    }
  };

  const handleDownloadCsv = (sheet: StudentStatusSheet) => {
    const csv = studentSheetToCsv(
      sheet,
      t.sheets.statusLabels,
      {
        rollNo: t.students.rollNo,
        studentName: t.sheets.columnStudentName,
        fasl: t.sheets.columnFasl,
        verses: t.sheets.columnVerses,
        status: t.sheets.columnStatus,
      },
      showFaslVerses,
    );
    const blob = new Blob(['\uFEFF' + csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `alfiya-student-sheet-${sheet.date}.csv`;
    document.body.appendChild(link);
    link.click();
    link.remove();
    URL.revokeObjectURL(url);
  };

  const handleSaveSheetFile = (sheet: StudentStatusSheet) => {
    const dateLabel = `${formatDateShort(sheet.date, lang)} · ${formatSavedTime(sheet.savedAt, lang)}`;
    const sourceLabel =
      sheet.source === 'clear_all' ? t.sheets.sourceClearAll : t.sheets.sourceManual;
    const html = studentSheetToHtml(sheet, {
      appTitle: t.app.name,
      dateLabel,
      subtitle: `${sourceLabel} · ${formatNumber(sheet.counts.total, lang)} ${t.sheets.studentsCount}`,
      statusLabels: t.sheets.statusLabels,
      headers: {
        studentName: t.sheets.columnStudentName,
        faslVerses: t.sheets.columnFaslVerses,
        verses: t.sheets.columnVerses,
        status: t.sheets.columnStatus,
        noPortion: t.sheets.noPortionAssigned,
      },
      includePortion: showFaslVerses,
    });
    const blob = new Blob([html], { type: 'text/html;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `alfiya-student-sheet-${sheet.date}.html`;
    document.body.appendChild(link);
    link.click();
    link.remove();
    URL.revokeObjectURL(url);
    onToast(t.sheets.savedFileToast);
  };

  return (
    <div className="space-y-5">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div className="min-w-0">
          <h1 className="font-display text-3xl sm:text-4xl font-semibold text-[#2D1146] dark:text-[#EDE7F6]">
            {t.sheets.title}
          </h1>
          <p className="mt-1 text-sm text-[#6B4A8E] dark:text-[#B79ADB]">
            {t.sheets.subtitle}
          </p>
        </div>

        <div className="flex flex-wrap items-center justify-end gap-2 shrink-0">
          {activeSheet && (
            <button
              type="button"
              onClick={() => handleSaveSheetFile(activeSheet)}
              className="min-h-[44px] px-4 rounded-2xl border border-[#D9CBEB] dark:border-[#3E2E5E] bg-white dark:bg-[#211833] text-[#2D1146] dark:text-[#EDE7F6] hover:bg-[#EFE8F7] dark:hover:bg-[#2E2147] text-sm font-medium flex items-center gap-2 shadow-xs transition cursor-pointer whitespace-nowrap"
            >
              <Download className="w-4 h-4 text-[#6B4A8E] dark:text-[#B79ADB]" />
              {t.sheets.saveThisSheetButton}
            </button>
          )}
          <button
            type="button"
            disabled={savingNow}
            onClick={() => void handleSaveCurrentSheet()}
            className="min-h-[44px] px-5 rounded-2xl bg-[#6B4A8E] hover:bg-[#5A3B7A] text-white text-sm font-medium flex items-center gap-2 shadow-sm transition cursor-pointer whitespace-nowrap disabled:opacity-60"
          >
            <Save className="w-4 h-4" />
            {t.sheets.saveCurrentButton}
          </button>
        </div>
      </div>

      {savedSheets.length === 0 ? (
        <section className="rounded-2xl bg-white dark:bg-[#211833] border border-[#E7DCF3] dark:border-[#34264F] p-10 text-center space-y-4 shadow-xs">
          <div className="w-12 h-12 mx-auto rounded-2xl bg-[#EFE8F7] dark:bg-[#2E2147] text-[#6B4A8E] dark:text-[#B79ADB] flex items-center justify-center">
            <FileSpreadsheet className="w-6 h-6" />
          </div>
          <div className="space-y-1 max-w-md mx-auto">
            <h2 className="font-display text-2xl font-semibold text-[#2D1146] dark:text-[#EDE7F6]">
              {t.sheets.emptyTitle}
            </h2>
            <p className="text-sm text-[#6B4A8E] dark:text-[#B79ADB]">
              {t.sheets.emptyBody}
            </p>
          </div>
          <button
            type="button"
            disabled={savingNow}
            onClick={() => void handleSaveCurrentSheet()}
            className="min-h-[44px] px-5 rounded-2xl bg-[#6B4A8E] hover:bg-[#5A3B7A] text-white text-sm font-medium inline-flex items-center gap-2 cursor-pointer"
          >
            <Save className="w-4 h-4" />
            {t.sheets.saveCurrentButton}
          </button>
        </section>
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-[290px_1fr] gap-5 items-start">
          {/* Saved Sheets Sidebar List */}
          <aside className="rounded-2xl bg-white dark:bg-[#211833] border border-[#E7DCF3] dark:border-[#34264F] shadow-xs overflow-hidden">
            <div className="px-4 py-3 border-b border-[#EFE8F7] dark:border-[#2F2248] flex items-center justify-between">
              <h2 className="text-xs font-semibold uppercase tracking-wider text-[#6B4A8E] dark:text-[#B79ADB]">
                {t.sheets.sheetsListHeading}
              </h2>
              <span className="text-xs font-semibold tabular-nums text-[#2D1146] dark:text-[#EDE7F6]">
                {formatNumber(savedSheets.length, lang)}
              </span>
            </div>

            <ul className="divide-y divide-[#EFE8F7] dark:divide-[#2F2248] max-h-[540px] overflow-y-auto">
              {savedSheets.map((sheet) => {
                const isSelected = activeSheet?.id === sheet.id;
                const savedTime = formatSavedTime(sheet.savedAt, lang);
                return (
                  <li key={sheet.id}>
                    <button
                      type="button"
                      onClick={() => {
                        setSelectedSheetId(sheet.id);
                        setStatusFilter('all');
                      }}
                      className={`w-full px-4 py-3.5 text-left transition cursor-pointer ${
                        isSelected
                          ? 'bg-[#EFE8F7] dark:bg-[#2E2147]'
                          : 'hover:bg-[#F8F6F1] dark:hover:bg-[#261B3B]'
                      }`}
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="font-semibold text-sm text-[#2D1146] dark:text-[#EDE7F6] tabular-nums">
                          {formatDateShort(sheet.date, lang)}
                        </span>
                        <span className="text-xs text-[#6B4A8E] dark:text-[#B79ADB] tabular-nums">
                          {savedTime}
                        </span>
                      </div>
                      <p className="mt-0.5 text-xs text-[#6B4A8E] dark:text-[#B79ADB]">
                        {sheet.source === 'clear_all'
                          ? t.sheets.sourceClearAll
                          : t.sheets.sourceManual}
                      </p>
                      <div className="mt-1.5 flex flex-wrap items-center gap-x-2.5 gap-y-1 text-[11px] font-medium tabular-nums">
                        <span className="text-emerald-700 dark:text-emerald-300">
                          {formatNumber(sheet.counts.completed + sheet.counts.needsCorrection, lang)}{' '}
                          {t.sheets.statusLabels.completed}
                        </span>
                        <span className="text-red-600 dark:text-red-300">
                          {formatNumber(sheet.counts.overdue + sheet.counts.notCompleted, lang)}{' '}
                          {t.sheets.statusLabels.not_completed}
                        </span>
                      </div>
                    </button>
                  </li>
                );
              })}
            </ul>
          </aside>

          {/* Selected Sheet Viewer */}
          {activeSheet && (
            <section className="rounded-2xl bg-white dark:bg-[#211833] border border-[#E7DCF3] dark:border-[#34264F] shadow-xs overflow-hidden">
              {/* Sheet Toolbar */}
              <div className="px-5 py-4 border-b border-[#EFE8F7] dark:border-[#2F2248] flex flex-wrap items-center justify-between gap-3">
                <div>
                  <h2 className="font-display text-2xl font-semibold text-[#2D1146] dark:text-[#EDE7F6] tabular-nums">
                    {formatDateShort(activeSheet.date, lang)} ·{' '}
                    {formatSavedTime(activeSheet.savedAt, lang)}
                  </h2>
                  <p className="text-xs text-[#6B4A8E] dark:text-[#B79ADB] mt-0.5">
                    {activeSheet.source === 'clear_all'
                      ? t.sheets.sourceClearAll
                      : t.sheets.sourceManual}{' '}
                    · {formatNumber(activeSheet.counts.total, lang)} {t.sheets.studentsCount}
                  </p>
                </div>

                <div className="flex flex-wrap items-center gap-2">
                  <button
                    type="button"
                    aria-pressed={showFaslVerses}
                    onClick={() => setShowFaslVerses((prev) => !prev)}
                    className={`min-h-[40px] px-3.5 rounded-xl border text-xs font-medium flex items-center gap-1.5 transition cursor-pointer whitespace-nowrap ${
                      showFaslVerses
                        ? 'bg-[#6B4A8E] border-[#6B4A8E] text-white shadow-xs'
                        : 'bg-white dark:bg-[#1A1228] border-[#D9CBEB] dark:border-[#3E2E5E] text-[#2D1146] dark:text-[#EDE7F6] hover:bg-[#EFE8F7] dark:hover:bg-[#2E2147]'
                    }`}
                  >
                    <BookOpen className="w-3.5 h-3.5" />
                    {t.sheets.showFaslVersesToggle}
                  </button>
                  <button
                    type="button"
                    onClick={() => handleDownloadCsv(activeSheet)}
                    className="min-h-[40px] px-3.5 rounded-xl border border-[#D9CBEB] dark:border-[#3E2E5E] bg-white dark:bg-[#1A1228] hover:bg-[#EFE8F7] dark:hover:bg-[#2E2147] text-xs font-medium text-[#2D1146] dark:text-[#EDE7F6] flex items-center gap-1.5 cursor-pointer whitespace-nowrap"
                  >
                    <Download className="w-3.5 h-3.5" />
                    {t.sheets.downloadCsv}
                  </button>
                  <button
                    type="button"
                    onClick={() => window.print()}
                    className="min-h-[40px] px-3.5 rounded-xl border border-[#D9CBEB] dark:border-[#3E2E5E] bg-white dark:bg-[#1A1228] hover:bg-[#EFE8F7] dark:hover:bg-[#2E2147] text-xs font-medium text-[#2D1146] dark:text-[#EDE7F6] flex items-center gap-1.5 cursor-pointer whitespace-nowrap"
                  >
                    <Printer className="w-3.5 h-3.5" />
                    {t.sheets.printSheet}
                  </button>
                  <button
                    type="button"
                    onClick={() => setDeletingSheet(activeSheet)}
                    className="min-h-[40px] px-3.5 rounded-xl border border-red-200 dark:border-red-900/60 bg-red-50/80 dark:bg-red-950/35 hover:bg-red-100 dark:hover:bg-red-950/60 text-xs font-medium text-red-700 dark:text-red-300 flex items-center gap-1.5 cursor-pointer whitespace-nowrap"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                    {t.sheets.deleteSheet}
                  </button>
                </div>
              </div>

              {/* Status Summary / Filter Strip */}
              <div className="px-5 py-3 bg-[#F8F6F1]/80 dark:bg-[#191226] border-b border-[#EFE8F7] dark:border-[#2F2248] flex flex-wrap items-center gap-2">
                {(
                  [
                    { id: 'all', label: t.sheets.filterAll, count: activeSheet.counts.total },
                    {
                      id: 'completed',
                      label: t.sheets.statusLabels.completed,
                      count: activeSheet.counts.completed,
                    },
                    {
                      id: 'needs_correction',
                      label: t.sheets.statusLabels.needs_correction,
                      count: activeSheet.counts.needsCorrection,
                    },
                    {
                      id: 'pending',
                      label: t.sheets.statusLabels.pending,
                      count: activeSheet.counts.pending,
                    },
                    {
                      id: 'overdue',
                      label: t.sheets.statusLabels.overdue,
                      count: activeSheet.counts.overdue,
                    },
                    {
                      id: 'not_completed',
                      label: t.sheets.statusLabels.not_completed,
                      count: activeSheet.counts.notCompleted,
                    },
                  ] as const
                ).map((item) => {
                  const active = statusFilter === item.id;
                  return (
                    <button
                      key={item.id}
                      type="button"
                      onClick={() => setStatusFilter(item.id)}
                      className={`min-h-[34px] px-3 rounded-xl text-xs font-medium tabular-nums transition cursor-pointer whitespace-nowrap border ${
                        active
                          ? 'bg-[#6B4A8E] border-[#6B4A8E] text-white'
                          : 'bg-white dark:bg-[#211833] border-[#E2D6F2] dark:border-[#34264F] text-[#2D1146] dark:text-[#EDE7F6] hover:bg-[#EFE8F7] dark:hover:bg-[#2E2147]'
                      }`}
                    >
                      {item.label} ({formatNumber(item.count, lang)})
                    </button>
                  );
                })}
              </div>

              {/* Sheet Table: LEFT = Student Name, OPTIONAL MIDDLE = فصل & Verses, RIGHT = Current Situation */}
              <div className="overflow-x-auto">
                <table className="w-full border-collapse" data-testid="saved-sheet-table">
                  <thead>
                    <tr className="bg-[#EFE8F7]/65 dark:bg-[#261B3B] border-b border-[#E2D6F2] dark:border-[#34264F]">
                      <th
                        scope="col"
                        className="px-5 py-3 text-left text-xs font-semibold uppercase tracking-wider text-[#6B4A8E] dark:text-[#B79ADB]"
                      >
                        {t.sheets.columnStudentName}
                      </th>
                      {showFaslVerses && (
                        <th
                          scope="col"
                          className="px-5 py-3 text-center text-xs font-semibold uppercase tracking-wider text-[#6B4A8E] dark:text-[#B79ADB]"
                        >
                          {t.sheets.columnFaslVerses}
                        </th>
                      )}
                      <th
                        scope="col"
                        className="px-5 py-3 text-right text-xs font-semibold uppercase tracking-wider text-[#6B4A8E] dark:text-[#B79ADB]"
                      >
                        {t.sheets.columnStatus}
                      </th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#EFE8F7] dark:divide-[#2F2248]">
                    {visibleRows.length === 0 ? (
                      <tr>
                        <td
                          colSpan={showFaslVerses ? 3 : 2}
                          className="px-5 py-10 text-center text-sm text-[#6B4A8E] dark:text-[#B79ADB]"
                        >
                          {t.sheets.noRowsForFilter}
                        </td>
                      </tr>
                    ) : (
                      visibleRows.map((row) => {
                        const hasVerses = row.fromVerse != null && row.toVerse != null;
                        return (
                          <tr
                            key={row.studentId}
                            className="hover:bg-[#F8F6F1]/70 dark:hover:bg-[#2A1F40]/50 transition"
                          >
                            {/* LEFT SIDE: Student Name */}
                            <td className="px-5 py-3.5 text-left align-middle">
                              <div className="inline-flex items-center gap-2.5">
                                <span className="inline-flex items-center justify-center min-w-[28px] h-7 px-1.5 rounded-lg bg-[#EFE8F7] dark:bg-[#34264F] text-[#6B4A8E] dark:text-[#B79ADB] text-xs font-semibold tabular-nums">
                                  {formatNumber(row.rollNo, lang)}
                                </span>
                                <span className="font-semibold text-sm text-[#2D1146] dark:text-[#EDE7F6]">
                                  {row.studentName}
                                </span>
                              </div>
                            </td>

                            {/* OPTIONAL MIDDLE: فصل & Verse Number */}
                            {showFaslVerses && (
                              <td className="px-5 py-3.5 text-center align-middle">
                                {hasVerses ? (
                                  <div className="inline-flex flex-col items-center gap-0.5">
                                    {row.faslTitle && (
                                      <span
                                        lang="ar"
                                        dir="rtl"
                                        className="font-arabic text-base font-medium text-[#2D1146] dark:text-[#EDE7F6] leading-snug"
                                      >
                                        {row.faslTitle}
                                      </span>
                                    )}
                                    <span className="text-xs font-semibold tabular-nums text-[#6B4A8E] dark:text-[#B79ADB]">
                                      {t.sheets.columnVerses}:{' '}
                                      {formatNumber(row.fromVerse!, lang)} –{' '}
                                      {formatNumber(row.toVerse!, lang)}
                                    </span>
                                  </div>
                                ) : (
                                  <span className="text-xs text-[#6B4A8E]/70 dark:text-[#B79ADB]/70">
                                    {t.sheets.noPortionAssigned}
                                  </span>
                                )}
                              </td>
                            )}

                            {/* RIGHT SIDE: Current Situation */}
                            <td className="px-5 py-3.5 text-right align-middle">
                              <span
                                className={`inline-flex items-center rounded-lg px-2.5 py-1 text-xs font-semibold border whitespace-nowrap ${getStatusBadgeClasses(row.status)}`}
                              >
                                {t.sheets.statusLabels[row.status]}
                              </span>
                            </td>
                          </tr>
                        );
                      })
                    )}
                  </tbody>
                </table>
              </div>
            </section>
          )}
        </div>
      )}

      <ConfirmDialog
        open={Boolean(deletingSheet)}
        destructive
        title={t.sheets.deleteConfirmTitle}
        description={t.sheets.deleteConfirmBody}
        confirmLabel={t.sheets.deleteSheet}
        cancelLabel={t.common.cancel}
        onCancel={() => setDeletingSheet(null)}
        onConfirm={async () => {
          if (deletingSheet) {
            await alfiyaStore.deleteStudentStatusSheet(deletingSheet.id);
            onToast(t.sheets.deletedToast);
          }
          setDeletingSheet(null);
        }}
      />
    </div>
  );
};
