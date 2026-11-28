import { getChaptersForVerseRange } from '../data/chapters';
import { sortStudentsByRollNo } from './stats';
import type {
  Recitation,
  SheetStudentStatus,
  Student,
  StudentSheetRow,
  StudentStatusSheet,
} from './types';

function recitationSortKey(r: Recitation): string {
  return `${r.date}|${r.updatedAt}|${r.createdAt}`;
}

export interface StudentSheetSnapshot {
  status: SheetStudentStatus;
  fromVerse: number | null;
  toVerse: number | null;
  faslTitle: string | null;
}

function buildPortionInfo(rec: Recitation | null): {
  fromVerse: number | null;
  toVerse: number | null;
  faslTitle: string | null;
} {
  if (!rec) {
    return { fromVerse: null, toVerse: null, faslTitle: null };
  }
  const chapters = getChaptersForVerseRange(rec.fromVerse, rec.toVerse);
  const faslTitle =
    chapters.length > 0
      ? chapters.map((c) => c.titleVocalized).join(' ، ')
      : null;
  return {
    fromVerse: rec.fromVerse,
    toVerse: rec.toVerse,
    faslTitle,
  };
}

/**
 * Classifies a student's current situation AND extracts the matching فصل and verse range
 * for a saved portal sheet.
 */
export function getStudentSheetSnapshot(
  studentId: string,
  recitations: readonly Recitation[],
  todayDate: string,
): StudentSheetSnapshot {
  const stuRecs = recitations.filter((r) => r.studentId === studentId);
  if (stuRecs.length === 0) {
    return {
      status: 'not_completed',
      fromVerse: null,
      toVerse: null,
      faslTitle: null,
    };
  }

  const todayReviewed = stuRecs
    .filter((r) => r.date === todayDate && r.result !== 'pending')
    .sort((a, b) => recitationSortKey(b).localeCompare(recitationSortKey(a)));

  if (todayReviewed.length > 0) {
    const rec = todayReviewed[0];
    const status: SheetStudentStatus =
      rec.result === 'approved'
        ? 'completed'
        : rec.result === 'needs_correction'
        ? 'needs_correction'
        : 'not_completed';
    return { status, ...buildPortionInfo(rec) };
  }

  const overduePending = stuRecs
    .filter((r) => r.date < todayDate && r.result === 'pending')
    .sort((a, b) => recitationSortKey(b).localeCompare(recitationSortKey(a)));
  if (overduePending.length > 0) {
    return { status: 'overdue', ...buildPortionInfo(overduePending[0]) };
  }

  const upcomingOrTodayPending = stuRecs
    .filter((r) => r.date >= todayDate && r.result === 'pending')
    .sort((a, b) => a.date.localeCompare(b.date));
  if (upcomingOrTodayPending.length > 0) {
    return { status: 'pending', ...buildPortionInfo(upcomingOrTodayPending[0]) };
  }

  const pastReviewed = stuRecs
    .filter((r) => r.date <= todayDate && r.result !== 'pending')
    .sort((a, b) => recitationSortKey(b).localeCompare(recitationSortKey(a)));

  if (pastReviewed.length > 0) {
    const rec = pastReviewed[0];
    const status: SheetStudentStatus =
      rec.result === 'approved'
        ? 'completed'
        : rec.result === 'needs_correction'
        ? 'needs_correction'
        : 'not_completed';
    return { status, ...buildPortionInfo(rec) };
  }

  return {
    status: 'not_completed',
    fromVerse: null,
    toVerse: null,
    faslTitle: null,
  };
}

export function getStudentSheetStatus(
  studentId: string,
  recitations: readonly Recitation[],
  todayDate: string,
): SheetStudentStatus {
  return getStudentSheetSnapshot(studentId, recitations, todayDate).status;
}

