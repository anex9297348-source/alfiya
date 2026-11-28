import test from 'node:test';
import assert from 'node:assert/strict';
import {
  buildStudentStatusSheet,
  getStudentSheetSnapshot,
  getStudentSheetStatus,
  studentSheetToCsv,
  studentSheetToHtml,
} from './studentSheets';
import type { Recitation, Student } from './types';

function makeStudent(
  id: string,
  rollNo: number,
  name: string,
  status: 'active' | 'archived' = 'active',
): Student {
  return {
    id,
    name,
    nameLower: name.toLowerCase(),
    rollNo,
    admissionNo: `A${rollNo}`,
    className: '',
    phone: '',
    notes: '',
    startDate: '2026-11-01',
    status,
    archivedAt: null,
    createdAt: '2026-11-01T00:00:00.000Z',
    updatedAt: '2026-11-01T00:00:00.000Z',
  };
}

function makeRecitation(
  id: string,
  studentId: string,
  date: string,
  result: Recitation['result'],
  fromVerse = 113,
  toVerse = 122,
): Recitation {
  return {
    id,
    studentId,
    date,
    fromVerse,
    toVerse,
    type: 'new',
    result,
    locked: false,
    remarks: '',
    mistakeVerses: [],
    audioBlobKey: null,
    audioDurationSec: null,
    createdAt: `${date}T08:00:00.000Z`,
    updatedAt: `${date}T09:00:00.000Z`,
  };
}

