import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import {
  MAX_RENDER_PIXEL_SCALE,
  clampPdfPageNumber,
  computeCanvasSizing,
  computeNextRetryScale,
  isRenderingCancelledError,
} from './pdfRenderUtils.ts';

describe('PDF render utilities', () => {
  it('caps combined DPR and zoom render scale at 2', () => {
    const highDpr = computeCanvasSizing(600, 800, 1.5, 3);
    assert.equal(highDpr.effectiveScale, MAX_RENDER_PIXEL_SCALE);
    assert.equal(highDpr.cssWidth, 900);
    assert.equal(highDpr.cssHeight, 1200);
    assert.equal(highDpr.pixelWidth, 1200);
    assert.equal(highDpr.pixelHeight, 1600);

    const lowScale = computeCanvasSizing(600, 800, 0.8, 1.5);
    assert.ok(Math.abs(lowScale.effectiveScale - 1.2) < 1e-6);
    assert.equal(lowScale.cssWidth, 480);
  });

  it('retries once at a lower scale only on the second consecutive failure', () => {
    assert.equal(computeNextRetryScale(1, 1.2), null);
    assert.equal(computeNextRetryScale(2, 1.2), 0.78);
    assert.equal(computeNextRetryScale(3, 0.78), null);
    assert.equal(computeNextRetryScale(2, 0.5), 0.4); // clamped floor
  });

  it('detects PDF.js rendering cancellation errors cleanly', () => {
    assert.equal(isRenderingCancelledError({ name: 'RenderingCancelledException' }), true);
    assert.equal(isRenderingCancelledError(new Error('Rendering cancelled, page 4')), true);
    assert.equal(isRenderingCancelledError(new Error('Out of memory')), false);
    assert.equal(isRenderingCancelledError(null), false);
  });

  it('clamps PDF page numbers safely within [1, totalPages]', () => {
    assert.equal(clampPdfPageNumber(0, 75), 1);
    assert.equal(clampPdfPageNumber(100, 75), 75);
    assert.equal(clampPdfPageNumber(13.4, 75), 13);
    assert.equal(clampPdfPageNumber(5, 0), 1);
  });
});
