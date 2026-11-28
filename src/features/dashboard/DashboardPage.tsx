import React, { useMemo, useState } from 'react';
import {
  AlertCircle,
  Calendar as CalendarIcon,
  CalendarPlus,
  CheckCircle2,
  ChevronRight,
  Clock,
  RefreshCw,
  Trash2,
  Users,
} from 'lucide-react';
import { AssignAllPortionModal } from '../../components/AssignAllPortionModal';
import { ConfirmDialog } from '../../components/ConfirmDialog';
import { useI18n } from '../../i18n';
import { planBulkDeleteAssignedPortions } from '../../lib/bulkAssign';
import { formatDateLong, formatDateShort, formatNumber } from '../../lib/dates';
import { alfiyaStore } from '../../lib/indexedDb';
import { computeDashboardStats } from '../../lib/stats';
import type { Recitation, Revision, Student } from '../../lib/types';

interface DashboardPageProps {
  students: Student[];
  recitations: Recitation[];
  revisions: Revision[];
  todayDate: string;
  selectedDate: string;
  onSelectDate: (dateStr: string) => void;
  onOpenStudentsPage: () => void;
  onToast: (text: string, opts?: { variant?: 'default' | 'error' }) => void;
}

export const DashboardPage: React.FC<DashboardPageProps> = ({
  students,
  recitations,
  revisions,
  todayDate,
  selectedDate,
  onSelectDate,
  onOpenStudentsPage,
  onToast,
}) => {
  const { t, lang } = useI18n();
  const [assignAllOpen, setAssignAllOpen] = useState(false);
  const [deleteAllOpen, setDeleteAllOpen] = useState(false);

  // Summary card counts (always computed for todayDate)
  const counts = useMemo(
    () => computeDashboardStats(students, recitations, revisions, todayDate),
    [students, recitations, revisions, todayDate],
  );

  const assignedPortionPlan = useMemo(
    () => planBulkDeleteAssignedPortions(recitations),
    [recitations],
  );
  const assignedPortionCount = assignedPortionPlan.deletedRecitations.length;

  const smallSummaryCards: Array<{
    id: string;
    label: string;
    value: number;
    icon: React.ReactNode;
    tintClass: string;
    iconClass: string;
    accentBarClass: string;
  }> = [
    {
      id: 'today',
      label: t.dashboard.cards.todaysRecitations,
      value: counts.todaysRecitations,
      icon: <CalendarIcon className="w-5 h-5" />,
      tintClass:
        'bg-gradient-to-b from-[#EFEAF9] via-[#E8DFF6] to-[#DFD2F2] dark:from-[#2C2147] dark:via-[#251B3C] dark:to-[#1E1532] border-[#D5C9EE] dark:border-[#3B2E5C]',
      iconClass: 'bg-[#2D1146] dark:bg-[#6B4A8E] text-white',
      accentBarClass: 'bg-[#6B4A8E] dark:bg-[#B79ADB]',
    },
    {
      id: 'completed',
      label: t.dashboard.cards.completed,
      value: counts.completed,
      icon: <CheckCircle2 className="w-5 h-5" />,
      tintClass:
        'bg-gradient-to-b from-emerald-50/95 via-emerald-50/70 to-emerald-100/75 dark:from-emerald-950/45 dark:via-emerald-950/30 dark:to-emerald-950/55 border-emerald-200/80 dark:border-emerald-900/50',
      iconClass: 'bg-emerald-600 text-white',
      accentBarClass: 'bg-emerald-500 dark:bg-emerald-400',
    },
    {
      id: 'pending',
      label: t.dashboard.cards.pending,
      value: counts.pending,
      icon: <Clock className="w-5 h-5" />,
      tintClass:
        'bg-gradient-to-b from-sky-50/95 via-sky-50/70 to-sky-100/75 dark:from-sky-950/45 dark:via-sky-950/30 dark:to-sky-950/55 border-sky-200/80 dark:border-sky-900/50',
      iconClass: 'bg-sky-600 text-white',
      accentBarClass: 'bg-sky-500 dark:bg-sky-400',
    },
    {
      id: 'corrections',
      label: t.dashboard.cards.correctionsNeeded,
      value: counts.correctionsNeeded,
      icon: <AlertCircle className="w-5 h-5" />,
      tintClass:
        'bg-gradient-to-b from-amber-50/95 via-amber-50/70 to-amber-100/75 dark:from-amber-950/45 dark:via-amber-950/30 dark:to-amber-950/55 border-amber-200/80 dark:border-amber-900/50',
      iconClass: 'bg-amber-600 text-white',
      accentBarClass: 'bg-amber-500 dark:bg-amber-400',
    },
    {
      id: 'revisions',
      label: t.dashboard.cards.revisionDue,
      value: counts.revisionDue,
      icon: <RefreshCw className="w-5 h-5" />,
      tintClass:
        'bg-gradient-to-b from-rose-50/95 via-rose-50/70 to-rose-100/75 dark:from-rose-950/45 dark:via-rose-950/30 dark:to-rose-950/55 border-rose-200/80 dark:border-rose-900/50',
      iconClass: 'bg-rose-600 text-white',
      accentBarClass: 'bg-rose-500 dark:bg-rose-400',
    },
  ];

  return (
    <div className="space-y-6">
      {/* Page Title, Today's Date, Short Greeting */}
      <div>
        <h1 className="font-display text-3xl sm:text-4xl font-semibold tracking-tight text-[#2D1146] dark:text-[#EDE7F6]">
          {t.dashboard.title}
        </h1>
        <p className="mt-1 text-sm text-[#6B4A8E] dark:text-[#B79ADB]">
          <span>{formatDateLong(todayDate, lang)}</span>
          <span aria-hidden="true" className="mx-2">·</span>
          <span>{t.dashboard.greeting}</span>
        </p>
      </div>

      {/* Summary Cards: Total Students bar, 5 lengthened vertical metric cards, and large horizontal action buttons */}
      <section
        aria-label="Summary metrics"
        className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-3.5"
      >
        <button
          type="button"
          onClick={onOpenStudentsPage}
          className="col-span-full group rounded-2xl border px-5 py-4 sm:px-6 sm:py-5 text-left transition cursor-pointer shadow-xs hover:shadow-md bg-[#EFE8F7] dark:bg-[#2A1F40] border-[#DCD0EE] dark:border-[#3D2D5E] flex items-center justify-between gap-4"
        >
          <div className="flex items-center gap-3.5 min-w-0">
            <span className="w-11 h-11 rounded-xl flex items-center justify-center shrink-0 bg-[#6B4A8E] text-white">
              <Users className="w-5 h-5" />
            </span>
            <p className="text-base sm:text-lg font-semibold text-[#2D1146] dark:text-[#EDE7F6] leading-snug truncate">
              {t.dashboard.cards.totalStudents}
            </p>
          </div>

          <div className="flex items-center gap-3 shrink-0">
            <p className="text-3xl sm:text-4xl font-bold tabular-nums text-[#2D1146] dark:text-[#EDE7F6]">
              {formatNumber(counts.totalStudents, lang)}
            </p>
            <ChevronRight
              className="w-5 h-5 text-[#6B4A8E] dark:text-[#B79ADB] transition-transform group-hover:translate-x-0.5"
              aria-hidden="true"
            />
          </div>
        </button>

        {smallSummaryCards.map((card) => (
          <div
            key={card.id}
            className={`min-h-[200px] sm:min-h-[260px] lg:min-h-[320px] rounded-2xl border p-5 sm:p-6 text-left shadow-xs flex flex-col justify-between ${card.tintClass}`}
          >
            <div className="flex items-start justify-between gap-2">
              <span
                className={`w-11 h-11 rounded-xl flex items-center justify-center shrink-0 shadow-xs ${card.iconClass}`}
              >
                {card.icon}
              </span>
              <span
                aria-hidden="true"
                className={`w-1.5 h-8 rounded-full opacity-55 ${card.accentBarClass}`}
              />
            </div>

            <div className="mt-auto pt-8">
              <p className="text-4xl sm:text-5xl font-bold tracking-tight tabular-nums leading-none text-[#2D1146] dark:text-[#EDE7F6]">
                {formatNumber(card.value, lang)}
              </p>
              <p className="mt-3 text-sm font-semibold text-[#4B3663] dark:text-[#CFC3E3] leading-snug">
                {card.label}
              </p>
              <div
                aria-hidden="true"
                className={`mt-4 h-1.5 w-10 rounded-full opacity-80 ${card.accentBarClass}`}
              />
            </div>
          </div>
        ))}

        <div className="col-span-full grid grid-cols-1 sm:grid-cols-2 gap-3.5">
          <button
            type="button"
            onClick={() => setAssignAllOpen(true)}
            className="group rounded-2xl border border-[#5A3B7A] bg-[#6B4A8E] hover:bg-[#5A3B7A] active:scale-[0.995] px-5 py-4 sm:px-6 sm:py-5 text-left text-white shadow-sm hover:shadow-md transition cursor-pointer flex items-center justify-between gap-4"
          >
            <div className="flex items-center gap-3.5 min-w-0">
              <span className="w-11 h-11 rounded-xl flex items-center justify-center shrink-0 bg-white/15 text-white">
                <CalendarPlus className="w-5 h-5" />
              </span>
              <span className="text-base sm:text-lg font-semibold leading-snug truncate">
                {t.dashboard.assignAllButton}
              </span>
            </div>

            <ChevronRight
              className="w-5 h-5 text-white/80 shrink-0 transition-transform group-hover:translate-x-0.5"
              aria-hidden="true"
            />
          </button>

          <button
            type="button"
            onClick={() => {
              if (assignedPortionCount === 0) {
                onToast(t.dashboard.deleteAllAssignedEmpty);
                return;
              }
              setDeleteAllOpen(true);
            }}
            className="group rounded-2xl border border-red-200/90 dark:border-red-900/60 bg-red-50/90 hover:bg-red-100/90 dark:bg-red-950/40 dark:hover:bg-red-950/65 active:scale-[0.995] px-5 py-4 sm:px-6 sm:py-5 text-left text-red-800 dark:text-red-200 shadow-xs hover:shadow-md transition cursor-pointer flex items-center justify-between gap-4"
          >
            <div className="flex items-center gap-3.5 min-w-0">
              <span className="w-11 h-11 rounded-xl flex items-center justify-center shrink-0 bg-red-600 text-white">
                <Trash2 className="w-5 h-5" />
              </span>
              <span className="text-base sm:text-lg font-semibold leading-snug truncate">
                {t.dashboard.deleteAllAssignedButton}
              </span>
            </div>

            {assignedPortionCount > 0 && (
              <span className="text-2xl sm:text-3xl font-bold tabular-nums text-red-700 dark:text-red-300 shrink-0">
                {formatNumber(assignedPortionCount, lang)}
              </span>
            )}
          </button>
        </div>
      </section>

      <AssignAllPortionModal
        open={assignAllOpen}
        defaultDate={selectedDate}
        activeStudentCount={counts.totalStudents}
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
        open={deleteAllOpen}
        destructive
        title={t.dashboard.deleteAllAssignedTitle}
        description={t.dashboard.deleteAllAssignedMessage
          .replace('{count}', formatNumber(assignedPortionCount, lang))
          .replace('{students}', formatNumber(assignedPortionPlan.affectedStudentCount, lang))}
        confirmLabel={t.dashboard.deleteAllAssignedConfirm}
        cancelLabel={t.dashboard.cancel}
        onCancel={() => setDeleteAllOpen(false)}
        onConfirm={async () => {
          setDeleteAllOpen(false);
          try {
            const res = await alfiyaStore.deleteAllAssignedPortions();
            if (res.deletedCount === 0) {
              onToast(t.dashboard.deleteAllAssignedEmpty);
            } else {
              onToast(
                t.dashboard.deleteAllAssignedSuccess
                  .replace('{count}', formatNumber(res.deletedCount, lang))
                  .replace('{students}', formatNumber(res.affectedStudentCount, lang)),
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
