import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';

export interface HashedSecret {
  salt: string;
  hash: string;
}

export interface SessionPayload {
  sub: string;
  iat: number;
  exp: number;
  jti: string;
}

export interface RateLimitResult {
  allowed: boolean;
  retryAfterSec: number;
  remaining: number;
}

export interface AuthServiceOptions {
  password?: string;
  signingSecret?: string;
  overrideFilePath?: string | null;
  sessionTtlMs?: number;
  maxAttempts?: number;
  windowMs?: number;
  lockoutMs?: number;
}

const SCRYPT_KEYLEN = 64;

export function hashSecret(plain: string, saltHex?: string): HashedSecret {
  const salt = saltHex ?? crypto.randomBytes(16).toString('hex');
  const derived = crypto.scryptSync(plain, salt, SCRYPT_KEYLEN).toString('hex');
  return { salt, hash: derived };
}

export function verifySecret(plain: string, expected: HashedSecret): boolean {
  if (typeof plain !== 'string' || plain.length === 0) return false;
  const derived = crypto.scryptSync(plain, expected.salt, SCRYPT_KEYLEN);
  const expectedBuf = Buffer.from(expected.hash, 'hex');
  if (derived.length !== expectedBuf.length) return false;
  return crypto.timingSafeEqual(derived, expectedBuf);
}

