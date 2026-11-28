import { REVISION_INTERVALS_DAYS } from './config';
import { addDays } from './dates';
import type { Recitation, Revision, RevisionStage, Student } from './types';

export interface DashboardCounts {
  totalStudents: number;
  todaysRecitations: number;
  completed: number;
  pending: number;
  correctionsNeeded: number;
  revisionDue: number;
}

export interface DecoratedRecitation {
  recitation: Recitation;
  student: Student;
  isOverdue: boolean;
}

export interface DecoratedRevision {
  revision: Revision;
  student: Student;
  isOverdue: boolean;
}

function recitationSortKey(r: Recitation): string {
  return `${r.date}|${r.updatedAt}|${r.createdAt}`;
}

export function getActiveStudentMap(students: readonly Student[]): Map<string, Student> {
  const map = new Map<string, Student>();
  for (const s of students) {
    if (s.status === 'active') {
      map.set(s.id, s);
    }
  }
  return map;
}

/**
 * Returns recitations for `selectedDate`.
 * When `selectedDate === today`, past-dated recitations still `pending` are carried in with `isOverdue: true`.
 */
export function getRecitationsForDate(
  students: readonly Student[],
  recitations: readonly Recitation[],
  selectedDate: string,
  today: string,
): DecoratedRecitation[] {
  const activeMap = getActiveStudentMap(students);
  const includeOverdue = selectedDate === today;
  const list: DecoratedRecitation[] = [];

  for (const r of recitations) {
    const student = activeMap.get(r.studentId);
    if (!student) continue;

    if (r.date === selectedDate) {
      list.push({ recitation: r, student, isOverdue: false });
    } else if (includeOverdue && r.date < today && r.result === 'pending') {
      list.push({ recitation: r, student, isOverdue: true });
    }
  }

  return list.sort((a, b) => {
    if (a.isOverdue !== b.isOverdue) return a.isOverdue ? -1 : 1;
    if (a.student.rollNo !== b.student.rollNo) return a.student.rollNo - b.student.rollNo;
    return a.recitation.date.localeCompare(b.recitation.date);
  });
}

/**
 * Returns active students whose latest non-pending recitation (or latest overall recitation)
 * is `needs_correction` and has not yet been approved again.
 */
export function getOpenCorrectionRecitations(
  students: readonly Student[],
  recitations: readonly Recitation[],
): DecoratedRecitation[] {
  const activeMap = getActiveStudentMap(students);
  const byStudent = new Map<string, Recitation[]>();

  for (const r of recitations) {
    if (!activeMap.has(r.studentId)) continue;
    const arr = byStudent.get(r.studentId) ?? [];
    arr.push(r);
    byStudent.set(r.studentId, arr);
  }

  const results: DecoratedRecitation[] = [];
  for (const [studentId, list] of byStudent.entries()) {
    const reviewed = list
      .filter((r) => r.result !== 'pending')
      .sort((a, b) => recitationSortKey(b).localeCompare(recitationSortKey(a)));
    if (reviewed.length > 0 && reviewed[0].result === 'needs_correction') {
      const student = activeMap.get(studentId)!;
      results.push({
        recitation: reviewed[0],
        student,
        isOverdue: false,
      });
    }
  }

  return results.sort((a, b) => a.student.rollNo - b.student.rollNo);
}

/**
 * Returns active due (today or overdue) undone revision items.
 */
export function getDueRevisions(
  students: readonly Student[],
  revisions: readonly Revision[],
  today: string,
): DecoratedRevision[] {
  const activeMap = getActiveStudentMap(students);
  const list: DecoratedRevision[] = [];

  for (const rev of revisions) {
    if (rev.done) continue;
    if (rev.dueDate > today) continue;
    const student = activeMap.get(rev.studentId);
    if (!student) continue;
    list.push({
      revision: rev,
      student,
      isOverdue: rev.dueDate < today,
    });
  }

  return list.sort((a, b) => {
    if (a.revision.dueDate !== b.revision.dueDate) {
      return a.revision.dueDate.localeCompare(b.revision.dueDate);
    }
    return a.student.rollNo - b.student.rollNo;
  });
}