test('student status sheet logic', async (t) => {
  const today = '2026-11-28';

  await t.test('classifies completed, needs_correction, pending, overdue, and not_completed accurately with fasl & verse range', () => {
    const recs: Recitation[] = [
      makeRecitation('r1', 's1', today, 'approved', 113, 122),
      makeRecitation('r2', 's2', today, 'needs_correction', 8, 14),
      makeRecitation('r3', 's3', today, 'pending', 113, 122),
      makeRecitation('r4', 's4', '2026-11-25', 'pending', 15, 25),
      makeRecitation('r5', 's5', today, 'not_recited', 113, 122),
    ];

    assert.equal(getStudentSheetStatus('s1', recs, today), 'completed');
    assert.equal(getStudentSheetStatus('s2', recs, today), 'needs_correction');
    assert.equal(getStudentSheetStatus('s3', recs, today), 'pending');
    assert.equal(getStudentSheetStatus('s4', recs, today), 'overdue');
    assert.equal(getStudentSheetStatus('s5', recs, today), 'not_completed');
    assert.equal(getStudentSheetStatus('s6', recs, today), 'not_completed');

    const snap1 = getStudentSheetSnapshot('s1', recs, today);
    assert.equal(snap1.fromVerse, 113);
    assert.equal(snap1.toVerse, 122);
    assert.equal(snap1.faslTitle, 'الابْتِدَاءُ');

    const snap6 = getStudentSheetSnapshot('s6', recs, today);
    assert.equal(snap6.fromVerse, null);
    assert.equal(snap6.toVerse, null);
    assert.equal(snap6.faslTitle, null);
  });

  await t.test('builds sorted sheet for active students only and computes accurate summary counts', () => {
    const students: Student[] = [
      makeStudent('s3', 3, 'Zaid'),
      makeStudent('s1', 1, 'Ahmad'),
      makeStudent('s2', 2, 'Bilal'),
      makeStudent('s4', 4, 'Omar'),
      makeStudent('s5', 5, 'Yusuf'),
      makeStudent('s6', 6, 'Archived One', 'archived'),
    ];
    const recs: Recitation[] = [
      makeRecitation('r1', 's1', today, 'approved', 113, 122),
      makeRecitation('r2', 's2', today, 'pending', 113, 122),
      makeRecitation('r3', 's3', '2026-11-20', 'pending', 113, 122),
      makeRecitation('r4', 's4', today, 'needs_correction', 113, 122),
    ];

    const sheet = buildStudentStatusSheet({
      id: 'sheet_1',
      students,
      recitations: recs,
      todayDate: today,
      nowIso: '2026-11-28T10:00:00.000Z',
      source: 'clear_all',
    });

    assert.equal(sheet.rows.length, 5);
    assert.deepEqual(
      sheet.rows.map((r) => [r.rollNo, r.studentName, r.status, r.fromVerse, r.toVerse, r.faslTitle]),
      [
        [1, 'Ahmad', 'completed', 113, 122, 'الابْتِدَاءُ'],
        [2, 'Bilal', 'pending', 113, 122, 'الابْتِدَاءُ'],
        [3, 'Zaid', 'overdue', 113, 122, 'الابْتِدَاءُ'],
        [4, 'Omar', 'needs_correction', 113, 122, 'الابْتِدَاءُ'],
        [5, 'Yusuf', 'not_completed', null, null, null],
      ],
    );
    assert.deepEqual(sheet.counts, {
      total: 5,
      completed: 1,
      needsCorrection: 1,
      pending: 1,
      overdue: 1,
      notCompleted: 1,
    });
  });

  await t.test('exports CSV with Student Name on the left, fasl & verses in the middle, and Status on the right', () => {
    const sheet = buildStudentStatusSheet({
      id: 'sheet_2',
      students: [makeStudent('s1', 1, 'SHADI.V')],
      recitations: [makeRecitation('r1', 's1', today, 'approved', 113, 122)],
      todayDate: today,
      nowIso: '2026-11-28T10:00:00.000Z',
      source: 'manual',
    });

    const csvWithPortion = studentSheetToCsv(
      sheet,
      {
        completed: 'Completed',
        needs_correction: 'Completed (Needs Correction)',
        pending: 'Pending',
        overdue: 'Overdue',
        not_completed: 'Not Completed',
      },
      {
        rollNo: 'Roll No',
        studentName: 'Student Name',
        fasl: 'فصل',
        verses: 'Verses',
        status: 'Current Situation',
      },
      true,
    );

    const lines = csvWithPortion.split('\r\n');
    assert.equal(lines[0], 'Roll No,Student Name,فصل,Verses,Current Situation');
    assert.equal(lines[1], '1,SHADI.V,الابْتِدَاءُ,113–122,Completed');

    const csvCompact = studentSheetToCsv(
      sheet,
      {
        completed: 'Completed',
        needs_correction: 'Completed (Needs Correction)',
        pending: 'Pending',
        overdue: 'Overdue',
        not_completed: 'Not Completed',
      },
      {
        rollNo: 'Roll No',
        studentName: 'Student Name',
        fasl: 'فصل',
        verses: 'Verses',
        status: 'Current Situation',
      },
      false,
    );
    assert.equal(csvCompact.split('\r\n')[0], 'Roll No,Student Name,Current Situation');
    assert.equal(csvCompact.split('\r\n')[1], '1,SHADI.V,Completed');
  });

  await t.test('generates safe standalone HTML sheet with Student Name on left and Status on right', () => {
    const sheet = buildStudentStatusSheet({
      id: 'sheet_3',
      students: [makeStudent('s1', 1, 'A <script>B</script>')],
      recitations: [makeRecitation('r1', 's1', today, 'approved', 113, 122)],
      todayDate: today,
      nowIso: '2026-11-28T10:00:00.000Z',
      source: 'manual',
    });

    const html = studentSheetToHtml(sheet, {
      appTitle: 'Alfiya',
      dateLabel: '28 Nov 2026',
      subtitle: '1 students',
      statusLabels: {
        completed: 'Completed',
        needs_correction: 'Completed (Needs Correction)',
        pending: 'Pending',
        overdue: 'Overdue',
        not_completed: 'Not Completed',
      },
      headers: {
        studentName: 'Student Name',
        faslVerses: 'فصل & Verses',
        verses: 'Verses',
        status: 'Current Situation',
        noPortion: 'Not assigned',
      },
      includePortion: true,
    });

    assert.ok(html.includes('&lt;script&gt;B&lt;/script&gt;'));
    assert.ok(!html.includes('<script>B</script>'));
    assert.ok(html.includes('الابْتِدَاءُ'));
    assert.ok(html.includes('113 – 122'));
    assert.ok(html.indexOf('Student Name') < html.indexOf('Current Situation'));
  });
});
