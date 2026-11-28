import type { Recitation, RecitationResult } from './types';

export type LockableQuickResult = never;

/**
 * Recitation locking is disabled across the app — all results remain freely editable.
 */
export function shouldLockResult(_result: RecitationResult): boolean {
  return false;
}

export function isLockableQuickResult(_result: RecitationResult): _result is LockableQuickResult {
  return false;
}

export function isRecitationLocked(_recitation: Pick<Recitation, 'locked' | 'result'>): boolean {
  return false;
}

export function needsConfirmBeforeSave(
  _recitation: Pick<Recitation, 'locked' | 'result'>,
  _targetResult: RecitationResult,
): boolean {
  return false;
}

export function needsUnlockCode(_recitation: Pick<Recitation, 'locked' | 'result'>): boolean {
  return false;
}

export function isValidUnlockPassword(password: string): boolean {
  return typeof password === 'string' && password.trim().length > 0;
}

export interface VerifyUnlockResponse {
  ok: boolean;
  error?: string;
  retryAfterSec?: number;
}

export async function verifyUnlockCodeOnServer(
  password: string,
  sessionToken?: string | null,
): Promise<VerifyUnlockResponse> {
  if (!isValidUnlockPassword(password)) {
    return { ok: false, error: 'Please enter the password.' };
  }
  try {
    const headers: Record<string, string> = {
      'Content-Type': 'application/json',
    };
    if (sessionToken) {
      headers.Authorization = `Bearer ${sessionToken}`;
    }
    const res = await fetch('/api/verify-unlock', {
      method: 'POST',
      headers,
      body: JSON.stringify({ password }),
    });
    const data = (await res.json().catch(() => ({}))) as {
      unlocked?: boolean;
      error?: string;
      retryAfterSec?: number;
    };
    if (res.ok && data.unlocked) {
      return { ok: true };
    }
    return {
      ok: false,
      error: data.error || 'Incorrect password.',
      retryAfterSec: data.retryAfterSec,
    };
  } catch {
    return {
      ok: false,
      error: 'Unable to verify password while offline.',
    };
  }
}

export async function changePasswordOnServer(
  currentPassword: string,
  newPassword: string,
  sessionToken?: string | null,
): Promise<VerifyUnlockResponse> {
  if (!isValidUnlockPassword(currentPassword)) {
    return { ok: false, error: 'Please enter your current password.' };
  }
  if (typeof newPassword !== 'string' || newPassword.trim().length < 4) {
    return { ok: false, error: 'New password must be at least 4 characters.' };
  }
  try {
    const headers: Record<string, string> = {
      'Content-Type': 'application/json',
    };
    if (sessionToken) {
      headers.Authorization = `Bearer ${sessionToken}`;
    }
    const res = await fetch('/api/change-password', {
      method: 'POST',
      headers,
      body: JSON.stringify({ currentPassword, newPassword }),
    });
    const data = (await res.json().catch(() => ({}))) as {
      ok?: boolean;
      error?: string;
      retryAfterSec?: number;
    };
    if (res.ok && data.ok) {
      return { ok: true };
    }
    return {
      ok: false,
      error: data.error || 'Could not change password.',
      retryAfterSec: data.retryAfterSec,
    };
  } catch {
    return {
      ok: false,
      error: 'Unable to change password while offline.',
    };
  }
}