/**
 * Pure computation of the 6 Dashboard summary cards. Always uses `today`.
 */
export function computeDashboardStats(
  students: readonly Student[],
  recitations: readonly Recitation[],
  revisions: readonly Revision[],
  today: string,
): DashboardCounts {
  const activeStudents = students.filter((s) => s.status === 'active');
  const todayList = getRecitationsForDate(students, recitations, today, today);

  const uniqueTodayStudents = new Set(todayList.map((item) => item.student.id));
  const completed = todayList.filter(
    (item) =>
      item.recitation.result === 'approved' ||
      item.recitation.result === 'needs_correction',
  ).length;
  const pending = todayList.filter(
    (item) =>
      item.recitation.result === 'pending' || item.recitation.result === 'not_recited',
  ).length;

  const corrections = getOpenCorrectionRecitations(students, recitations);
  const dueRevs = getDueRevisions(students, revisions, today);
  const uniqueRevisionDueStudents = new Set(dueRevs.map((item) => item.student.id));

  return {
    totalStudents: activeStudents.length,
    todaysRecitations: uniqueTodayStudents.size,
    completed,
    pending,
    correctionsNeeded: corrections.length,
    revisionDue: uniqueRevisionDueStudents.size,
  };
}

export function getStudentLastRecitation(
  studentId: string,
  recitations: readonly Recitation[],
): Recitation | null {
  const reviewed = recitations
    .filter((r) => r.studentId === studentId && r.result !== 'pending')
    .sort((a, b) => recitationSortKey(b).localeCompare(recitationSortKey(a)));
  return reviewed[0] ?? null;
}

export function getStudentNextRecitation(
  studentId: string,
  recitations: readonly Recitation[],
  today: string,
): Recitation | null {
  const pending = recitations
    .filter((r) => r.studentId === studentId && r.result === 'pending')
    .sort((a, b) => a.date.localeCompare(b.date));
  if (pending.length === 0) return null;
  const upcoming = pending.find((r) => r.date >= today);
  return upcoming ?? pending[0];
}

export function getStudentOpenCorrection(
  studentId: string,
  recitations: readonly Recitation[],
): Recitation | null {
  const last = getStudentLastRecitation(studentId, recitations);
  if (last && last.result === 'needs_correction') return last;
  return null;
}

export type StudentRowStatus =
  | 'completed'
  | 'completed_needs_correction'
  | 'overdue_not_completed'
  | null;

/**
 * Computes the status badge for a student row in the Students list:
 * - 'completed' (dark green box): completed/approved recitation
 * - 'completed_needs_correction' (light green box): completed with needs_correction
 * - 'overdue_not_completed' (red box): missed a scheduled past date (still pending) or marked not_recited
 * - null: no recitation yet, or only pending for today/future
 */
export function getStudentRowStatus(
  studentId: string,
  recitations: readonly Recitation[],
  todayDate: string,
): StudentRowStatus {
  const stuRecs = recitations.filter((r) => r.studentId === studentId);
  if (stuRecs.length === 0) return null;

  const todayReviewed = stuRecs
    .filter((r) => r.date === todayDate && r.result !== 'pending')
    .sort((a, b) => recitationSortKey(b).localeCompare(recitationSortKey(a)));

  if (todayReviewed.length > 0) {
    const res = todayReviewed[0].result;
    if (res === 'approved') return 'completed';
    if (res === 'needs_correction') return 'completed_needs_correction';
    if (res === 'not_recited') return 'overdue_not_completed';
  }

  const hasOverduePending = stuRecs.some(
    (r) => r.date < todayDate && r.result === 'pending',
  );
  if (hasOverduePending) {
    return 'overdue_not_completed';
  }

  const hasTodayPending = stuRecs.some(
    (r) => r.date === todayDate && r.result === 'pending',
  );
  if (hasTodayPending) {
    return null;
  }

  const pastReviewed = stuRecs
    .filter((r) => r.date <= todayDate && r.result !== 'pending')
    .sort((a, b) => recitationSortKey(b).localeCompare(recitationSortKey(a)));

  if (pastReviewed.length > 0) {
    const res = pastReviewed[0].result;
    if (res === 'approved') return 'completed';
    if (res === 'needs_correction') return 'completed_needs_correction';
    if (res === 'not_recited') return 'overdue_not_completed';
  }

  return null;
}