export function buildStudentStatusSheet(input: {
  id: string;
  students: readonly Student[];
  recitations: readonly Recitation[];
  todayDate: string;
  nowIso: string;
  source: 'clear_all' | 'manual';
  title?: string;
}): StudentStatusSheet {
  const activeStudents = sortStudentsByRollNo(
    input.students.filter((s) => s.status === 'active'),
  );

  const counts = {
    total: activeStudents.length,
    completed: 0,
    needsCorrection: 0,
    pending: 0,
    overdue: 0,
    notCompleted: 0,
  };

  const rows: StudentSheetRow[] = activeStudents.map((stu) => {
    const snap = getStudentSheetSnapshot(stu.id, input.recitations, input.todayDate);
    if (snap.status === 'completed') counts.completed += 1;
    else if (snap.status === 'needs_correction') counts.needsCorrection += 1;
    else if (snap.status === 'pending') counts.pending += 1;
    else if (snap.status === 'overdue') counts.overdue += 1;
    else counts.notCompleted += 1;

    return {
      studentId: stu.id,
      rollNo: stu.rollNo,
      admissionNo: stu.admissionNo,
      studentName: stu.name,
      status: snap.status,
      fromVerse: snap.fromVerse,
      toVerse: snap.toVerse,
      faslTitle: snap.faslTitle,
    };
  });

  return {
    id: input.id,
    title: input.title ?? input.todayDate,
    savedAt: input.nowIso,
    date: input.todayDate,
    source: input.source,
    counts,
    rows,
  };
}

