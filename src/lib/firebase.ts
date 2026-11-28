import { initializeApp, getApps } from 'firebase/app';
import {
  getAuth,
  GoogleAuthProvider,
  signInWithPopup,
  signOut as firebaseSignOut,
  onAuthStateChanged,
  type User,
} from 'firebase/auth';
import {
  getFirestore,
  doc,
  getDocFromServer,
  collection,
  query,
  where,
  onSnapshot,
  setDoc,
  deleteDoc,
  writeBatch,
  serverTimestamp,
  type Unsubscribe,
} from 'firebase/firestore';
import firebaseConfig from '../../firebase-applet-config.json';
import type { AppSettings, Recitation, Revision, Student } from './types';

const app = getApps().length ? getApps()[0] : initializeApp(firebaseConfig);

export const db = getFirestore(app, firebaseConfig.firestoreDatabaseId);
export const auth = getAuth(app);
export const googleAuthProvider = new GoogleAuthProvider();

export enum OperationType {
  CREATE = 'create',
  UPDATE = 'update',
  DELETE = 'delete',
  LIST = 'list',
  GET = 'get',
  WRITE = 'write',
}

export interface FirestoreErrorInfo {
  error: string;
  operationType: OperationType;
  path: string | null;
  authInfo: {
    userId?: string | null;
    email?: string | null;
    emailVerified?: boolean | null;
    isAnonymous?: boolean | null;
    tenantId?: string | null;
    providerInfo?: {
      providerId?: string | null;
      email?: string | null;
    }[];
  };
}

export function handleFirestoreError(
  error: unknown,
  operationType: OperationType,
  path: string | null,
): never {
  const errInfo: FirestoreErrorInfo = {
    error: error instanceof Error ? error.message : String(error),
    authInfo: {
      userId: auth.currentUser?.uid,
      email: auth.currentUser?.email,
      emailVerified: auth.currentUser?.emailVerified,
      isAnonymous: auth.currentUser?.isAnonymous,
      tenantId: auth.currentUser?.tenantId,
      providerInfo:
        auth.currentUser?.providerData?.map((provider) => ({
          providerId: provider.providerId,
          email: provider.email,
        })) || [],
    },
    operationType,
    path,
  };
  console.error('Firestore Error: ', JSON.stringify(errInfo));
  throw new Error(JSON.stringify(errInfo));
}

let connectionTested = false;

export async function testFirestoreConnection(): Promise<void> {
  if (connectionTested) return;
  connectionTested = true;
  if (typeof navigator !== 'undefined' && !navigator.onLine) return;
  try {
    await getDocFromServer(doc(db, 'test', 'connection'));
  } catch (error) {
    if (error instanceof Error && error.message.includes('the client is offline')) {
      console.error('Please check your Firebase configuration.');
    }
  }
}

export async function signInWithGoogleForSync(): Promise<User> {
  const result = await signInWithPopup(auth, googleAuthProvider);
  return result.user;
}

export async function signOutFirebaseSync(): Promise<void> {
  await firebaseSignOut(auth);
}

export function subscribeFirebaseAuth(cb: (user: User | null) => void): Unsubscribe {
  return onAuthStateChanged(auth, cb);
}

function clampStr(v: string | null | undefined, max: number): string {
  return (v ?? '').slice(0, max);
}

export function toFirestoreStudent(userId: string, s: Student) {
  const docData: Record<string, unknown> = {
    id: clampStr(s.id, 128),
    ownerId: userId,
    name: clampStr(s.name, 160),
    nameLower: clampStr(s.nameLower, 160),
    rollNo: Math.max(0, Math.min(100000, Math.round(s.rollNo))),
    admissionNo: clampStr(s.admissionNo, 64),
    className: clampStr(s.className, 80),
    phone: clampStr(s.phone, 40),
    notes: clampStr(s.notes, 2000),
    startDate: s.startDate,
    status: s.status,
    createdAt: clampStr(s.createdAt, 40),
    updatedAt: clampStr(s.updatedAt, 40),
    syncedAt: serverTimestamp(),
  };
  if (s.archivedAt) {
    docData.archivedAt = clampStr(s.archivedAt, 40);
  }
  return docData;
}

export function toFirestoreRecitation(userId: string, r: Recitation) {
  const docData: Record<string, unknown> = {
    id: clampStr(r.id, 128),
    ownerId: userId,
    studentId: clampStr(r.studentId, 128),
    date: r.date,
    fromVerse: Math.max(1, Math.min(1002, Math.round(r.fromVerse))),
    toVerse: Math.max(1, Math.min(1002, Math.round(r.toVerse))),
    type: r.type,
    result: r.result,
    locked: Boolean(r.locked),
    remarks: clampStr(r.remarks, 2000),
    mistakeVerses: r.mistakeVerses.slice(0, 200).map((n) => Math.round(n)),
    createdAt: clampStr(r.createdAt, 40),
    updatedAt: clampStr(r.updatedAt, 40),
    syncedAt: serverTimestamp(),
  };
  if (r.audioBlobKey) {
    docData.audioBlobKey = clampStr(r.audioBlobKey, 128);
  }
  if (typeof r.audioDurationSec === 'number' && Number.isFinite(r.audioDurationSec)) {
    docData.audioDurationSec = Math.max(0, Math.min(86400, r.audioDurationSec));
  }
  return docData;
}

