import { toLocalDateString } from './dates';
import type { Recitation, Student } from './types';

export interface CalendarCell {
  dateStr: string;
  day: number;
  inCurrentMonth: boolean;
  isToday: boolean;
  isSelected: boolean;
  scheduledCount: number;
}

export interface MonthCoordinates {
  year: number;
  monthIndex: number; // 0-11
}

export function getMonthFromDateString(dateStr: string): MonthCoordinates {
  const [y, m] = dateStr.split('-').map(Number);
  return {
    year: Number.isFinite(y) ? y : new Date().getFullYear(),
    monthIndex: Number.isFinite(m) ? Math.max(0, Math.min(11, m - 1)) : new Date().getMonth(),
  };
}

export function shiftMonth(coords: MonthCoordinates, deltaMonths: number): MonthCoordinates {
  const dt = new Date(coords.year, coords.monthIndex + deltaMonths, 1, 12, 0, 0);
  return {
    year: dt.getFullYear(),
    monthIndex: dt.getMonth(),
  };
}

export function countScheduledByDate(
  recitations: readonly Recitation[],
  activeStudentIds?: ReadonlySet<string>,
): Record<string, number> {
  const counts: Record<string, number> = {};
  for (const r of recitations) {
    if (activeStudentIds && !activeStudentIds.has(r.studentId)) continue;
    counts[r.date] = (counts[r.date] || 0) + 1;
  }
  return counts;
}

export function buildScheduledCountsForActiveStudents(
  students: readonly Student[],
  recitations: readonly Recitation[],
): Record<string, number> {
  const activeIds = new Set(students.filter((s) => s.status === 'active').map((s) => s.id));
  return countScheduledByDate(recitations, activeIds);
}

/**
 * Builds a 42-cell (6-week, Sunday-first) calendar grid for the given year & month.
 */
export function buildCalendarMonthGrid(
  year: number,
  monthIndex: number,
  todayStr: string,
  selectedDateStr: string,
  scheduledCounts: Record<string, number> = {},
): CalendarCell[] {
  const firstDayOfMonth = new Date(year, monthIndex, 1, 12, 0, 0);
  const startWeekday = firstDayOfMonth.getDay(); // 0 = Sunday
  const gridStart = new Date(year, monthIndex, 1 - startWeekday, 12, 0, 0);

  const cells: CalendarCell[] = [];
  for (let i = 0; i < 42; i++) {
    const dt = new Date(
      gridStart.getFullYear(),
      gridStart.getMonth(),
      gridStart.getDate() + i,
      12,
      0,
      0,
    );
    const dateStr = toLocalDateString(dt);
    cells.push({
      dateStr,
      day: dt.getDate(),
      inCurrentMonth: dt.getMonth() === monthIndex && dt.getFullYear() === year,
      isToday: dateStr === todayStr,
      isSelected: dateStr === selectedDateStr,
      scheduledCount: scheduledCounts[dateStr] || 0,
    });
  }
  return cells;
}
