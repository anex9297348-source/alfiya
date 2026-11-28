import type { Recitation, RecitationType, Revision, Student } from './types';

export interface BulkAssignInput {
  date: string;
  fromVerse: number;
  toVerse: number;
  type: RecitationType;
}

export interface BulkAssignPlan {
  nextRecitations: Recitation[];
  changedRecitations: Recitation[];
  createdCount: number;
  updatedCount: number;
}

/**
 * Pure planner that assigns the same verse portion to all active students for a given date.
 * - Ignores archived students.
 * - If an active student already has an unlocked `pending` recitation on `input.date`,
 *   updates that pending recitation in place to avoid duplicate pending rows.
 * - Otherwise creates a new `pending` recitation for that student on `input.date`.
 */
export function planBulkRecitationAssignments(
  students: readonly Student[],
  existingRecitations: readonly Recitation[],
  input: BulkAssignInput,
  nowIso: string,
  createId: () => string,
): BulkAssignPlan {
  const activeStudents = students.filter((s) => s.status === 'active');
  const nextRecitations = [...existingRecitations];
  const changedRecitations: Recitation[] = [];
  let createdCount = 0;
  let updatedCount = 0;

  for (const stu of activeStudents) {
    const existingPendingIdx = nextRecitations.findIndex(
      (r) =>
        r.studentId === stu.id &&
        r.date === input.date &&
        r.result === 'pending',
    );

    if (existingPendingIdx >= 0) {
      const updated: Recitation = {
        ...nextRecitations[existingPendingIdx],
        fromVerse: input.fromVerse,
        toVerse: input.toVerse,
        type: input.type,
        updatedAt: nowIso,
      };
      nextRecitations[existingPendingIdx] = updated;
      changedRecitations.push(updated);
      updatedCount++;
    } else {
      const created: Recitation = {
        id: createId(),
        studentId: stu.id,
        date: input.date,
        fromVerse: input.fromVerse,
        toVerse: input.toVerse,
        type: input.type,
        result: 'pending',
        locked: false,
        remarks: '',
        mistakeVerses: [],
        audioBlobKey: null,
        audioDurationSec: null,
        createdAt: nowIso,
        updatedAt: nowIso,
      };
      nextRecitations.push(created);
      changedRecitations.push(created);
      createdCount++;
    }
  }

  return {
    nextRecitations,
    changedRecitations,
    createdCount,
    updatedCount,
  };
}

export interface BulkDeleteAssignedPlan {
  nextRecitations: Recitation[];
  deletedRecitations: Recitation[];
  affectedStudentCount: number;
}

/**
 * Pure planner that removes all unlocked pending (assigned) recitation portions
 * across all students while preserving completed, needs-correction, and locked records.
 */
export function planBulkDeleteAssignedPortions(
  existingRecitations: readonly Recitation[],
): BulkDeleteAssignedPlan {
  const nextRecitations: Recitation[] = [];
  const deletedRecitations: Recitation[] = [];
  const affectedStudentIds = new Set<string>();

  for (const rec of existingRecitations) {
    if (rec.result === 'pending') {
      deletedRecitations.push(rec);
      affectedStudentIds.add(rec.studentId);
    } else {
      nextRecitations.push(rec);
    }
  }

  return {
    nextRecitations,
    deletedRecitations,
    affectedStudentCount: affectedStudentIds.size,
  };
}

export interface ClearAllPortalDataPlan {
  deletedRecitations: Recitation[];
  deletedRevisions: Revision[];
  audioKeys: string[];
  totalDeletedCount: number;
  affectedStudentCount: number;
}

/**
 * Pure planner that wipes all student recitation & revision data
 * (completed, needs correction, not recited, pending, overdue, locked or unlocked)
 * so the portal becomes fresh while keeping student profiles intact.
 */
export function planClearAllStudentsPortalData(
  existingRecitations: readonly Recitation[],
  existingRevisions: readonly Revision[],
): ClearAllPortalDataPlan {
  const deletedRecitations = [...existingRecitations];
  const deletedRevisions = [...existingRevisions];
  const audioKeys = deletedRecitations
    .map((r) => r.audioBlobKey)
    .filter((k): k is string => Boolean(k));

  const affectedStudentIds = new Set<string>();
  for (const rec of deletedRecitations) affectedStudentIds.add(rec.studentId);
  for (const rev of deletedRevisions) affectedStudentIds.add(rev.studentId);

  return {
    deletedRecitations,
    deletedRevisions,
    audioKeys,
    totalDeletedCount: deletedRecitations.length + deletedRevisions.length,
    affectedStudentCount: affectedStudentIds.size,
  };
}