/**
 * Matches student name, rollNo, or admissionNo. Case-insensitive, partial match, English & Malayalam safe.
 */
export function matchesStudentSearch(student: Student, query: string): boolean {
  const q = query.trim().toLocaleLowerCase();
  if (!q) return true;
  if (student.nameLower.includes(q) || student.name.toLocaleLowerCase().includes(q)) {
    return true;
  }
  if (String(student.rollNo).includes(q)) return true;
  if (student.admissionNo.toLocaleLowerCase().includes(q)) return true;
  return false;
}

export function sortStudentsByRollNo(students: readonly Student[]): Student[] {
  return [...students].sort((a, b) => {
    if (a.rollNo !== b.rollNo) return a.rollNo - b.rollNo;
    return a.nameLower.localeCompare(b.nameLower);
  });
}

/**
 * Computes revision updates when a recitation is marked approved.
 * - New recitation approved -> create stage 1 revision due in 7 days (REVISION_INTERVALS_DAYS[0]).
 * - Revision recitation approved -> mark matching undone revision done, and if stage < 4 create stage+1
 *   due in REVISION_INTERVALS_DAYS[nextStage - 1] days (14, 30, 60). Stops after stage 4.
 */
export function computeRevisionEffectsOnApproval(
  recitation: Recitation,
  existingRevisions: readonly Revision[],
  approvalDate: string,
  createId: () => string,
): {
  markDoneIds: string[];
  newRevision: Revision | null;
} {
  if (recitation.result !== 'approved') {
    return { markDoneIds: [], newRevision: null };
  }

  if (recitation.type === 'new') {
    const dueDate = addDays(approvalDate, REVISION_INTERVALS_DAYS[0]);
    return {
      markDoneIds: [],
      newRevision: {
        id: createId(),
        studentId: recitation.studentId,
        fromVerse: recitation.fromVerse,
        toVerse: recitation.toVerse,
        dueDate,
        stage: 1,
        done: false,
      },
    };
  }

  // Revision approved: find matching undone revision for same student & range (or earliest undone)
  const matching = existingRevisions
    .filter(
      (rev) =>
        !rev.done &&
        rev.studentId === recitation.studentId &&
        rev.fromVerse === recitation.fromVerse &&
        rev.toVerse === recitation.toVerse,
    )
    .sort((a, b) => a.stage - b.stage);

  const fallback =
    matching.length > 0
      ? matching[0]
      : existingRevisions
          .filter((rev) => !rev.done && rev.studentId === recitation.studentId)
          .sort((a, b) => a.dueDate.localeCompare(b.dueDate))[0];

  if (!fallback) {
    return { markDoneIds: [], newRevision: null };
  }

  const markDoneIds = [fallback.id];
  if (fallback.stage >= 4) {
    return { markDoneIds, newRevision: null };
  }

  const nextStage = (fallback.stage + 1) as RevisionStage;
  const intervalDays = REVISION_INTERVALS_DAYS[nextStage - 1];
  const dueDate = addDays(approvalDate, intervalDays);

  return {
    markDoneIds,
    newRevision: {
      id: createId(),
      studentId: recitation.studentId,
      fromVerse: fallback.fromVerse,
      toVerse: fallback.toVerse,
      dueDate,
      stage: nextStage,
      done: false,
    },
  };
}