function base64UrlEncode(input: Buffer | string): string {
  return Buffer.from(input)
    .toString('base64')
    .replace(/=/g, '')
    .replace(/\+/g, '-')
    .replace(/\//g, '_');
}

function base64UrlDecode(input: string): Buffer {
  const padded = input.replace(/-/g, '+').replace(/_/g, '/');
  const padLen = (4 - (padded.length % 4)) % 4;
  return Buffer.from(padded + '='.repeat(padLen), 'base64');
}

export function createSessionToken(
  signingSecret: string,
  ttlMs: number = 1000 * 60 * 60 * 12,
  nowMs: number = Date.now(),
): { token: string; expiresAt: number; jti: string } {
  const jti = crypto.randomBytes(16).toString('hex');
  const payload: SessionPayload = {
    sub: 'teacher',
    iat: nowMs,
    exp: nowMs + ttlMs,
    jti,
  };
  const headerB64 = base64UrlEncode(JSON.stringify({ alg: 'HS256', typ: 'JWT' }));
  const payloadB64 = base64UrlEncode(JSON.stringify(payload));
  const data = `${headerB64}.${payloadB64}`;
  const sig = crypto
    .createHmac('sha256', signingSecret)
    .update(data)
    .digest();
  const sigB64 = base64UrlEncode(sig);
  return {
    token: `${data}.${sigB64}`,
    expiresAt: payload.exp,
    jti,
  };
}

export function verifySessionToken(
  token: string,
  signingSecret: string,
  nowMs: number = Date.now(),
): SessionPayload | null {
  if (typeof token !== 'string') return null;
  const parts = token.split('.');
  if (parts.length !== 3) return null;
  const [headerB64, payloadB64, sigB64] = parts;
  if (!headerB64 || !payloadB64 || !sigB64) return null;

  const data = `${headerB64}.${payloadB64}`;
  const expectedSig = crypto
    .createHmac('sha256', signingSecret)
    .update(data)
    .digest();
  let actualSig: Buffer;
  try {
    actualSig = base64UrlDecode(sigB64);
  } catch {
    return null;
  }

  if (actualSig.length !== expectedSig.length) return null;
  if (!crypto.timingSafeEqual(actualSig, expectedSig)) return null;

  try {
    const parsed = JSON.parse(base64UrlDecode(payloadB64).toString('utf8')) as SessionPayload;
    if (
      typeof parsed.sub !== 'string' ||
      typeof parsed.exp !== 'number' ||
      typeof parsed.iat !== 'number' ||
      typeof parsed.jti !== 'string'
    ) {
      return null;
    }
    if (parsed.exp <= nowMs) return null;
    return parsed;
  } catch {
    return null;
  }
}

interface Bucket {
  failures: number[];
  lockedUntil: number;
}

export function createRateLimiter(
  maxAttempts: number = 5,
  windowMs: number = 5 * 60 * 1000,
  lockoutMs: number = 5 * 60 * 1000,
) {
  const buckets = new Map<string, Bucket>();

  function getBucket(key: string): Bucket {
    let b = buckets.get(key);
    if (!b) {
      b = { failures: [], lockedUntil: 0 };
      buckets.set(key, b);
    }
    return b;
  }

  return {
    check(key: string, nowMs: number = Date.now()): RateLimitResult {
      const b = getBucket(key);
      if (b.lockedUntil > nowMs) {
        return {
          allowed: false,
          retryAfterSec: Math.ceil((b.lockedUntil - nowMs) / 1000),
          remaining: 0,
        };
      }
      b.failures = b.failures.filter((ts) => nowMs - ts < windowMs);
      return {
        allowed: true,
        retryAfterSec: 0,
        remaining: Math.max(0, maxAttempts - b.failures.length),
      };
    },

    recordFailure(key: string, nowMs: number = Date.now()): RateLimitResult {
      const b = getBucket(key);
      b.failures = b.failures.filter((ts) => nowMs - ts < windowMs);
      b.failures.push(nowMs);
      if (b.failures.length >= maxAttempts) {
        b.lockedUntil = nowMs + lockoutMs;
        b.failures = [];
        return {
          allowed: false,
          retryAfterSec: Math.ceil(lockoutMs / 1000),
          remaining: 0,
        };
      }
      return {
        allowed: true,
        retryAfterSec: 0,
        remaining: Math.max(0, maxAttempts - b.failures.length),
      };
    },

    reset(key: string): void {
      buckets.delete(key);
    },
  };
}

interface PersistedPasswordOverride {
  salt: string;
  hash: string;
  envFingerprint: string;
  updatedAt: string;
}

function fingerprintSecret(secret: string): string {
  return crypto.createHash('sha256').update(secret).digest('hex');
}

function loadPasswordOverride(
  filePath: string,
  expectedFingerprint: string,
): HashedSecret | null {
  try {
    if (!fs.existsSync(filePath)) return null;
    const raw = fs.readFileSync(filePath, 'utf8');
    const parsed = JSON.parse(raw) as Partial<PersistedPasswordOverride>;
    if (
      typeof parsed.salt === 'string' &&
      typeof parsed.hash === 'string' &&
      typeof parsed.envFingerprint === 'string' &&
      parsed.salt.length > 0 &&
      parsed.hash.length > 0 &&
      parsed.envFingerprint === expectedFingerprint
    ) {
      return { salt: parsed.salt, hash: parsed.hash };
    }
    return null;
  } catch {
    return null;
  }
}

function persistPasswordOverride(
  filePath: string,
  hashed: HashedSecret,
  envFingerprint: string,
): void {
  const dir = path.dirname(filePath);
  fs.mkdirSync(dir, { recursive: true, mode: 0o700 });
  const payload: PersistedPasswordOverride = {
    salt: hashed.salt,
    hash: hashed.hash,
    envFingerprint,
    updatedAt: new Date().toISOString(),
  };
  fs.writeFileSync(filePath, JSON.stringify(payload, null, 2), {
    encoding: 'utf8',
    mode: 0o600,
  });
}

export function createAuthService(options: AuthServiceOptions = {}) {
  const rawPassword =
    options.password ??
    (process.env.APP_PASSWORD && process.env.APP_PASSWORD.trim().length > 0
      ? process.env.APP_PASSWORD.trim()
      : 'alfiya');
  const signingSecret =
    options.signingSecret ??
    (process.env.SESSION_SECRET && process.env.SESSION_SECRET.trim().length > 0
      ? process.env.SESSION_SECRET.trim()
      : crypto.randomBytes(32).toString('hex'));

  const sessionTtlMs = options.sessionTtlMs ?? 1000 * 60 * 60 * 12;
  const envFingerprint = fingerprintSecret(rawPassword);
  const overrideFilePath = options.overrideFilePath ?? null;
  let passwordHash: HashedSecret =
    (overrideFilePath ? loadPasswordOverride(overrideFilePath, envFingerprint) : null) ??
    hashSecret(rawPassword);
  const loginLimiter = createRateLimiter(
    options.maxAttempts ?? 5,
    options.windowMs ?? 5 * 60 * 1000,
    options.lockoutMs ?? 5 * 60 * 1000,
  );
  const unlockLimiter = createRateLimiter(
    options.maxAttempts ?? 5,
    options.windowMs ?? 5 * 60 * 1000,
    options.lockoutMs ?? 2 * 60 * 1000,
  );
  const revokedJtis = new Set<string>();

  return {
    login(
      password: string,
      clientKey: string,
      nowMs: number = Date.now(),
    ):
      | { ok: true; token: string; expiresAt: number }
      | { ok: false; status: 401 | 429; error: string; retryAfterSec?: number } {
      const check = loginLimiter.check(clientKey, nowMs);
      if (!check.allowed) {
        return {
          ok: false,
          status: 429,
          error: 'Too many failed attempts. Please wait and try again.',
          retryAfterSec: check.retryAfterSec,
        };
      }

      if (!verifySecret(password, passwordHash)) {
        const after = loginLimiter.recordFailure(clientKey, nowMs);
        if (!after.allowed) {
          return {
            ok: false,
            status: 429,
            error: 'Too many failed attempts. Please wait and try again.',
            retryAfterSec: after.retryAfterSec,
          };
        }
        return {
          ok: false,
          status: 401,
          error: 'Incorrect password.',
        };
      }

      loginLimiter.reset(clientKey);
      const { token, expiresAt } = createSessionToken(signingSecret, sessionTtlMs, nowMs);
      return { ok: true, token, expiresAt };
    },

    verifyToken(token: string, nowMs: number = Date.now()): SessionPayload | null {
      const payload = verifySessionToken(token, signingSecret, nowMs);
      if (!payload) return null;
      if (revokedJtis.has(payload.jti)) return null;
      return payload;
    },

    revokeToken(token: string, nowMs: number = Date.now()): void {
      const payload = verifySessionToken(token, signingSecret, nowMs);
      if (payload) {
        revokedJtis.add(payload.jti);
      }
    },

    verifyUnlockCode(
      password: string,
      clientKey: string,
      nowMs: number = Date.now(),
    ):
      | { ok: true }
      | { ok: false; status: 400 | 401 | 429; error: string; retryAfterSec?: number } {
      const check = unlockLimiter.check(clientKey, nowMs);
      if (!check.allowed) {
        return {
          ok: false,
          status: 429,
          error: 'Too many failed attempts. Please wait and try again.',
          retryAfterSec: check.retryAfterSec,
        };
      }

      if (typeof password !== 'string' || password.trim().length === 0) {
        return {
          ok: false,
          status: 400,
          error: 'Please enter the password.',
        };
      }

      if (!verifySecret(password, passwordHash)) {
        const after = unlockLimiter.recordFailure(clientKey, nowMs);
        if (!after.allowed) {
          return {
            ok: false,
            status: 429,
            error: 'Too many failed attempts. Please wait and try again.',
            retryAfterSec: after.retryAfterSec,
          };
        }
        return {
          ok: false,
          status: 401,
          error: 'Incorrect password.',
        };
      }

      unlockLimiter.reset(clientKey);
      return { ok: true };
    },

    changePassword(
      currentPassword: string,
      newPassword: string,
      clientKey: string,
      nowMs: number = Date.now(),
    ):
      | { ok: true }
      | { ok: false; status: 400 | 401 | 429; error: string; retryAfterSec?: number } {
      const check = unlockLimiter.check(clientKey, nowMs);
      if (!check.allowed) {
        return {
          ok: false,
          status: 429,
          error: 'Too many failed attempts. Please wait and try again.',
          retryAfterSec: check.retryAfterSec,
        };
      }

      if (typeof currentPassword !== 'string' || currentPassword.trim().length === 0) {
        return {
          ok: false,
          status: 400,
          error: 'Please enter your current password.',
        };
      }

      if (!verifySecret(currentPassword, passwordHash)) {
        const after = unlockLimiter.recordFailure(clientKey, nowMs);
        if (!after.allowed) {
          return {
            ok: false,
            status: 429,
            error: 'Too many failed attempts. Please wait and try again.',
            retryAfterSec: after.retryAfterSec,
          };
        }
        return {
          ok: false,
          status: 401,
          error: 'Incorrect current password.',
        };
      }

      if (
        typeof newPassword !== 'string' ||
        newPassword.trim().length < 4 ||
        newPassword.length > 128
      ) {
        return {
          ok: false,
          status: 400,
          error: 'New password must be between 4 and 128 characters.',
        };
      }

      const nextHash = hashSecret(newPassword);
      passwordHash = nextHash;
      if (overrideFilePath) {
        persistPasswordOverride(overrideFilePath, nextHash, envFingerprint);
      }
      unlockLimiter.reset(clientKey);
      loginLimiter.reset(clientKey);
      return { ok: true };
    },
  };
}
