import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import {
  planBulkDeleteAssignedPortions,
  planBulkRecitationAssignments,
  planClearAllStudentsPortalData,
} from './bulkAssign.ts';
import type { Recitation, Revision, Student } from './types.ts';

function makeStudent(id: string, rollNo: number, status: 'active' | 'archived' = 'active'): Student {
  const now = '2026-11-01T00:00:00.000Z';
  return {
    id,
    name: `Student ${rollNo}`,
    nameLower: `student ${rollNo}`,
    rollNo,
    admissionNo: String(200 + rollNo),
    className: '',
    phone: '',
    notes: '',
    startDate: '2026-11-01',
    status,
    archivedAt: status === 'archived' ? now : null,
    createdAt: now,
    updatedAt: now,
  };
}

describe('Bulk recitation portion assignment', () => {
  const students: Student[] = [
    makeStudent('s1', 1, 'active'),
    makeStudent('s2', 2, 'active'),
    makeStudent('s3', 3, 'archived'),
  ];

  it('assigns the same portion to all active students and ignores archived students', () => {
    let seq = 0;
    const plan = planBulkRecitationAssignments(
      students,
      [],
      { date: '2026-11-27', fromVerse: 143, toVerse: 152, type: 'new' },
      '2026-11-26T10:00:00.000Z',
      () => `rec-${++seq}`,
    );

    assert.equal(plan.createdCount, 2);
    assert.equal(plan.updatedCount, 0);
    assert.equal(plan.nextRecitations.length, 2);
    assert.deepEqual(
      plan.nextRecitations.map((r) => [r.studentId, r.date, r.fromVerse, r.toVerse, r.result]),
      [
        ['s1', '2026-11-27', 143, 152, 'pending'],
        ['s2', '2026-11-27', 143, 152, 'pending'],
      ],
    );
  });

  it('updates an existing unlocked pending recitation on the same date instead of duplicating', () => {
    const existing: Recitation[] = [
      {
        id: 'rec-old',
        studentId: 's1',
        date: '2026-11-27',
        fromVerse: 113,
        toVerse: 122,
        type: 'new',
        result: 'pending',
        locked: false,
        remarks: '',
        mistakeVerses: [],
        audioBlobKey: null,
        audioDurationSec: null,
        createdAt: '2026-11-26T08:00:00.000Z',
        updatedAt: '2026-11-26T08:00:00.000Z',
      },
    ];

    let seq = 0;
    const plan = planBulkRecitationAssignments(
      students,
      existing,
      { date: '2026-11-27', fromVerse: 158, toVerse: 163, type: 'revision' },
      '2026-11-26T11:00:00.000Z',
      () => `rec-new-${++seq}`,
    );

    assert.equal(plan.updatedCount, 1);
    assert.equal(plan.createdCount, 1);
    assert.equal(plan.nextRecitations.length, 2);

    const s1Rec = plan.nextRecitations.find((r) => r.studentId === 's1')!;
    assert.equal(s1Rec.id, 'rec-old');
    assert.equal(s1Rec.fromVerse, 158);
    assert.equal(s1Rec.toVerse, 163);
    assert.equal(s1Rec.type, 'revision');
  });

  it('deletes all unlocked pending assigned portions across all students and preserves completed records', () => {
    const existing: Recitation[] = [
      {
        id: 'rec-pending-1',
        studentId: 's1',
        date: '2026-11-27',
        fromVerse: 113,
        toVerse: 122,
        type: 'new',
        result: 'pending',
        locked: false,
        remarks: '',
        mistakeVerses: [],
        audioBlobKey: null,
        audioDurationSec: null,
        createdAt: '2026-11-26T08:00:00.000Z',
        updatedAt: '2026-11-26T08:00:00.000Z',
      },
      {
        id: 'rec-pending-2',
        studentId: 's1',
        date: '2026-11-28',
        fromVerse: 123,
        toVerse: 130,
        type: 'new',
        result: 'pending',
        locked: false,
        remarks: '',
        mistakeVerses: [],
        audioBlobKey: null,
        audioDurationSec: null,
        createdAt: '2026-11-26T08:00:00.000Z',
        updatedAt: '2026-11-26T08:00:00.000Z',
      },
      {
        id: 'rec-pending-3',
        studentId: 's2',
        date: '2026-11-28',
        fromVerse: 113,
        toVerse: 122,
        type: 'revision',
        result: 'pending',
        locked: false,
        remarks: '',
        mistakeVerses: [],
        audioBlobKey: null,
        audioDurationSec: null,
        createdAt: '2026-11-26T08:00:00.000Z',
        updatedAt: '2026-11-26T08:00:00.000Z',
      },
      {
        id: 'rec-approved',
        studentId: 's2',
        date: '2026-11-26',
        fromVerse: 100,
        toVerse: 112,
        type: 'new',
        result: 'approved',
        locked: true,
        remarks: '',
        mistakeVerses: [],
        audioBlobKey: null,
        audioDurationSec: null,
        createdAt: '2026-11-26T08:00:00.000Z',
        updatedAt: '2026-11-26T08:00:00.000Z',
      },
      {
        id: 'rec-correction',
        studentId: 's3',
        date: '2026-11-26',
        fromVerse: 100,
        toVerse: 112,
        type: 'new',
        result: 'needs_correction',
        locked: true,
        remarks: 'Check verse 105',
        mistakeVerses: [105],
        audioBlobKey: null,
        audioDurationSec: null,
        createdAt: '2026-11-26T08:00:00.000Z',
        updatedAt: '2026-11-26T08:00:00.000Z',
      },
    ];

    const plan = planBulkDeleteAssignedPortions(existing);
    assert.equal(plan.deletedRecitations.length, 3);
    assert.equal(plan.affectedStudentCount, 2);
    assert.deepEqual(
      plan.deletedRecitations.map((r) => r.id),
      ['rec-pending-1', 'rec-pending-2', 'rec-pending-3'],
    );
    assert.deepEqual(
      plan.nextRecitations.map((r) => r.id),
      ['rec-approved', 'rec-correction'],
    );
  });

  it('returns empty deletion plan when no pending assigned portions exist', () => {
    const plan = planBulkDeleteAssignedPortions([]);
    assert.equal(plan.deletedRecitations.length, 0);
    assert.equal(plan.affectedStudentCount, 0);
    assert.equal(plan.nextRecitations.length, 0);
  });

  it('clears all completed, needs_correction, pending, overdue, not_recited, audio, and revision data for a fresh student portal', () => {
    const existingRecitations: Recitation[] = [
      {
        id: 'rec-approved',
        studentId: 's1',
        date: '2026-11-26',
        fromVerse: 1,
        toVerse: 10,
        type: 'new',
        result: 'approved',
        locked: true,
        remarks: '',
        mistakeVerses: [],
        audioBlobKey: 'aud_1',
        audioDurationSec: 12,
        createdAt: '2026-11-26T08:00:00.000Z',
        updatedAt: '2026-11-26T08:00:00.000Z',
      },
      {
        id: 'rec-correction',
        studentId: 's2',
        date: '2026-11-27',
        fromVerse: 11,
        toVerse: 20,
        type: 'new',
        result: 'needs_correction',
        locked: true,
        remarks: 'Fix verse 15',
        mistakeVerses: [15],
        audioBlobKey: null,
        audioDurationSec: null,
        createdAt: '2026-11-27T08:00:00.000Z',
        updatedAt: '2026-11-27T08:00:00.000Z',
      },
      {
        id: 'rec-overdue-pending',
        studentId: 's3',
        date: '2026-11-20',
        fromVerse: 21,
        toVerse: 30,
        type: 'new',
        result: 'pending',
        locked: false,
        remarks: '',
        mistakeVerses: [],
        audioBlobKey: null,
        audioDurationSec: null,
        createdAt: '2026-11-20T08:00:00.000Z',
        updatedAt: '2026-11-20T08:00:00.000Z',
      },
      {
        id: 'rec-not-recited',
        studentId: 's1',
        date: '2026-11-25',
        fromVerse: 31,
        toVerse: 40,
        type: 'revision',
        result: 'not_recited',
        locked: false,
        remarks: '',
        mistakeVerses: [],
        audioBlobKey: 'aud_2',
        audioDurationSec: 5,
        createdAt: '2026-11-25T08:00:00.000Z',
        updatedAt: '2026-11-25T08:00:00.000Z',
      },
    ];
    const existingRevisions: Revision[] = [
      {
        id: 'rev-1',
        studentId: 's1',
        fromVerse: 1,
        toVerse: 10,
        dueDate: '2026-11-29',
        stage: 1,
        done: false,
      },
    ];

    const plan = planClearAllStudentsPortalData(existingRecitations, existingRevisions);
    assert.equal(plan.deletedRecitations.length, 4);
    assert.equal(plan.deletedRevisions.length, 1);
    assert.equal(plan.totalDeletedCount, 5);
    assert.equal(plan.affectedStudentCount, 3);
    assert.deepEqual(plan.audioKeys, ['aud_1', 'aud_2']);
  });
});

