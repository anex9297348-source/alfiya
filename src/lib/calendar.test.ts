import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import {
  buildCalendarMonthGrid,
  buildScheduledCountsForActiveStudents,
  getMonthFromDateString,
  shiftMonth,
} from './calendar.ts';
import type { Recitation, Student } from './types.ts';

describe('Calendar month grid & date helpers', () => {
  it('always builds a 42-cell grid with accurate today, selected, and scheduled markers', () => {
    const counts = {
      '2026-04-15': 3,
      '2026-04-20': 1,
    };
    const cells = buildCalendarMonthGrid(2026, 3, '2026-04-15', '2026-04-20', counts);

    assert.equal(cells.length, 42);
    // April 1, 2026 is a Wednesday (index 3 in Sunday-first week)
    assert.equal(cells[3].dateStr, '2026-04-01');
    assert.equal(cells[3].inCurrentMonth, true);
    assert.equal(cells[2].inCurrentMonth, false);

    const todayCell = cells.find((c) => c.dateStr === '2026-04-15');
    assert.ok(todayCell);
    assert.equal(todayCell.isToday, true);
    assert.equal(todayCell.isSelected, false);
    assert.equal(todayCell.scheduledCount, 3);

    const selectedCell = cells.find((c) => c.dateStr === '2026-04-20');
    assert.ok(selectedCell);
    assert.equal(selectedCell.isSelected, true);
    assert.equal(selectedCell.isToday, false);
    assert.equal(selectedCell.scheduledCount, 1);
  });

  it('shifts months cleanly across year boundaries', () => {
    assert.deepEqual(getMonthFromDateString('2026-01-12'), { year: 2026, monthIndex: 0 });
    assert.deepEqual(shiftMonth({ year: 2026, monthIndex: 0 }, -1), { year: 2025, monthIndex: 11 });
    assert.deepEqual(shiftMonth({ year: 2026, monthIndex: 11 }, 1), { year: 2027, monthIndex: 0 });
  });

  it('counts scheduled recitations only for active students', () => {
    const students: Student[] = [
      {
        id: 's1',
        name: 'Active',
        nameLower: 'active',
        rollNo: 1,
        admissionNo: '101',
        className: '',
        phone: '',
        notes: '',
        startDate: '2026-01-01',
        status: 'active',
        archivedAt: null,
        createdAt: '2026-01-01T00:00:00.000Z',
        updatedAt: '2026-01-01T00:00:00.000Z',
      },
      {
        id: 's2',
        name: 'Archived',
        nameLower: 'archived',
        rollNo: 2,
        admissionNo: '102',
        className: '',
        phone: '',
        notes: '',
        startDate: '2026-01-01',
        status: 'archived',
        archivedAt: '2026-02-01T00:00:00.000Z',
        createdAt: '2026-01-01T00:00:00.000Z',
        updatedAt: '2026-02-01T00:00:00.000Z',
      },
    ];
    const recitations: Recitation[] = [
      {
        id: 'r1',
        studentId: 's1',
        date: '2026-04-15',
        fromVerse: 113,
        toVerse: 142,
        type: 'new',
        result: 'pending',
        locked: false,
        remarks: '',
        mistakeVerses: [],
        audioBlobKey: null,
        audioDurationSec: 0,
        createdAt: '2026-04-15T00:00:00.000Z',
        updatedAt: '2026-04-15T00:00:00.000Z',
      },
      {
        id: 'r2',
        studentId: 's2',
        date: '2026-04-15',
        fromVerse: 113,
        toVerse: 142,
        type: 'new',
        result: 'pending',
        locked: false,
        remarks: '',
        mistakeVerses: [],
        audioBlobKey: null,
        audioDurationSec: 0,
        createdAt: '2026-04-15T00:00:00.000Z',
        updatedAt: '2026-04-15T00:00:00.000Z',
      },
    ];
    const counts = buildScheduledCountsForActiveStudents(students, recitations);
    assert.deepEqual(counts, { '2026-04-15': 1 });
  });
});
