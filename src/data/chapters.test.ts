import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { PDF_PAGE_OFFSET, TOTAL_VERSES } from '../lib/config.ts';
import {
  CHAPTERS,
  MAIN_CHAPTERS,
  getChapterByNo,
  getChapterPdfPage,
  getChaptersForVerseRange,
  getPrintedPageFromPdfPage,
  normalizeArabic,
  searchChapters,
} from './chapters.ts';

describe('Alfiyyah chapters table & search', () => {
  it('contains all 82 entries (0..81) covering verses 1..1002 contiguously', () => {
    assert.equal(CHAPTERS.length, 82);
    assert.equal(MAIN_CHAPTERS.length, 80);
    assert.equal(CHAPTERS[0].no, 0);
    assert.equal(CHAPTERS[0].fromVerse, 1);
    assert.equal(CHAPTERS[81].no, 81);
    assert.equal(CHAPTERS[81].toVerse, TOTAL_VERSES);

    for (let i = 0; i < CHAPTERS.length; i++) {
      assert.equal(CHAPTERS[i].no, i);
      if (i > 0) {
        assert.equal(CHAPTERS[i].fromVerse, CHAPTERS[i - 1].toVerse + 1);
      }
    }
  });

  it('uses plain titles for 0 and 81, and vocalized titles for 1..80', () => {
    assert.equal(CHAPTERS[0].titleVocalized, CHAPTERS[0].title);
    assert.equal(CHAPTERS[81].titleVocalized, CHAPTERS[81].title);
    for (const ch of MAIN_CHAPTERS) {
      assert.ok(ch.titleVocalized.length > 0);
      assert.notEqual(ch.titleVocalized, ch.title, `Chapter ${ch.no} should have vocalized title`);
    }
  });

  it('computes PDF page with PDF_PAGE_OFFSET = 5 and reverses printed page accurately', () => {
    assert.equal(PDF_PAGE_OFFSET, 5);
    const ibtida = getChapterByNo(8)!;
    assert.equal(ibtida.printedPage, 8);
    assert.equal(getChapterPdfPage(ibtida), 13);
    assert.equal(getPrintedPageFromPdfPage(13), 8);
    assert.equal(getPrintedPageFromPdfPage(5), null);
    assert.equal(getPrintedPageFromPdfPage(6), 1);
  });

  it('supports diacritic-insensitive Arabic search and printed-page search', () => {
    assert.equal(normalizeArabic('(كَانَ) وَأَخَوَاتُهَا'), 'كان واخواتها');

    const kanaMatches = searchChapters('كان');
    assert.ok(kanaMatches.some((ch) => ch.no === 9));

    const vocalizedQueryMatches = searchChapters('الابْتِدَاءُ');
    assert.ok(vocalizedQueryMatches.some((ch) => ch.no === 8));

    const pageMatches = searchChapters('14');
    assert.ok(pageMatches.some((ch) => ch.no === 14 && ch.printedPage === 14));

    const rangeChapters = getChaptersForVerseRange(140, 160);
    assert.deepEqual(
      rangeChapters.map((c) => c.no),
      [8, 9, 10],
    );
  });
});
