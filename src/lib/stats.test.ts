import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import {
  computeDashboardStats,
  computeRevisionEffectsOnApproval,
  getDueRevisions,
  getOpenCorrectionRecitations,
  getRecitationsForDate,
  getStudentRowStatus,
  matchesStudentSearch,
  sortStudentsByRollNo,
} from './stats.ts';
import type { Recitation, Revision, Student } from './types.ts';
import { countApprovedVerses } from './verses.ts';

function makeStudent(overrides: Partial<Student> & { id: string; name: string; rollNo: number }): Student {
  const now = '2026-04-01T00:00:00.000Z';
  return {
    id: overrides.id,
    name: overrides.name,
    nameLower: overrides.name.toLocaleLowerCase(),
    rollNo: overrides.rollNo,
    admissionNo: overrides.admissionNo ?? String(300 + overrides.rollNo),
    className: overrides.className ?? 'Hifz A',
    phone: overrides.phone ?? '',
    notes: overrides.notes ?? '',
    startDate: overrides.startDate ?? '2026-01-01',
    status: overrides.status ?? 'active',
    archivedAt: overrides.archivedAt ?? null,
    createdAt: overrides.createdAt ?? now,
    updatedAt: overrides.updatedAt ?? now,
  };
}

function makeRecitation(
  overrides: Partial<Recitation> & { id: string; studentId: string; date: string },
): Recitation {
  const now = `${overrides.date}T10:00:00.000Z`;
  return {
    id: overrides.id,
    studentId: overrides.studentId,
    date: overrides.date,
    fromVerse: overrides.fromVerse ?? 113,
    toVerse: overrides.toVerse ?? 142,
    type: overrides.type ?? 'new',
    result: overrides.result ?? 'pending',
    locked: overrides.locked ?? false,
    remarks: overrides.remarks ?? '',
    mistakeVerses: overrides.mistakeVerses ?? [],
    audioBlobKey: overrides.audioBlobKey ?? null,
    audioDurationSec: overrides.audioDurationSec ?? 0,
    createdAt: overrides.createdAt ?? now,
    updatedAt: overrides.updatedAt ?? now,
  };
}

