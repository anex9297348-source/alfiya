import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import {
  createAuthService,
  createSessionToken,
  hashSecret,
  verifySecret,
  verifySessionToken,
} from './auth.ts';

describe('Server auth service (salted scrypt, HMAC tokens, rate limiting)', () => {
  it('hashes and verifies secrets using salted scrypt', () => {
    const hashed = hashSecret('alfiya');
    assert.notEqual(hashed.hash, 'alfiya');
    assert.equal(verifySecret('alfiya', hashed), true);
    assert.equal(verifySecret('wrong', hashed), false);
    assert.equal(verifySecret('', hashed), false);
  });

  it('signs, verifies, rejects tampered, and expires HMAC session tokens', () => {
    const secret = 'test-signing-secret-0123456789';
    const now = 1_700_000_000_000;
    const { token } = createSessionToken(secret, 60_000, now);

    const payload = verifySessionToken(token, secret, now + 1000);
    assert.ok(payload);
    assert.equal(payload.sub, 'teacher');

    // Wrong signing secret fails
    assert.equal(verifySessionToken(token, 'other-secret', now + 1000), null);

    // Tampered token fails
    const tampered = `${token.slice(0, -2)}xx`;
    assert.equal(verifySessionToken(tampered, secret, now + 1000), null);

    // Expired token fails
    assert.equal(verifySessionToken(token, secret, now + 60_001), null);
  });

  it('rate-limits repeated login failures and resets after lockout or valid login', () => {
    const auth = createAuthService({
      password: 'alfiya',
      signingSecret: 'unit-test-secret',
      maxAttempts: 3,
      windowMs: 60_000,
      lockoutMs: 120_000,
    });
    const baseTime = 1_700_000_000_000;

    // 2 wrong attempts -> 401
    const r1 = auth.login('bad1', '127.0.0.1', baseTime);
    assert.equal(r1.ok, false);
    if (!r1.ok) assert.equal(r1.status, 401);

    const r2 = auth.login('bad2', '127.0.0.1', baseTime + 1000);
    assert.equal(r2.ok, false);
    if (!r2.ok) assert.equal(r2.status, 401);

    // 3rd wrong attempt triggers lockout -> 429
    const r3 = auth.login('bad3', '127.0.0.1', baseTime + 2000);
    assert.equal(r3.ok, false);
    if (!r3.ok) {
      assert.equal(r3.status, 429);
      assert.ok((r3.retryAfterSec ?? 0) > 0);
    }

    // Even valid password rejected during lockout
    const duringLock = auth.login('alfiya', '127.0.0.1', baseTime + 3000);
    assert.equal(duringLock.ok, false);
    if (!duringLock.ok) assert.equal(duringLock.status, 429);

    // After lockout window expires, valid login succeeds and token can be revoked
    const afterLock = auth.login('alfiya', '127.0.0.1', baseTime + 125_000);
    assert.equal(afterLock.ok, true);
    if (afterLock.ok) {
      assert.ok(auth.verifyToken(afterLock.token, baseTime + 126_000));
      auth.revokeToken(afterLock.token, baseTime + 126_000);
      assert.equal(auth.verifyToken(afterLock.token, baseTime + 126_000), null);
    }
  });

  it('verifies unlock using the teacher login password and rejects empty or wrong passwords', () => {
    const auth = createAuthService({
      password: 'demo.pass.42',
      signingSecret: 'unit-test-secret',
    });

    const empty = auth.verifyUnlockCode('   ', 'client-a');
    assert.equal(empty.ok, false);
    if (!empty.ok) assert.equal(empty.status, 400);

    const wrong = auth.verifyUnlockCode('1234', 'client-a');
    assert.equal(wrong.ok, false);
    if (!wrong.ok) assert.equal(wrong.status, 401);

    const right = auth.verifyUnlockCode('demo.pass.42', 'client-a');
    assert.equal(right.ok, true);
  });

  it('changes password for both login and unlock, persists hashed override, and rejects wrong current password', async () => {
    const fs = await import('node:fs');
    const os = await import('node:os');
    const path = await import('node:path');
    const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'alfiya-auth-test-'));
    const overrideFile = path.join(tmpDir, 'auth-override.json');

    try {
      const auth1 = createAuthService({
        password: 'initial.pass',
        signingSecret: 'unit-test-secret',
        overrideFilePath: overrideFile,
      });

      // Wrong current password rejected
      const badCur = auth1.changePassword('wrong', 'next.pass.99', 'client-c');
      assert.equal(badCur.ok, false);
      if (!badCur.ok) assert.equal(badCur.status, 401);

      // Too short new password rejected
      const tooShort = auth1.changePassword('initial.pass', '12', 'client-c');
      assert.equal(tooShort.ok, false);
      if (!tooShort.ok) assert.equal(tooShort.status, 400);

      // Valid password change updates login + unlock immediately
      const changed = auth1.changePassword('initial.pass', 'next.pass.99', 'client-c');
      assert.equal(changed.ok, true);
      assert.equal(auth1.login('initial.pass', 'client-c').ok, false);
      assert.equal(auth1.login('next.pass.99', 'client-c').ok, true);
      assert.equal(auth1.verifyUnlockCode('next.pass.99', 'client-c').ok, true);

      // Persisted override file never contains plaintext password
      const diskRaw = fs.readFileSync(overrideFile, 'utf8');
      assert.equal(diskRaw.includes('next.pass.99'), false);
      assert.equal(diskRaw.includes('initial.pass'), false);

      // Restarting with same env password keeps the changed password
      const auth2 = createAuthService({
        password: 'initial.pass',
        signingSecret: 'unit-test-secret',
        overrideFilePath: overrideFile,
      });
      assert.equal(auth2.login('next.pass.99', 'client-c').ok, true);
      assert.equal(auth2.verifyUnlockCode('next.pass.99', 'client-c').ok, true);

      // Changing env password secret overrides persisted hash cleanly
      const auth3 = createAuthService({
        password: 'recovery.secret',
        signingSecret: 'unit-test-secret',
        overrideFilePath: overrideFile,
      });
      assert.equal(auth3.login('recovery.secret', 'client-c').ok, true);
    } finally {
      fs.rmSync(tmpDir, { recursive: true, force: true });
    }
  });
});