function csvEscape(value: string | number): string {
  const str = String(value);
  if (/[",\r\n]/.test(str)) {
    return `"${str.replace(/"/g, '""')}"`;
  }
  return str;
}

/**
 * Exports a sheet to CSV with Student Name on the LEFT, optional فصل & Verses in the middle,
 * and Current Situation on the RIGHT.
 */
export function studentSheetToCsv(
  sheet: StudentStatusSheet,
  statusLabels: Record<SheetStudentStatus, string>,
  headers: {
    rollNo: string;
    studentName: string;
    fasl: string;
    verses: string;
    status: string;
  },
  includePortion = true,
): string {
  const headerCols = includePortion
    ? [headers.rollNo, headers.studentName, headers.fasl, headers.verses, headers.status]
    : [headers.rollNo, headers.studentName, headers.status];

  const lines: string[] = [headerCols.map(csvEscape).join(',')];

  for (const row of sheet.rows) {
    const versesText =
      row.fromVerse != null && row.toVerse != null
        ? `${row.fromVerse}–${row.toVerse}`
        : '';
    const cols = includePortion
      ? [
          row.rollNo,
          row.studentName,
          row.faslTitle ?? '',
          versesText,
          statusLabels[row.status],
        ]
      : [row.rollNo, row.studentName, statusLabels[row.status]];
    lines.push(cols.map(csvEscape).join(','));
  }

  return lines.join('\r\n');
}

function escapeHtml(value: string | number): string {
  return String(value)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function getHtmlStatusStyle(status: SheetStudentStatus): string {
  switch (status) {
    case 'completed':
      return 'background:#047857;color:#ffffff;border:1px solid #065f46;';
    case 'needs_correction':
      return 'background:#d1fae5;color:#064e3b;border:1px solid #6ee7b7;';
    case 'pending':
      return 'background:#fef3c7;color:#78350f;border:1px solid #fcd34d;';
    case 'overdue':
      return 'background:#dc2626;color:#ffffff;border:1px solid #b91c1c;';
    case 'not_completed':
    default:
      return 'background:#fff1f2;color:#9f1239;border:1px solid #fda4af;';
  }
}

/**
 * Generates a self-contained, offline-readable HTML document for saving/sharing a student sheet.
 * Columns match the app: Student Name on the LEFT, optional فصل & Verses in the middle,
 * and Current Situation on the RIGHT.
 */
export function studentSheetToHtml(
  sheet: StudentStatusSheet,
  options: {
    appTitle: string;
    dateLabel: string;
    subtitle: string;
    statusLabels: Record<SheetStudentStatus, string>;
    headers: {
      studentName: string;
      faslVerses: string;
      verses: string;
      status: string;
      noPortion: string;
    };
    includePortion: boolean;
  },
): string {
  const rowsHtml = sheet.rows
    .map((row) => {
      const hasVerses = row.fromVerse != null && row.toVerse != null;
      const portionCell = options.includePortion
        ? `<td style="padding:12px 16px;text-align:center;vertical-align:middle;">
            ${
              hasVerses
                ? `<div style="display:inline-flex;flex-direction:column;align-items:center;gap:2px;">
                    ${
                      row.faslTitle
                        ? `<span lang="ar" dir="rtl" style="font-size:17px;font-weight:600;color:#2D1146;">${escapeHtml(row.faslTitle)}</span>`
                        : ''
                    }
                    <span style="font-size:12px;font-weight:600;color:#6B4A8E;">${escapeHtml(options.headers.verses)}: ${escapeHtml(row.fromVerse!)} – ${escapeHtml(row.toVerse!)}</span>
                  </div>`
                : `<span style="font-size:12px;color:#8c7aa3;">${escapeHtml(options.headers.noPortion)}</span>`
            }
          </td>`
        : '';

      return `<tr style="border-top:1px solid #EFE8F7;">
        <td style="padding:12px 16px;text-align:left;vertical-align:middle;">
          <span style="display:inline-block;min-width:26px;padding:3px 7px;border-radius:8px;background:#EFE8F7;color:#6B4A8E;font-size:12px;font-weight:700;text-align:center;margin-right:10px;">${escapeHtml(row.rollNo)}</span>
          <span style="font-size:14px;font-weight:600;color:#2D1146;">${escapeHtml(row.studentName)}</span>
        </td>
        ${portionCell}
        <td style="padding:12px 16px;text-align:right;vertical-align:middle;">
          <span style="display:inline-block;padding:4px 10px;border-radius:8px;font-size:12px;font-weight:600;white-space:nowrap;${getHtmlStatusStyle(row.status)}">${escapeHtml(options.statusLabels[row.status])}</span>
        </td>
      </tr>`;
    })
    .join('\n');

  const portionHeader = options.includePortion
    ? `<th style="padding:12px 16px;text-align:center;font-size:11px;letter-spacing:0.06em;text-transform:uppercase;color:#6B4A8E;">${escapeHtml(options.headers.faslVerses)}</th>`
    : '';

  return `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="utf-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1" />
  <title>${escapeHtml(options.appTitle)} — ${escapeHtml(options.dateLabel)}</title>
  <style>
    body { margin: 0; padding: 24px; background: #F8F6F1; color: #2D1146; font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif; }
    .card { max-width: 920px; margin: 0 auto; background: #ffffff; border: 1px solid #E7DCF3; border-radius: 16px; overflow: hidden; }
    .head { padding: 20px 24px; border-bottom: 1px solid #EFE8F7; }
    .head h1 { margin: 0; font-size: 24px; color: #2D1146; }
    .head p { margin: 4px 0 0; font-size: 13px; color: #6B4A8E; }
    table { width: 100%; border-collapse: collapse; }
    thead tr { background: #F5F0FA; border-bottom: 1px solid #E2D6F2; }
    @media print { body { background: #ffffff; padding: 0; } .card { border: none; } }
  </style>
</head>
<body>
  <div class="card">
    <div class="head">
      <h1>${escapeHtml(options.appTitle)} · ${escapeHtml(options.dateLabel)}</h1>
      <p>${escapeHtml(options.subtitle)}</p>
    </div>
    <table>
      <thead>
        <tr>
          <th style="padding:12px 16px;text-align:left;font-size:11px;letter-spacing:0.06em;text-transform:uppercase;color:#6B4A8E;">${escapeHtml(options.headers.studentName)}</th>
          ${portionHeader}
          <th style="padding:12px 16px;text-align:right;font-size:11px;letter-spacing:0.06em;text-transform:uppercase;color:#6B4A8E;">${escapeHtml(options.headers.status)}</th>
        </tr>
      </thead>
      <tbody>
        ${rowsHtml}
      </tbody>
    </table>
  </div>
</body>
</html>`;
}
