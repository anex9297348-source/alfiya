import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import {
  isRecitationLocked,
  isValidUnlockPassword,
  needsConfirmBeforeSave,
  needsUnlockCode,
  shouldLockResult,
} from './recitationLock.ts';

describe('Recitation locking disabled', () => {
  it('never locks on any recitation result', () => {
    assert.equal(shouldLockResult('approved'), false);
    assert.equal(shouldLockResult('not_recited'), false);
    assert.equal(shouldLockResult('needs_correction'), false);
    assert.equal(shouldLockResult('pending'), false);
  });

  it('never requires lock confirmation or unlock code even on legacy locked records', () => {
    const unlocked = { locked: false, result: 'pending' as const };
    assert.equal(needsConfirmBeforeSave(unlocked, 'approved'), false);
    assert.equal(needsConfirmBeforeSave(unlocked, 'not_recited'), false);
    assert.equal(needsConfirmBeforeSave(unlocked, 'needs_correction'), false);
    assert.equal(needsConfirmBeforeSave(unlocked, 'pending'), false);

    const legacyLocked = { locked: true, result: 'approved' as const };
    assert.equal(isRecitationLocked(legacyLocked), false);
    assert.equal(needsUnlockCode(legacyLocked), false);
    assert.equal(needsConfirmBeforeSave(legacyLocked, 'approved'), false);
  });

  it('validates non-empty strings in isValidUnlockPassword helper', () => {
    assert.equal(isValidUnlockPassword('demo.pass.42'), true);
    assert.equal(isValidUnlockPassword('alfiya'), true);
    assert.equal(isValidUnlockPassword('   '), false);
    assert.equal(isValidUnlockPassword(''), false);
  });
});