export function toFirestoreRevision(userId: string, rev: Revision) {
  return {
    id: clampStr(rev.id, 128),
    ownerId: userId,
    studentId: clampStr(rev.studentId, 128),
    fromVerse: Math.max(1, Math.min(1002, Math.round(rev.fromVerse))),
    toVerse: Math.max(1, Math.min(1002, Math.round(rev.toVerse))),
    dueDate: rev.dueDate,
    stage: rev.stage,
    done: Boolean(rev.done),
    syncedAt: serverTimestamp(),
  };
}

export async function syncStudentToFirestore(userId: string, student: Student): Promise<void> {
  const path = `users/${userId}/students/${student.id}`;
  try {
    await setDoc(doc(db, path), toFirestoreStudent(userId, student));
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, path);
  }
}

export async function deleteStudentFromFirestore(userId: string, studentId: string): Promise<void> {
  const path = `users/${userId}/students/${studentId}`;
  try {
    await deleteDoc(doc(db, path));
  } catch (err) {
    handleFirestoreError(err, OperationType.DELETE, path);
  }
}

export async function syncRecitationToFirestore(
  userId: string,
  recitation: Recitation,
): Promise<void> {
  const path = `users/${userId}/recitations/${recitation.id}`;
  try {
    await setDoc(doc(db, path), toFirestoreRecitation(userId, recitation));
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, path);
  }
}

export async function deleteRecitationFromFirestore(
  userId: string,
  recitationId: string,
): Promise<void> {
  const path = `users/${userId}/recitations/${recitationId}`;
  try {
    await deleteDoc(doc(db, path));
  } catch (err) {
    handleFirestoreError(err, OperationType.DELETE, path);
  }
}

export async function deleteRecitationsFromFirestore(
  userId: string,
  recitationIds: readonly string[],
): Promise<void> {
  for (let i = 0; i < recitationIds.length; i += 400) {
    const chunk = recitationIds.slice(i, i + 400);
    const batch = writeBatch(db);
    for (const id of chunk) {
      batch.delete(doc(db, `users/${userId}/recitations/${id}`));
    }
    try {
      await batch.commit();
    } catch (err) {
      handleFirestoreError(err, OperationType.DELETE, `users/${userId}/recitations`);
    }
  }
}

export async function syncRevisionToFirestore(userId: string, revision: Revision): Promise<void> {
  const path = `users/${userId}/revisions/${revision.id}`;
  try {
    await setDoc(doc(db, path), toFirestoreRevision(userId, revision));
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, path);
  }
}

export async function deleteRevisionFromFirestore(
  userId: string,
  revisionId: string,
): Promise<void> {
  const path = `users/${userId}/revisions/${revisionId}`;
  try {
    await deleteDoc(doc(db, path));
  } catch (err) {
    handleFirestoreError(err, OperationType.DELETE, path);
  }
}

export async function deleteRevisionsFromFirestore(
  userId: string,
  revisionIds: readonly string[],
): Promise<void> {
  for (let i = 0; i < revisionIds.length; i += 400) {
    const chunk = revisionIds.slice(i, i + 400);
    const batch = writeBatch(db);
    for (const id of chunk) {
      batch.delete(doc(db, `users/${userId}/revisions/${id}`));
    }
    try {
      await batch.commit();
    } catch (err) {
      handleFirestoreError(err, OperationType.DELETE, `users/${userId}/revisions`);
    }
  }
}

