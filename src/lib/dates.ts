import type { LanguageCode } from './types';

function pad2(n: number): string {
  return String(n).padStart(2, '0');
}

export function toLocalDateString(date: Date): string {
  const year = date.getFullYear();
  const month = pad2(date.getMonth() + 1);
  const day = pad2(date.getDate());
  return `${year}-${month}-${day}`;
}

export function getTodayDateString(now: Date = new Date()): string {
  return toLocalDateString(now);
}

export function parseLocalDate(dateStr: string): Date {
  const [y, m, d] = dateStr.split('-').map(Number);
  return new Date(y, (m || 1) - 1, d || 1, 12, 0, 0, 0);
}

export function isValidDateString(dateStr: string): boolean {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(dateStr)) return false;
  const [y, m, d] = dateStr.split('-').map(Number);
  const dt = new Date(y, m - 1, d);
  return dt.getFullYear() === y && dt.getMonth() === m - 1 && dt.getDate() === d;
}

export function addDays(dateStr: string, days: number): string {
  const dt = parseLocalDate(dateStr);
  dt.setDate(dt.getDate() + days);
  return toLocalDateString(dt);
}

export function compareDateStrings(a: string, b: string): number {
  if (a === b) return 0;
  return a < b ? -1 : 1;
}

export function isPastDate(dateStr: string, today: string): boolean {
  return dateStr < today;
}

export function getLocale(lang: LanguageCode): string {
  return lang === 'ml' ? 'ml-IN' : 'en-IN';
}

export function formatNumber(value: number, lang: LanguageCode): string {
  try {
    return new Intl.NumberFormat(getLocale(lang)).format(value);
  } catch {
    return String(value);
  }
}

export function formatDateLong(dateStr: string, lang: LanguageCode): string {
  if (!isValidDateString(dateStr)) return dateStr;
  try {
    return new Intl.DateTimeFormat(getLocale(lang), {
      weekday: 'long',
      day: 'numeric',
      month: 'long',
      year: 'numeric',
    }).format(parseLocalDate(dateStr));
  } catch {
    return dateStr;
  }
}

export function formatDateShort(dateStr: string, lang: LanguageCode): string {
  if (!isValidDateString(dateStr)) return dateStr;
  try {
    return new Intl.DateTimeFormat(getLocale(lang), {
      day: 'numeric',
      month: 'short',
      year: 'numeric',
    }).format(parseLocalDate(dateStr));
  } catch {
    return dateStr;
  }
}

export function formatMonthYear(year: number, monthIndex: number, lang: LanguageCode): string {
  try {
    return new Intl.DateTimeFormat(getLocale(lang), {
      month: 'long',
      year: 'numeric',
    }).format(new Date(year, monthIndex, 1, 12, 0, 0));
  } catch {
    return `${year}-${pad2(monthIndex + 1)}`;
  }
}

export function formatDuration(seconds: number | null | undefined): string {
  if (!seconds || !Number.isFinite(seconds) || seconds < 0) return '0:00';
  const total = Math.floor(seconds);
  const mins = Math.floor(total / 60);
  const secs = total % 60;
  return `${mins}:${pad2(secs)}`;
}