describe('Dashboard stats & recitation queries', () => {
  const today = '2026-04-15';
  const yesterday = '2026-04-14';
  const tomorrow = '2026-04-16';

  const students: Student[] = [
    makeStudent({ id: 's1', name: 'Amina', rollNo: 1, admissionNo: '297' }),
    makeStudent({ id: 's2', name: 'Fathima', rollNo: 2, admissionNo: '301' }),
    makeStudent({ id: 's3', name: 'മുഹമ്മദ് റാഷിദ്', rollNo: 3, admissionNo: '305' }),
    makeStudent({ id: 's4', name: 'Archived Student', rollNo: 4, admissionNo: '399', status: 'archived' }),
  ];

  it('carries overdue pending recitations into today, but not into other dates', () => {
    const recitations: Recitation[] = [
      makeRecitation({ id: 'r1', studentId: 's1', date: yesterday, result: 'pending' }),
      makeRecitation({ id: 'r2', studentId: 's2', date: today, result: 'approved', locked: true }),
      makeRecitation({ id: 'r3', studentId: 's3', date: yesterday, result: 'approved', locked: true }),
      makeRecitation({ id: 'r4', studentId: 's4', date: today, result: 'pending' }), // archived ignored
    ];

    const forToday = getRecitationsForDate(students, recitations, today, today);
    assert.equal(forToday.length, 2);
    assert.equal(forToday[0].recitation.id, 'r1');
    assert.equal(forToday[0].isOverdue, true);
    assert.equal(forToday[1].recitation.id, 'r2');
    assert.equal(forToday[1].isOverdue, false);

    const forTomorrow = getRecitationsForDate(students, recitations, tomorrow, today);
    assert.equal(forTomorrow.length, 0);

    const forYesterday = getRecitationsForDate(students, recitations, yesterday, today);
    assert.equal(forYesterday.length, 2);
    assert.equal(forYesterday.every((item) => !item.isOverdue), true);
  });

  it('computes all 6 dashboard summary card counts accurately', () => {
    const recitations: Recitation[] = [
      makeRecitation({ id: 'r1', studentId: 's1', date: yesterday, result: 'pending' }), // overdue -> pending today
      makeRecitation({ id: 'r2', studentId: 's2', date: today, result: 'approved', locked: true }), // completed today
      makeRecitation({ id: 'r3', studentId: 's3', date: today, result: 'not_recited', locked: true }), // counts as pending today
      makeRecitation({
        id: 'r4',
        studentId: 's1',
        date: '2026-04-10',
        result: 'needs_correction',
        updatedAt: '2026-04-10T12:00:00.000Z',
      }),
    ];
    const revisions: Revision[] = [
      { id: 'rev1', studentId: 's2', fromVerse: 113, toVerse: 142, dueDate: today, stage: 1, done: false },
      { id: 'rev2', studentId: 's2', fromVerse: 143, toVerse: 157, dueDate: yesterday, stage: 2, done: false },
      { id: 'rev3', studentId: 's3', fromVerse: 113, toVerse: 142, dueDate: tomorrow, stage: 1, done: false },
      { id: 'rev4', studentId: 's1', fromVerse: 113, toVerse: 142, dueDate: yesterday, stage: 1, done: true },
    ];

    const stats = computeDashboardStats(students, recitations, revisions, today);
    assert.equal(stats.totalStudents, 3);
    assert.equal(stats.todaysRecitations, 3);
    assert.equal(stats.completed, 1);
    assert.equal(stats.pending, 2);
    assert.equal(stats.correctionsNeeded, 1);
    assert.equal(stats.revisionDue, 1); // deduplicated per student (s2)
  });

  it('counts today needs_correction recitations as both completed and needing correction', () => {
    const recitations: Recitation[] = [
      makeRecitation({
        id: 'r-nc',
        studentId: 's1',
        date: today,
        fromVerse: 113,
        toVerse: 122,
        result: 'needs_correction',
        remarks: 'Check pronunciation on verse 115',
      }),
    ];
    const stats = computeDashboardStats(students, recitations, [], today);
    assert.equal(stats.todaysRecitations, 1);
    assert.equal(stats.completed, 1);
    assert.equal(stats.correctionsNeeded, 1);
    assert.equal(stats.pending, 0);
    assert.equal(countApprovedVerses(recitations), 10);
  });

  it('clears open correction once a newer recitation is approved', () => {
    const recitations: Recitation[] = [
      makeRecitation({
        id: 'r1',
        studentId: 's1',
        date: '2026-04-10',
        result: 'needs_correction',
        updatedAt: '2026-04-10T10:00:00.000Z',
      }),
      makeRecitation({
        id: 'r2',
        studentId: 's1',
        date: '2026-04-12',
        result: 'approved',
        updatedAt: '2026-04-12T10:00:00.000Z',
      }),
    ];
    assert.equal(getOpenCorrectionRecitations(students, recitations).length, 0);
  });

  it('filters due revisions and sorts by dueDate then rollNo', () => {
    const revisions: Revision[] = [
      { id: 'rev1', studentId: 's2', fromVerse: 113, toVerse: 142, dueDate: today, stage: 1, done: false },
      { id: 'rev2', studentId: 's1', fromVerse: 113, toVerse: 142, dueDate: yesterday, stage: 1, done: false },
      { id: 'rev3', studentId: 's3', fromVerse: 113, toVerse: 142, dueDate: tomorrow, stage: 1, done: false },
    ];
    const due = getDueRevisions(students, revisions, today);
    assert.deepEqual(
      due.map((d) => [d.revision.id, d.isOverdue]),
      [
        ['rev2', true],
        ['rev1', false],
      ],
    );
  });

  it('matches student search by English name, Malayalam name, rollNo, and admissionNo', () => {
    assert.equal(matchesStudentSearch(students[0], 'ami'), true);
    assert.equal(matchesStudentSearch(students[0], '297'), true);
    assert.equal(matchesStudentSearch(students[1], '2'), true);
    assert.equal(matchesStudentSearch(students[2], 'റാഷിദ്'), true);
    assert.equal(matchesStudentSearch(students[0], 'xyz'), false);

    const sorted = sortStudentsByRollNo([students[2], students[0], students[1]]);
    assert.deepEqual(sorted.map((s) => s.rollNo), [1, 2, 3]);
  });

  it('creates spaced-repetition revisions across stages 1 -> 2 -> 3 -> 4 and stops after stage 4', () => {
    let seq = 0;
    const nextId = () => `rev-${++seq}`;

    // Stage 0 -> 1 (+7 days)
    const newRec = makeRecitation({ id: 'n1', studentId: 's1', date: '2026-04-01', type: 'new', result: 'approved' });
    const stage1 = computeRevisionEffectsOnApproval(newRec, [], '2026-04-01', nextId);
    assert.deepEqual(stage1.markDoneIds, []);
    assert.ok(stage1.newRevision);
    assert.equal(stage1.newRevision.stage, 1);
    assert.equal(stage1.newRevision.dueDate, '2026-04-08');

    // Stage 1 -> 2 (+14 days)
    const revRec1 = makeRecitation({ id: 'rv1', studentId: 's1', date: '2026-04-08', type: 'revision', result: 'approved' });
    const stage2 = computeRevisionEffectsOnApproval(revRec1, [stage1.newRevision], '2026-04-08', nextId);
    assert.deepEqual(stage2.markDoneIds, ['rev-1']);
    assert.ok(stage2.newRevision);
    assert.equal(stage2.newRevision.stage, 2);
    assert.equal(stage2.newRevision.dueDate, '2026-04-22');

    // Stage 2 -> 3 (+30 days)
    const stage3 = computeRevisionEffectsOnApproval(revRec1, [stage2.newRevision], '2026-04-22', nextId);
    assert.equal(stage3.newRevision?.stage, 3);
    assert.equal(stage3.newRevision?.dueDate, '2026-05-22');

    // Stage 3 -> 4 (+60 days)
    const stage4 = computeRevisionEffectsOnApproval(revRec1, [stage3.newRevision!], '2026-05-22', nextId);
    assert.equal(stage4.newRevision?.stage, 4);
    assert.equal(stage4.newRevision?.dueDate, '2026-07-21');

    // Stage 4 -> done, no further revision created
    const after4 = computeRevisionEffectsOnApproval(revRec1, [stage4.newRevision!], '2026-07-21', nextId);
    assert.deepEqual(after4.markDoneIds, [stage4.newRevision!.id]);
    assert.equal(after4.newRevision, null);
  });

  it('computes student row status badges accurately for completed, needs_correction, and overdue/not_recited', () => {
    const recitations: Recitation[] = [
      makeRecitation({ id: 'a1', studentId: 's1', date: today, result: 'approved', locked: true }),
      makeRecitation({ id: 'nc1', studentId: 's2', date: today, result: 'needs_correction' }),
      makeRecitation({ id: 'od1', studentId: 's3', date: yesterday, result: 'pending' }),
    ];

    assert.equal(getStudentRowStatus('s1', recitations, today), 'completed');
    assert.equal(getStudentRowStatus('s2', recitations, today), 'completed_needs_correction');
    assert.equal(getStudentRowStatus('s3', recitations, today), 'overdue_not_completed');

    // Explicit not_recited today also maps to overdue_not_completed
    const notRecitedRecs = [
      makeRecitation({ id: 'nr1', studentId: 's1', date: today, result: 'not_recited', locked: true }),
    ];
    assert.equal(getStudentRowStatus('s1', notRecitedRecs, today), 'overdue_not_completed');

    // Scheduled for today or tomorrow (still pending) shows no badge yet
    const todayPendingRecs = [
      makeRecitation({ id: 'tp1', studentId: 's1', date: today, result: 'pending' }),
      makeRecitation({ id: 'fp1', studentId: 's2', date: tomorrow, result: 'pending' }),
    ];
    assert.equal(getStudentRowStatus('s1', todayPendingRecs, today), null);
    assert.equal(getStudentRowStatus('s2', todayPendingRecs, today), null);
    assert.equal(getStudentRowStatus('s3', [], today), null);
  });
});