export async function syncSettingsToFirestore(
  userId: string,
  settings: AppSettings,
): Promise<void> {
  const path = `users/${userId}/settings/preferences`;
  try {
    await setDoc(doc(db, path), {
      ownerId: userId,
      theme: settings.theme,
      language: settings.language,
      seededStudents: settings.seededStudents,
      syncedAt: serverTimestamp(),
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, path);
  }
}

export async function pushAllLocalToFirestore(
  userId: string,
  students: Student[],
  recitations: Recitation[],
  revisions: Revision[],
  settings: AppSettings,
): Promise<void> {
  // Batch in chunks of 400 (Firestore max batch is 500)
  const ops: Array<() => { ref: ReturnType<typeof doc>; data: Record<string, unknown> }> = [];
  for (const s of students) {
    ops.push(() => ({
      ref: doc(db, `users/${userId}/students/${s.id}`),
      data: toFirestoreStudent(userId, s),
    }));
  }
  for (const r of recitations) {
    ops.push(() => ({
      ref: doc(db, `users/${userId}/recitations/${r.id}`),
      data: toFirestoreRecitation(userId, r),
    }));
  }
  for (const rev of revisions) {
    ops.push(() => ({
      ref: doc(db, `users/${userId}/revisions/${rev.id}`),
      data: toFirestoreRevision(userId, rev),
    }));
  }
  ops.push(() => ({
    ref: doc(db, `users/${userId}/settings/preferences`),
    data: {
      ownerId: userId,
      theme: settings.theme,
      language: settings.language,
      seededStudents: settings.seededStudents,
      syncedAt: serverTimestamp(),
    },
  }));

  for (let i = 0; i < ops.length; i += 400) {
    const chunk = ops.slice(i, i + 400);
    const batch = writeBatch(db);
    for (const makeOp of chunk) {
      const { ref, data } = makeOp();
      batch.set(ref, data);
    }
    try {
      await batch.commit();
    } catch (err) {
      handleFirestoreError(err, OperationType.WRITE, `users/${userId}`);
    }
  }
}

export function subscribeUserCollections(
  userId: string,
  handlers: {
    onStudents: (students: Student[]) => void;
    onRecitations: (recitations: Recitation[]) => void;
    onRevisions: (revisions: Revision[]) => void;
    onError?: (err: unknown) => void;
  },
): () => void {
  const studentsPath = `users/${userId}/students`;
  const recitationsPath = `users/${userId}/recitations`;
  const revisionsPath = `users/${userId}/revisions`;

  const unsubStudents = onSnapshot(
    query(collection(db, studentsPath), where('ownerId', '==', userId)),
    (snap) => {
      const items: Student[] = snap.docs.map((d) => {
        const raw = d.data();
        return {
          id: String(raw.id || d.id),
          name: String(raw.name || ''),
          nameLower: String(raw.nameLower || ''),
          rollNo: Number(raw.rollNo || 0),
          admissionNo: String(raw.admissionNo || ''),
          className: String(raw.className || ''),
          phone: String(raw.phone || ''),
          notes: String(raw.notes || ''),
          startDate: String(raw.startDate || ''),
          status: raw.status === 'archived' ? 'archived' : 'active',
          archivedAt: raw.archivedAt ? String(raw.archivedAt) : null,
          createdAt: String(raw.createdAt || ''),
          updatedAt: String(raw.updatedAt || ''),
        };
      });
      handlers.onStudents(items);
    },
    (error) => {
      handlers.onError?.(error);
      handleFirestoreError(error, OperationType.LIST, studentsPath);
    },
  );

  const unsubRecitations = onSnapshot(
    query(collection(db, recitationsPath), where('ownerId', '==', userId)),
    (snap) => {
      const items: Recitation[] = snap.docs.map((d) => {
        const raw = d.data();
        return {
          id: String(raw.id || d.id),
          studentId: String(raw.studentId || ''),
          date: String(raw.date || ''),
          fromVerse: Number(raw.fromVerse || 1),
          toVerse: Number(raw.toVerse || 1),
          type: raw.type === 'revision' ? 'revision' : 'new',
          result:
            raw.result === 'approved' ||
            raw.result === 'needs_correction' ||
            raw.result === 'not_recited'
              ? raw.result
              : 'pending',
          locked: Boolean(raw.locked),
          remarks: String(raw.remarks || ''),
          mistakeVerses: Array.isArray(raw.mistakeVerses)
            ? raw.mistakeVerses.map(Number).filter(Number.isFinite)
            : [],
          audioBlobKey: raw.audioBlobKey ? String(raw.audioBlobKey) : null,
          audioDurationSec:
            typeof raw.audioDurationSec === 'number' ? raw.audioDurationSec : null,
          createdAt: String(raw.createdAt || ''),
          updatedAt: String(raw.updatedAt || ''),
        };
      });
      handlers.onRecitations(items);
    },
    (error) => {
      handlers.onError?.(error);
      handleFirestoreError(error, OperationType.LIST, recitationsPath);
    },
  );

  const unsubRevisions = onSnapshot(
    query(collection(db, revisionsPath), where('ownerId', '==', userId)),
    (snap) => {
      const items: Revision[] = snap.docs.map((d) => {
        const raw = d.data();
        const stageNum = Number(raw.stage || 1);
        return {
          id: String(raw.id || d.id),
          studentId: String(raw.studentId || ''),
          fromVerse: Number(raw.fromVerse || 1),
          toVerse: Number(raw.toVerse || 1),
          dueDate: String(raw.dueDate || ''),
          stage: (stageNum >= 1 && stageNum <= 4 ? stageNum : 1) as 1 | 2 | 3 | 4,
          done: Boolean(raw.done),
        };
      });
      handlers.onRevisions(items);
    },
    (error) => {
      handlers.onError?.(error);
      handleFirestoreError(error, OperationType.LIST, revisionsPath);
    },
  );

  return () => {
    unsubStudents();
    unsubRecitations();
    unsubRevisions();
  };
}
