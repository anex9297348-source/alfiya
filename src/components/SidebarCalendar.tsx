import React, { useEffect, useMemo, useState } from 'react';
import { ChevronLeft, ChevronRight, Clock } from 'lucide-react';
import { useI18n } from '../i18n';
import {
  buildCalendarMonthGrid,
  getMonthFromDateString,
  shiftMonth,
} from '../lib/calendar';
import { formatMonthYear, formatNumber } from '../lib/dates';

interface SidebarCalendarProps {
  todayDate: string;
  selectedDate: string;
  scheduledCounts: Record<string, number>;
  onSelectDate: (dateStr: string) => void;
}

export const SidebarCalendar: React.FC<SidebarCalendarProps> = ({
  todayDate,
  selectedDate,
  scheduledCounts,
  onSelectDate,
}) => {
  const { t, lang } = useI18n();
  const [viewMonth, setViewMonth] = useState(() => getMonthFromDateString(selectedDate));

  // Keep visible month synced when selectedDate changes from Dashboard date picker
  useEffect(() => {
    const next = getMonthFromDateString(selectedDate);
    setViewMonth((prev) =>
      prev.year === next.year && prev.monthIndex === next.monthIndex ? prev : next,
    );
  }, [selectedDate]);

  const cells = useMemo(
    () =>
      buildCalendarMonthGrid(
        viewMonth.year,
        viewMonth.monthIndex,
        todayDate,
        selectedDate,
        scheduledCounts,
      ),
    [viewMonth, todayDate, selectedDate, scheduledCounts],
  );

  const monthTitle = formatMonthYear(viewMonth.year, viewMonth.monthIndex, lang);

  return (
    <section
      aria-label={monthTitle}
      className="rounded-2xl bg-[#3A1B59]/75 border border-white/10 p-3 text-[#EFE8F7]"
    >
      <div className="flex items-center justify-between gap-1 mb-2.5">
        <button
          type="button"
          onClick={() => setViewMonth((prev) => shiftMonth(prev, -1))}
          aria-label={t.calendar.prevMonth}
          className="w-8 h-8 rounded-lg flex items-center justify-center text-[#B79ADB] hover:bg-white/10 hover:text-white transition cursor-pointer"
        >
          <ChevronLeft className="w-4 h-4" />
        </button>

        <button
          type="button"
          onClick={() => onSelectDate(todayDate)}
          title={t.calendar.today}
          className="text-xs font-semibold tracking-wide text-[#EFE8F7] hover:text-white truncate px-1 cursor-pointer"
        >
          {monthTitle}
        </button>

        <button
          type="button"
          onClick={() => setViewMonth((prev) => shiftMonth(prev, 1))}
          aria-label={t.calendar.nextMonth}
          className="w-8 h-8 rounded-lg flex items-center justify-center text-[#B79ADB] hover:bg-white/10 hover:text-white transition cursor-pointer"
        >
          <ChevronRight className="w-4 h-4" />
        </button>
      </div>

      <div className="grid grid-cols-7 gap-0.5 text-center mb-1">
        {t.calendar.weekdaysShort.map((wd, idx) => (
          <span
            key={idx}
            className="text-[10px] font-medium text-[#B79ADB]/80 py-0.5 select-none"
          >
            {wd}
          </span>
        ))}
      </div>

      <div className="grid grid-cols-7 gap-0.5">
        {cells.map((cell) => {
          const hasScheduled = cell.scheduledCount > 0;
          return (
            <button
              key={cell.dateStr}
              type="button"
              onClick={() => onSelectDate(cell.dateStr)}
              aria-label={`${cell.dateStr}${hasScheduled ? ` (${cell.scheduledCount} ${t.calendar.scheduledCount})` : ''}`}
              aria-pressed={cell.isSelected}
              className={`relative h-8 w-full rounded-lg flex flex-col items-center justify-center text-[11px] tabular-nums transition cursor-pointer ${
                cell.isSelected
                  ? 'bg-[#6B4A8E] text-white font-semibold shadow-sm ring-1 ring-[#B79ADB]'
                  : cell.isToday
                  ? 'bg-[#B79ADB]/25 text-white font-semibold ring-1 ring-[#B79ADB]/70'
                  : cell.inCurrentMonth
                  ? 'text-[#EFE8F7] hover:bg-white/10'
                  : 'text-[#B79ADB]/40 hover:bg-white/5'
              }`}
            >
              <span>{formatNumber(cell.day, lang)}</span>
              {hasScheduled && (
                <span
                  aria-hidden="true"
                  className={`w-1 h-1 rounded-full mt-0.5 ${
                    cell.isSelected ? 'bg-[#EFE8F7]' : 'bg-[#B79ADB]'
                  }`}
                />
              )}
            </button>
          );
        })}
      </div>
    </section>
  );
};

export const SidebarLiveClock: React.FC = () => {
  const { t, lang } = useI18n();
  const [now, setNow] = useState(() => new Date());

  useEffect(() => {
    const id = window.setInterval(() => {
      setNow(new Date());
    }, 1000);
    return () => window.clearInterval(id);
  }, []);

  const formattedTime = useMemo(() => {
    try {
      return new Intl.DateTimeFormat(lang === 'ml' ? 'ml-IN' : 'en-US', {
        hour: '2-digit',
        minute: '2-digit',
        second: '2-digit',
        hour12: true,
      }).format(now);
    } catch {
      return now.toLocaleTimeString();
    }
  }, [now, lang]);

  return (
    <div
      data-testid="sidebar-live-clock"
      aria-label={t.calendar.currentTime}
      className="rounded-2xl bg-[#3A1B59]/75 border border-white/10 px-3.5 py-2.5 text-[#EFE8F7] flex items-center justify-between gap-2"
    >
      <div className="flex items-center gap-2 min-w-0">
        <Clock className="w-4 h-4 text-[#B79ADB] shrink-0" aria-hidden="true" />
        <span className="text-[11px] font-medium text-[#B79ADB] truncate">
          {t.calendar.currentTime}
        </span>
      </div>
      <time
        dateTime={now.toISOString()}
        className="text-sm font-semibold tabular-nums tracking-wide text-white whitespace-nowrap"
      >
        {formattedTime}
      </time>
    </div>
  );
};
