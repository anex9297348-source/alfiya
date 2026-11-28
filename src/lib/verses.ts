import { CHAPTERS, getChaptersForVerseRange, type Chapter } from '../data/chapters';
import { PROGRESS_CHAPTER_NOS, TOTAL_VERSES } from './config';
import type { Recitation, RecitationResult } from './types';

export interface VerseRange {
  fromVerse: number;
  toVerse: number;
}

export interface ChapterProgress {
  chapter: Chapter;
  approvedVerses: number;
  totalVerses: number;
  percent: number;
}

export function clampVerseRange(fromVerse: number, toVerse: number): VerseRange {
  const clampedFrom = Math.max(1, Math.min(TOTAL_VERSES, Math.round(fromVerse)));
  const clampedTo = Math.max(clampedFrom, Math.min(TOTAL_VERSES, Math.round(toVerse)));
  return { fromVerse: clampedFrom, toVerse: clampedTo };
}

export function isValidVerseRange(fromVerse: number, toVerse: number): boolean {
  return (
    Number.isInteger(fromVerse) &&
    Number.isInteger(toVerse) &&
    fromVerse >= 1 &&
    toVerse <= TOTAL_VERSES &&
    fromVerse <= toVerse
  );
}

/**
 * Computes the pre-filled next verse range after reviewing a recitation.
 * - After Approved: next verses of the same length, capped at TOTAL_VERSES (1,002).
 * - After Needs Correction or Not Recited (or Pending): the same range.
 */
export function computeNextVerseRange(
  fromVerse: number,
  toVerse: number,
  result: RecitationResult,
): VerseRange {
  const safe = clampVerseRange(fromVerse, toVerse);
  if (result !== 'approved') {
    return safe;
  }
  if (safe.toVerse >= TOTAL_VERSES) {
    return safe;
  }
  const length = safe.toVerse - safe.fromVerse + 1;
  const nextFrom = Math.min(TOTAL_VERSES, safe.toVerse + 1);
  const nextTo = Math.min(TOTAL_VERSES, nextFrom + length - 1);
  return { fromVerse: nextFrom, toVerse: nextTo };
}

/**
 * Returns the set of unique verse numbers approved for a student across all approved recitations.
 */
export function getApprovedVerseSet(recitations: readonly Recitation[]): Set<number> {
  const set = new Set<number>();
  for (const r of recitations) {
    if (r.result !== 'approved' && r.result !== 'needs_correction') continue;
    const safe = clampVerseRange(r.fromVerse, r.toVerse);
    for (let v = safe.fromVerse; v <= safe.toVerse; v++) {
      set.add(v);
    }
  }
  return set;
}

export function countApprovedVerses(recitations: readonly Recitation[]): number {
  return getApprovedVerseSet(recitations).size;
}

/**
 * Computes chapter-wise progress strictly for PROGRESS_CHAPTER_NOS ([8, 9, 10, 11, 12, 13, 14]).
 */
export function computeTrackedChaptersProgress(
  recitations: readonly Recitation[],
): ChapterProgress[] {
  const approvedSet = getApprovedVerseSet(recitations);

  return PROGRESS_CHAPTER_NOS.map((no) => {
    const chapter = CHAPTERS.find((c) => c.no === no)!;
    const total = chapter.toVerse - chapter.fromVerse + 1;
    let approved = 0;
    for (let v = chapter.fromVerse; v <= chapter.toVerse; v++) {
      if (approvedSet.has(v)) approved++;
    }
    return {
      chapter,
      approvedVerses: approved,
      totalVerses: total,
      percent: total > 0 ? Math.round((approved / total) * 100) : 0,
    };
  });
}

export function getRangeChapterTitles(fromVerse: number, toVerse: number): string[] {
  return getChaptersForVerseRange(fromVerse, toVerse).map((c) => c.titleVocalized);
}

export function getVerseNumbersInRange(fromVerse: number, toVerse: number): number[] {
  const safe = clampVerseRange(fromVerse, toVerse);
  const list: number[] = [];
  for (let v = safe.fromVerse; v <= safe.toVerse; v++) {
    list.push(v);
  }
  return list;
}
