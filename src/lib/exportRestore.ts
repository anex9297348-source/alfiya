import { getRangeChapterTitles } from './verses';
import type { AppSettings, ExportBundle, Recitation, Revision, Student } from './types';

export function buildExportBundle(
  students: Student[],
  recitations: Recitation[],
  revisions: Revision[],
  settings: AppSettings,
): ExportBundle {
  return {
    version: 1,
    exportedAt: new Date().toISOString(),
    students,
    recitations,
    revisions,
    settings: {
      theme: settings.theme,
      language: settings.language,
      notifications: settings.notifications,
    },
  };
}

function escapeCsvCell(value: string | number | boolean | null | undefined): string {
  const str = value === null || value === undefined ? '' : String(value);
  if (/[",\n\r]/.test(str)) {
    return `"${str.replace(/"/g, '""')}"`;
  }
  return str;
}

export function buildStudentsCsv(students: Student[]): string {
  const header = [
    'Roll No',
    'Admission No',
    'Name',
    'Class',
    'Phone',
    'Start Date',
    'Status',
    'Notes',
  ];
  const rows = students.map((s) =>
    [
      s.rollNo,
      s.admissionNo,
      s.name,
      s.className,
      s.phone,
      s.startDate,
      s.status,
      s.notes,
    ]
      .map(escapeCsvCell)
      .join(','),
  );
  return [header.join(','), ...rows].join('\r\n');
}

export function buildRecitationsCsv(
  recitations: Recitation[],
  students: Student[],
): string {
  const studentMap = new Map(students.map((s) => [s.id, s]));
  const header = [
    'Date',
    'Roll No',
    'Admission No',
    'Student Name',
    'From Verse',
    'To Verse',
    'Chapters',
    'Type',
    'Result',
    'Locked',
    'Mistake Verses',
    'Remarks',
  ];
  const rows = recitations.map((r) => {
    const stu = studentMap.get(r.studentId);
    const chapters = getRangeChapterTitles(r.fromVerse, r.toVerse).join(' / ');
    return [
      r.date,
      stu?.rollNo ?? '',
      stu?.admissionNo ?? '',
      stu?.name ?? '',
      r.fromVerse,
      r.toVerse,
      chapters,
      r.type,
      r.result,
      r.locked ? 'Yes' : 'No',
      r.mistakeVerses.join(' '),
      r.remarks,
    ]
      .map(escapeCsvCell)
      .join(',');
  });
  return [header.join(','), ...rows].join('\r\n');
}

export interface RestoreValidationResult {
  ok: boolean;
  bundle?: ExportBundle;
  error?: string;
  counts?: {
    students: number;
    recitations: number;
    revisions: number;
  };
}

export function validateExportBundle(raw: unknown): RestoreValidationResult {
  if (!raw || typeof raw !== 'object') {
    return { ok: false, error: 'Invalid JSON file format.' };
  }
  const obj = raw as Record<string, unknown>;
  if (!Array.isArray(obj.students) || !Array.isArray(obj.recitations) || !Array.isArray(obj.revisions)) {
    return {
      ok: false,
      error: 'Missing required arrays (students, recitations, revisions).',
    };
  }

  for (const s of obj.students) {
    if (!s || typeof s !== 'object') return { ok: false, error: 'Invalid student record.' };
    const st = s as Record<string, unknown>;
    if (typeof st.id !== 'string' || typeof st.name !== 'string') {
      return { ok: false, error: 'Student record missing id or name.' };
    }
  }

  for (const r of obj.recitations) {
    if (!r || typeof r !== 'object') return { ok: false, error: 'Invalid recitation record.' };
    const rec = r as Record<string, unknown>;
    if (
      typeof rec.id !== 'string' ||
      typeof rec.studentId !== 'string' ||
      typeof rec.date !== 'string' ||
      typeof rec.fromVerse !== 'number' ||
      typeof rec.toVerse !== 'number'
    ) {
      return { ok: false, error: 'Recitation record missing required fields.' };
    }
  }

  for (const rev of obj.revisions) {
    if (!rev || typeof rev !== 'object') return { ok: false, error: 'Invalid revision record.' };
    const rv = rev as Record<string, unknown>;
    if (
      typeof rv.id !== 'string' ||
      typeof rv.studentId !== 'string' ||
      typeof rv.dueDate !== 'string'
    ) {
      return { ok: false, error: 'Revision record missing required fields.' };
    }
  }

  const bundle = obj as unknown as ExportBundle;
  return {
    ok: true,
    bundle,
    counts: {
      students: bundle.students.length,
      recitations: bundle.recitations.length,
      revisions: bundle.revisions.length,
    },
  };
}

export function triggerFileDownload(
  content: string,
  fileName: string,
  mimeType: string,
): void {
  const blob = new Blob([content], { type: mimeType });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = fileName;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}
