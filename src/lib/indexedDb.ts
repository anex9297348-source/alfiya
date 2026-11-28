import { DEFAULT_STUDENTS } from '../data/defaultStudents';
import { getTodayDateString } from './dates';
import {
  auth,
  deleteRecitationFromFirestore,
  deleteRecitationsFromFirestore,
  deleteRevisionFromFirestore,
  deleteRevisionsFromFirestore,
  deleteStudentFromFirestore,
  pushAllLocalToFirestore,
  subscribeFirebaseAuth,
  subscribeUserCollections,
  syncRecitationToFirestore,
  syncRevisionToFirestore,
  syncSettingsToFirestore,
  syncStudentToFirestore,
  testFirestoreConnection,
} from './firebase';
import {
  planBulkDeleteAssignedPortions,
  planBulkRecitationAssignments,
  planClearAllStudentsPortalData,
} from './bulkAssign';
import { computeRevisionEffectsOnApproval, sortStudentsByRollNo } from './stats';
import { buildStudentStatusSheet } from './studentSheets';
import type {
  AppSettings,
  AudioRecord,
  ExportBundle,
  KithabPdfRecord,
  Recitation,
  Revision,
  Student,
  StudentStatusSheet,
} from './types';

const DB_NAME = 'alfiya-teacher-db';
const DB_VERSION = 2;

const STORES = {
  students: 'students',
  recitations: 'recitations',
  revisions: 'revisions',
  savedSheets: 'savedSheets',
  settings: 'settings',
  kithabPdf: 'kithabPdf',
  audioBlobs: 'audioBlobs',
} as const;

export const DEFAULT_SETTINGS: AppSettings = {
  theme: 'light',
  language: 'en',
  notifications: {
    dailySummaryEnabled: false,
    dailySummaryTime: '08:00',
    revisionDueEnabled: true,
    pendingCorrectionsEnabled: true,
  },
  appLock: {
    enabled: false,
    salt: '',
    hash: '',
    autoLockMinutes: 5,
  },
  seededStudents: false,
};

export interface StoreSnapshot {
  initialized: boolean;
  students: Student[];
  recitations: Recitation[];
  revisions: Revision[];
  savedSheets: StudentStatusSheet[];
  settings: AppSettings;
  kithabPdfMeta: Omit<KithabPdfRecord, 'buffer'> | null;
  cloudUserEmail: string | null;
  cloudSyncActive: boolean;
}

type Listener = () => void;

export function createEntityId(prefix: string): string {
  const rand =
    typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function'
      ? crypto.randomUUID().replace(/-/g, '').slice(0, 16)
      : `${Date.now().toString(36)}${Math.random().toString(36).slice(2, 10)}`;
  return `${prefix}_${rand}`;
}

function openDatabase(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const request = indexedDB.open(DB_NAME, DB_VERSION);
    request.onupgradeneeded = () => {
      const db = request.result;
      if (!db.objectStoreNames.contains(STORES.students)) {
        db.createObjectStore(STORES.students, { keyPath: 'id' });
      }
      if (!db.objectStoreNames.contains(STORES.recitations)) {
        const s = db.createObjectStore(STORES.recitations, { keyPath: 'id' });
        s.createIndex('studentId', 'studentId', { unique: false });
        s.createIndex('date', 'date', { unique: false });
      }
      if (!db.objectStoreNames.contains(STORES.revisions)) {
        const s = db.createObjectStore(STORES.revisions, { keyPath: 'id' });
        s.createIndex('studentId', 'studentId', { unique: false });
        s.createIndex('dueDate', 'dueDate', { unique: false });
      }
      if (!db.objectStoreNames.contains(STORES.settings)) {
        db.createObjectStore(STORES.settings, { keyPath: 'id' });
      }
      if (!db.objectStoreNames.contains(STORES.kithabPdf)) {
        db.createObjectStore(STORES.kithabPdf, { keyPath: 'id' });
      }
      if (!db.objectStoreNames.contains(STORES.audioBlobs)) {
        db.createObjectStore(STORES.audioBlobs, { keyPath: 'key' });
      }
      if (!db.objectStoreNames.contains(STORES.savedSheets)) {
        db.createObjectStore(STORES.savedSheets, { keyPath: 'id' });
      }
    };
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error ?? new Error('Failed to open IndexedDB'));
  });
}

function txRequest<T>(req: IDBRequest<T>): Promise<T> {
  return new Promise((resolve, reject) => {
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error ?? new Error('IndexedDB request failed'));
  });
}

function txComplete(tx: IDBTransaction): Promise<void> {
  return new Promise((resolve, reject) => {
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error ?? new Error('IndexedDB transaction failed'));
    tx.onabort = () => reject(tx.error ?? new Error('IndexedDB transaction aborted'));
  });
}

class AlfiyaStore {
  private dbPromise: Promise<IDBDatabase> | null = null;
  private listeners = new Set<Listener>();
  private firestoreUnsub: (() => void) | null = null;
  private initPromise: Promise<void> | null = null;
  private cachedPdfBuffer: ArrayBuffer | null = null;

  private state: StoreSnapshot = {
    initialized: false,
    students: [],
    recitations: [],
    revisions: [],
    savedSheets: [],
    settings: DEFAULT_SETTINGS,
    kithabPdfMeta: null,
    cloudUserEmail: null,
    cloudSyncActive: false,
  };

  subscribe = (listener: Listener): (() => void) => {
    this.listeners.add(listener);
    return () => {
      this.listeners.delete(listener);
    };
  };

  getSnapshot = (): StoreSnapshot => this.state;

  private emit() {
    this.state = { ...this.state };
    for (const listener of this.listeners) {
      listener();
    }
  }

  private getDb(): Promise<IDBDatabase> {
    if (!this.dbPromise) {
      this.dbPromise = openDatabase();
    }
    return this.dbPromise;
  }

  async init(): Promise<void> {
    if (this.state.initialized) return;
    if (this.initPromise) return this.initPromise;

    this.initPromise = (async () => {
      const db = await this.getDb();
      const tx = db.transaction(
        [
          STORES.students,
          STORES.recitations,
          STORES.revisions,
          STORES.savedSheets,
          STORES.settings,
          STORES.kithabPdf,
        ],
        'readonly',
      );
      const [studentsRaw, recitationsRaw, revisionsRaw, savedSheetsRaw, settingsRaw, pdfRaw] =
        await Promise.all([
          txRequest(tx.objectStore(STORES.students).getAll()) as Promise<Student[]>,
          txRequest(tx.objectStore(STORES.recitations).getAll()) as Promise<Recitation[]>,
          txRequest(tx.objectStore(STORES.revisions).getAll()) as Promise<Revision[]>,
          txRequest(tx.objectStore(STORES.savedSheets).getAll()) as Promise<
            StudentStatusSheet[]
          >,
          txRequest(tx.objectStore(STORES.settings).get('app')) as Promise<
            ({ id: 'app' } & AppSettings) | undefined
          >,
          txRequest(tx.objectStore(STORES.kithabPdf).get('primary')) as Promise<
            KithabPdfRecord | undefined
          >,
        ]);

      let settings: AppSettings = settingsRaw
        ? {
            theme: settingsRaw.theme ?? DEFAULT_SETTINGS.theme,
            language: settingsRaw.language ?? DEFAULT_SETTINGS.language,
            notifications: {
              ...DEFAULT_SETTINGS.notifications,
              ...(settingsRaw.notifications ?? {}),
            },
            appLock: {
              ...DEFAULT_SETTINGS.appLock,
              ...(settingsRaw.appLock ?? {}),
            },
            seededStudents: Boolean(settingsRaw.seededStudents),
          }
        : { ...DEFAULT_SETTINGS };

      let students = sortStudentsByRollNo(studentsRaw);

      // Seed the 27 default students on first run ONLY, tracked by settings.seededStudents
      if (!settings.seededStudents) {
        const nowIso = new Date().toISOString();
        const today = getTodayDateString();
        const seeded: Student[] = DEFAULT_STUDENTS.map((item) => ({
          id: `stu_seed_${item.rollNo}`,
          name: item.name,
          nameLower: item.name.toLocaleLowerCase(),
          rollNo: item.rollNo,
          admissionNo: item.admissionNo,
          className: '',
          phone: '',
          notes: '',
          startDate: today,
          status: 'active',
          archivedAt: null,
          createdAt: nowIso,
          updatedAt: nowIso,
        }));
        settings = { ...settings, seededStudents: true };

        const writeTx = db.transaction([STORES.students, STORES.settings], 'readwrite');
        const stuStore = writeTx.objectStore(STORES.students);
        for (const s of seeded) {
          stuStore.put(s);
        }
        writeTx.objectStore(STORES.settings).put({ id: 'app', ...settings });
        await txComplete(writeTx);
        students = sortStudentsByRollNo(seeded);
      }

      if (pdfRaw) {
        this.cachedPdfBuffer = pdfRaw.buffer;
      }

      const sortedSheets = [...savedSheetsRaw].sort((a, b) =>
        b.savedAt.localeCompare(a.savedAt),
      );

      this.state = {
        ...this.state,
        initialized: true,
        students,
        recitations: recitationsRaw,
        revisions: revisionsRaw,
        savedSheets: sortedSheets,
        settings,
        kithabPdfMeta: pdfRaw
          ? {
              id: 'primary',
              fileName: pdfRaw.fileName,
              sizeBytes: pdfRaw.sizeBytes,
              totalPages: pdfRaw.totalPages,
              uploadedAt: pdfRaw.uploadedAt,
            }
          : null,
      };
      this.emit();

      // Start Firebase connection check and listen for cloud sync auth state
      void testFirestoreConnection();
      subscribeFirebaseAuth((user) => {
        if (this.firestoreUnsub) {
          this.firestoreUnsub();
          this.firestoreUnsub = null;
        }
        if (user && user.emailVerified) {
          this.state.cloudUserEmail = user.email ?? null;
          this.state.cloudSyncActive = true;
          this.emit();
          this.attachCloudSync(user.uid);
        } else {
          this.state.cloudUserEmail = null;
          this.state.cloudSyncActive = false;
          this.emit();
        }
      });
    })();

    return this.initPromise;
  }

  private attachCloudSync(userId: string) {
    let initialStudentsHandled = false;
    this.firestoreUnsub = subscribeUserCollections(userId, {
      onStudents: async (remoteStudents) => {
        if (!initialStudentsHandled && remoteStudents.length === 0 && this.state.students.length > 0) {
          initialStudentsHandled = true;
          void pushAllLocalToFirestore(
            userId,
            this.state.students,
            this.state.recitations,
            this.state.revisions,
            this.state.settings,
          ).catch((e) => console.error('Initial cloud push error:', e));
          return;
        }
        initialStudentsHandled = true;
        if (remoteStudents.length > 0) {
          await this.replaceLocalTable(STORES.students, remoteStudents);
          this.state.students = sortStudentsByRollNo(remoteStudents);
          this.emit();
        }
      },
      onRecitations: async (remoteRecitations) => {
        if (remoteRecitations.length > 0 || initialStudentsHandled) {
          await this.replaceLocalTable(STORES.recitations, remoteRecitations);
          this.state.recitations = remoteRecitations;
          this.emit();
        }
      },
      onRevisions: async (remoteRevisions) => {
        if (remoteRevisions.length > 0 || initialStudentsHandled) {
          await this.replaceLocalTable(STORES.revisions, remoteRevisions);
          this.state.revisions = remoteRevisions;
          this.emit();
        }
      },
      onError: (err) => {
        console.error('Cloud sync listener error:', err);
      },
    });
  }

  private async replaceLocalTable<T>(storeName: string, items: T[]): Promise<void> {
    const db = await this.getDb();
    const tx = db.transaction(storeName, 'readwrite');
    const store = tx.objectStore(storeName);
    store.clear();
    for (const item of items) {
      store.put(item);
    }
    await txComplete(tx);
  }

  private getActiveCloudUid(): string | null {
    const u = auth.currentUser;
    if (u && u.emailVerified && typeof navigator !== 'undefined' && navigator.onLine) {
      return u.uid;
    }
    return null;
  }

  // ---- Students ----

  async addStudent(input: {
    name: string;
    rollNo: number;
    admissionNo: string;
    className: string;
    phone: string;
    notes: string;
    startDate: string;
    firstChapterRange?: { fromVerse: number; toVerse: number } | null;
    firstRecitationDate?: string | null;
  }): Promise<Student> {
    const nowIso = new Date().toISOString();
    const student: Student = {
      id: createEntityId('stu'),
      name: input.name.trim(),
      nameLower: input.name.trim().toLocaleLowerCase(),
      rollNo: Number.isFinite(input.rollNo) ? Math.max(0, Math.round(input.rollNo)) : 0,
      admissionNo: input.admissionNo.trim(),
      className: input.className.trim(),
      phone: input.phone.trim(),
      notes: input.notes.trim(),
      startDate: input.startDate || getTodayDateString(),
      status: 'active',
      archivedAt: null,
      createdAt: nowIso,
      updatedAt: nowIso,
    };

    const db = await this.getDb();
    const tx = db.transaction(STORES.students, 'readwrite');
    tx.objectStore(STORES.students).put(student);
    await txComplete(tx);

    this.state.students = sortStudentsByRollNo([...this.state.students, student]);
    this.emit();

    const uid = this.getActiveCloudUid();
    if (uid) {
      void syncStudentToFirestore(uid, student).catch(console.error);
    }

    if (input.firstChapterRange && input.firstRecitationDate) {
      await this.scheduleRecitation({
        studentId: student.id,
        date: input.firstRecitationDate,
        fromVerse: input.firstChapterRange.fromVerse,
        toVerse: input.firstChapterRange.toVerse,
        type: 'new',
      });
    }

    return student;
  }

  async updateStudent(
    id: string,
    patch: Partial<
      Pick<Student, 'name' | 'rollNo' | 'admissionNo' | 'className' | 'phone' | 'notes' | 'startDate'>
    >,
  ): Promise<Student | null> {
    const existing = this.state.students.find((s) => s.id === id);
    if (!existing) return null;
    const nextName = patch.name !== undefined ? patch.name.trim() : existing.name;
    const updated: Student = {
      ...existing,
      ...patch,
      name: nextName,
      nameLower: nextName.toLocaleLowerCase(),
      rollNo:
        patch.rollNo !== undefined
          ? Math.max(0, Math.round(patch.rollNo))
          : existing.rollNo,
      updatedAt: new Date().toISOString(),
    };

    const db = await this.getDb();
    const tx = db.transaction(STORES.students, 'readwrite');
    tx.objectStore(STORES.students).put(updated);
    await txComplete(tx);

    this.state.students = sortStudentsByRollNo(
      this.state.students.map((s) => (s.id === id ? updated : s)),
    );
    this.emit();

    const uid = this.getActiveCloudUid();
    if (uid) {
      void syncStudentToFirestore(uid, updated).catch(console.error);
    }

    return updated;
  }

  async archiveStudent(id: string): Promise<void> {
    const existing = this.state.students.find((s) => s.id === id);
    if (!existing) return;
    const nowIso = new Date().toISOString();
    const updated: Student = {
      ...existing,
      status: 'archived',
      archivedAt: nowIso,
      updatedAt: nowIso,
    };

    const db = await this.getDb();
    const tx = db.transaction(STORES.students, 'readwrite');
    tx.objectStore(STORES.students).put(updated);
    await txComplete(tx);

    this.state.students = sortStudentsByRollNo(
      this.state.students.map((s) => (s.id === id ? updated : s)),
    );
    this.emit();

    const uid = this.getActiveCloudUid();
    if (uid) {
      void syncStudentToFirestore(uid, updated).catch(console.error);
    }
  }

  async restoreStudent(id: string): Promise<void> {
    const existing = this.state.students.find((s) => s.id === id);
    if (!existing) return;
    const updated: Student = {
      ...existing,
      status: 'active',
      archivedAt: null,
      updatedAt: new Date().toISOString(),
    };

    const db = await this.getDb();
    const tx = db.transaction(STORES.students, 'readwrite');
    tx.objectStore(STORES.students).put(updated);
    await txComplete(tx);

    this.state.students = sortStudentsByRollNo(
      this.state.students.map((s) => (s.id === id ? updated : s)),
    );
    this.emit();

    const uid = this.getActiveCloudUid();
    if (uid) {
      void syncStudentToFirestore(uid, updated).catch(console.error);
    }
  }

  async permanentlyDeleteArchivedStudent(id: string): Promise<void> {
    const target = this.state.students.find((s) => s.id === id);
    if (!target || target.status !== 'archived') {
      throw new Error('Only archived students can be permanently deleted.');
    }

    const stuRecs = this.state.recitations.filter((r) => r.studentId === id);
    const stuRevs = this.state.revisions.filter((r) => r.studentId === id);
    const audioKeys = stuRecs
      .map((r) => r.audioBlobKey)
      .filter((k): k is string => Boolean(k));

    const db = await this.getDb();
    const tx = db.transaction(
      [STORES.students, STORES.recitations, STORES.revisions, STORES.audioBlobs],
      'readwrite',
    );
    tx.objectStore(STORES.students).delete(id);
    for (const r of stuRecs) tx.objectStore(STORES.recitations).delete(r.id);
    for (const rev of stuRevs) tx.objectStore(STORES.revisions).delete(rev.id);
    for (const key of audioKeys) tx.objectStore(STORES.audioBlobs).delete(key);
    await txComplete(tx);

    this.state.students = this.state.students.filter((s) => s.id !== id);
    this.state.recitations = this.state.recitations.filter((r) => r.studentId !== id);
    this.state.revisions = this.state.revisions.filter((r) => r.studentId !== id);
    this.emit();

    const uid = this.getActiveCloudUid();
    if (uid) {
      for (const r of stuRecs) {
        void deleteRecitationFromFirestore(uid, r.id).catch(console.error);
      }
      for (const rev of stuRevs) {
        void deleteRevisionFromFirestore(uid, rev.id).catch(console.error);
      }
      void deleteStudentFromFirestore(uid, id).catch(console.error);
    }
  }

  async clearStudentData(
    studentId: string,
  ): Promise<{ deletedRecitations: number; deletedRevisions: number }> {
    const stuRecs = this.state.recitations.filter((r) => r.studentId === studentId);
    const stuRevs = this.state.revisions.filter((r) => r.studentId === studentId);
    const audioKeys = stuRecs
      .map((r) => r.audioBlobKey)
      .filter((k): k is string => Boolean(k));

    if (stuRecs.length > 0 || stuRevs.length > 0 || audioKeys.length > 0) {
      const db = await this.getDb();
      const tx = db.transaction(
        [STORES.recitations, STORES.revisions, STORES.audioBlobs],
        'readwrite',
      );
      for (const r of stuRecs) tx.objectStore(STORES.recitations).delete(r.id);
      for (const rev of stuRevs) tx.objectStore(STORES.revisions).delete(rev.id);
      for (const key of audioKeys) tx.objectStore(STORES.audioBlobs).delete(key);
      await txComplete(tx);

      this.state.recitations = this.state.recitations.filter(
        (r) => r.studentId !== studentId,
      );
      this.state.revisions = this.state.revisions.filter(
        (r) => r.studentId !== studentId,
      );
      this.emit();

      const uid = this.getActiveCloudUid();
      if (uid) {
        for (const r of stuRecs) {
          void deleteRecitationFromFirestore(uid, r.id).catch(console.error);
        }
        for (const rev of stuRevs) {
          void deleteRevisionFromFirestore(uid, rev.id).catch(console.error);
        }
      }
    }

    return {
      deletedRecitations: stuRecs.length,
      deletedRevisions: stuRevs.length,
    };
  }

  // ---- Recitations ----

  async scheduleRecitation(input: {
    studentId: string;
    date: string;
    fromVerse: number;
    toVerse: number;
    type: 'new' | 'revision';
    remarks?: string;
  }): Promise<Recitation> {
    const nowIso = new Date().toISOString();
    const rec: Recitation = {
      id: createEntityId('rec'),
      studentId: input.studentId,
      date: input.date,
      fromVerse: input.fromVerse,
      toVerse: input.toVerse,
      type: input.type,
      result: 'pending',
      locked: false,
      remarks: input.remarks?.trim() ?? '',
      mistakeVerses: [],
      audioBlobKey: null,
      audioDurationSec: null,
      createdAt: nowIso,
      updatedAt: nowIso,
    };

    const db = await this.getDb();
    const tx = db.transaction(STORES.recitations, 'readwrite');
    tx.objectStore(STORES.recitations).put(rec);
    await txComplete(tx);

    this.state.recitations = [...this.state.recitations, rec];
    this.emit();

    const uid = this.getActiveCloudUid();
    if (uid) {
      void syncRecitationToFirestore(uid, rec).catch(console.error);
    }

    return rec;
  }

  async assignPortionToAllActiveStudents(input: {
    date: string;
    fromVerse: number;
    toVerse: number;
    type: 'new' | 'revision';
  }): Promise<{ assignedCount: number; createdCount: number; updatedCount: number }> {
    const nowIso = new Date().toISOString();
    const plan = planBulkRecitationAssignments(
      this.state.students,
      this.state.recitations,
      input,
      nowIso,
      () => createEntityId('rec'),
    );

    if (plan.changedRecitations.length > 0) {
      const db = await this.getDb();
      const tx = db.transaction(STORES.recitations, 'readwrite');
      const recStore = tx.objectStore(STORES.recitations);
      for (const rec of plan.changedRecitations) {
        recStore.put(rec);
      }
      await txComplete(tx);

      this.state.recitations = plan.nextRecitations;
      this.emit();

      const uid = this.getActiveCloudUid();
      if (uid) {
        for (const rec of plan.changedRecitations) {
          void syncRecitationToFirestore(uid, rec).catch(console.error);
        }
      }
    }

    return {
      assignedCount: plan.changedRecitations.length,
      createdCount: plan.createdCount,
      updatedCount: plan.updatedCount,
    };
  }

  async deleteAllAssignedPortions(): Promise<{
    deletedCount: number;
    affectedStudentCount: number;
  }> {
    const plan = planBulkDeleteAssignedPortions(this.state.recitations);
    if (plan.deletedRecitations.length > 0) {
      const audioKeys = plan.deletedRecitations
        .map((r) => r.audioBlobKey)
        .filter((k): k is string => Boolean(k));

      const db = await this.getDb();
      const tx = db.transaction([STORES.recitations, STORES.audioBlobs], 'readwrite');
      const recStore = tx.objectStore(STORES.recitations);
      const audioStore = tx.objectStore(STORES.audioBlobs);
      for (const rec of plan.deletedRecitations) {
        recStore.delete(rec.id);
      }
      for (const key of audioKeys) {
        audioStore.delete(key);
      }
      await txComplete(tx);

      this.state.recitations = plan.nextRecitations;
      this.emit();

      const uid = this.getActiveCloudUid();
      if (uid) {
        void deleteRecitationsFromFirestore(
          uid,
          plan.deletedRecitations.map((r) => r.id),
        ).catch(console.error);
      }
    }

    return {
      deletedCount: plan.deletedRecitations.length,
      affectedStudentCount: plan.affectedStudentCount,
    };
  }

  async clearAllStudentsPortalData(): Promise<{
    deletedRecitations: number;
    deletedRevisions: number;
    totalDeletedCount: number;
    affectedStudentCount: number;
  }> {
    const plan = planClearAllStudentsPortalData(
      this.state.recitations,
      this.state.revisions,
    );

    if (plan.totalDeletedCount > 0 || plan.audioKeys.length > 0) {
      const db = await this.getDb();
      const tx = db.transaction(
        [STORES.recitations, STORES.revisions, STORES.audioBlobs],
        'readwrite',
      );
      tx.objectStore(STORES.recitations).clear();
      tx.objectStore(STORES.revisions).clear();
      for (const key of plan.audioKeys) {
        tx.objectStore(STORES.audioBlobs).delete(key);
      }
      await txComplete(tx);

      this.state.recitations = [];
      this.state.revisions = [];
      this.emit();

      const uid = this.getActiveCloudUid();
      if (uid) {
        if (plan.deletedRecitations.length > 0) {
          void deleteRecitationsFromFirestore(
            uid,
            plan.deletedRecitations.map((r) => r.id),
          ).catch(console.error);
        }
        if (plan.deletedRevisions.length > 0) {
          void deleteRevisionsFromFirestore(
            uid,
            plan.deletedRevisions.map((r) => r.id),
          ).catch(console.error);
        }
      }
    }

    return {
      deletedRecitations: plan.deletedRecitations.length,
      deletedRevisions: plan.deletedRevisions.length,
      totalDeletedCount: plan.totalDeletedCount,
      affectedStudentCount: plan.affectedStudentCount,
    };
  }

  // ---- Saved Student Status Sheets ----

  async saveStudentStatusSheet(
    todayDate: string,
    source: 'clear_all' | 'manual',
    title?: string,
  ): Promise<StudentStatusSheet> {
    const nowIso = new Date().toISOString();
    const sheet = buildStudentStatusSheet({
      id: createEntityId('sheet'),
      students: this.state.students,
      recitations: this.state.recitations,
      todayDate,
      nowIso,
      source,
      title,
    });

    const db = await this.getDb();
    const tx = db.transaction(STORES.savedSheets, 'readwrite');
    tx.objectStore(STORES.savedSheets).put(sheet);
    await txComplete(tx);

    this.state.savedSheets = [sheet, ...this.state.savedSheets];
    this.emit();

    return sheet;
  }

  async deleteStudentStatusSheet(sheetId: string): Promise<void> {
    const db = await this.getDb();
    const tx = db.transaction(STORES.savedSheets, 'readwrite');
    tx.objectStore(STORES.savedSheets).delete(sheetId);
    await txComplete(tx);

    this.state.savedSheets = this.state.savedSheets.filter((s) => s.id !== sheetId);
    this.emit();
  }

  async saveSheetAndClearAllStudentsPortalData(todayDate: string): Promise<{
    sheet: StudentStatusSheet;
    deletedRecitations: number;
    deletedRevisions: number;
    totalDeletedCount: number;
    affectedStudentCount: number;
  }> {
    const sheet = await this.saveStudentStatusSheet(todayDate, 'clear_all');
    const clearResult = await this.clearAllStudentsPortalData();
    return {
      sheet,
      ...clearResult,
    };
  }

  async saveRecitation(
    recitation: Recitation,
    options?: {
      applyRevisionLogic?: boolean;
      nextSchedule?: {
        date: string;
        fromVerse: number;
        toVerse: number;
        type: 'new' | 'revision';
      } | null;
    },
  ): Promise<{ saved: Recitation; createdNext: Recitation | null }> {
    const updated: Recitation = {
      ...recitation,
      updatedAt: new Date().toISOString(),
    };

    const exists = this.state.recitations.some((r) => r.id === updated.id);
    const nextRecitations: Recitation[] = exists
      ? this.state.recitations.map((r) => (r.id === updated.id ? updated : r))
      : [...this.state.recitations, updated];

    let createdNext: Recitation | null = null;
    if (options?.nextSchedule) {
      const nowIso = new Date().toISOString();
      createdNext = {
        id: createEntityId('rec'),
        studentId: updated.studentId,
        date: options.nextSchedule.date,
        fromVerse: options.nextSchedule.fromVerse,
        toVerse: options.nextSchedule.toVerse,
        type: options.nextSchedule.type,
        result: 'pending',
        locked: false,
        remarks: '',
        mistakeVerses: [],
        audioBlobKey: null,
        audioDurationSec: null,
        createdAt: nowIso,
        updatedAt: nowIso,
      };
      nextRecitations.push(createdNext);
    }

    let nextRevisions = [...this.state.revisions];
    const modifiedRevisions: Revision[] = [];
    if (options?.applyRevisionLogic && updated.result === 'approved') {
      const effects = computeRevisionEffectsOnApproval(
        updated,
        this.state.revisions,
        getTodayDateString(),
        () => createEntityId('rev'),
      );
      if (effects.markDoneIds.length > 0) {
        const doneSet = new Set(effects.markDoneIds);
        nextRevisions = nextRevisions.map((rev) => {
          if (doneSet.has(rev.id)) {
            const doneRev = { ...rev, done: true };
            modifiedRevisions.push(doneRev);
            return doneRev;
          }
          return rev;
        });
      }
      if (effects.newRevision) {
        nextRevisions.push(effects.newRevision);
        modifiedRevisions.push(effects.newRevision);
      }
    }

    const db = await this.getDb();
    const tx = db.transaction([STORES.recitations, STORES.revisions], 'readwrite');
    const recStore = tx.objectStore(STORES.recitations);
    recStore.put(updated);
    if (createdNext) {
      recStore.put(createdNext);
    }
    const revStore = tx.objectStore(STORES.revisions);
    for (const rev of modifiedRevisions) {
      revStore.put(rev);
    }
    await txComplete(tx);

    this.state.recitations = nextRecitations;
    this.state.revisions = nextRevisions;
    this.emit();

    const uid = this.getActiveCloudUid();
    if (uid) {
      void syncRecitationToFirestore(uid, updated).catch(console.error);
      if (createdNext) {
        void syncRecitationToFirestore(uid, createdNext).catch(console.error);
      }
      for (const rev of modifiedRevisions) {
        void syncRevisionToFirestore(uid, rev).catch(console.error);
      }
    }

    return { saved: updated, createdNext };
  }

  async deleteRecitation(id: string): Promise<Recitation | null> {
    const existing = this.state.recitations.find((r) => r.id === id) ?? null;
    if (!existing) return null;

    const db = await this.getDb();
    const tx = db.transaction(STORES.recitations, 'readwrite');
    tx.objectStore(STORES.recitations).delete(id);
    await txComplete(tx);

    this.state.recitations = this.state.recitations.filter((r) => r.id !== id);
    this.emit();

    const uid = this.getActiveCloudUid();
    if (uid) {
      void deleteRecitationFromFirestore(uid, id).catch(console.error);
    }

    return existing;
  }

  async restoreDeletedRecitation(recitation: Recitation): Promise<void> {
    const db = await this.getDb();
    const tx = db.transaction(STORES.recitations, 'readwrite');
    tx.objectStore(STORES.recitations).put(recitation);
    await txComplete(tx);

    const exists = this.state.recitations.some((r) => r.id === recitation.id);
    this.state.recitations = exists
      ? this.state.recitations.map((r) => (r.id === recitation.id ? recitation : r))
      : [...this.state.recitations, recitation];
    this.emit();

    const uid = this.getActiveCloudUid();
    if (uid) {
      void syncRecitationToFirestore(uid, recitation).catch(console.error);
    }
  }

  // ---- Revisions ----

  async deleteRevision(id: string): Promise<Revision | null> {
    const existing = this.state.revisions.find((r) => r.id === id) ?? null;
    if (!existing) return null;

    const db = await this.getDb();
    const tx = db.transaction(STORES.revisions, 'readwrite');
    tx.objectStore(STORES.revisions).delete(id);
    await txComplete(tx);

    this.state.revisions = this.state.revisions.filter((r) => r.id !== id);
    this.emit();

    const uid = this.getActiveCloudUid();
    if (uid) {
      void deleteRevisionFromFirestore(uid, id).catch(console.error);
    }

    return existing;
  }

  async restoreDeletedRevision(revision: Revision): Promise<void> {
    const db = await this.getDb();
    const tx = db.transaction(STORES.revisions, 'readwrite');
    tx.objectStore(STORES.revisions).put(revision);
    await txComplete(tx);

    const exists = this.state.revisions.some((r) => r.id === revision.id);
    this.state.revisions = exists
      ? this.state.revisions.map((r) => (r.id === revision.id ? revision : r))
      : [...this.state.revisions, revision];
    this.emit();

    const uid = this.getActiveCloudUid();
    if (uid) {
      void syncRevisionToFirestore(uid, revision).catch(console.error);
    }
  }

  // ---- Audio Blobs (device-local IndexedDB only) ----

  async saveAudioBlob(blob: Blob, durationSec: number): Promise<AudioRecord> {
    const record: AudioRecord = {
      key: createEntityId('aud'),
      blob,
      mimeType: blob.type || 'audio/webm',
      durationSec,
      createdAt: new Date().toISOString(),
    };
    const db = await this.getDb();
    const tx = db.transaction(STORES.audioBlobs, 'readwrite');
    tx.objectStore(STORES.audioBlobs).put(record);
    await txComplete(tx);
    return record;
  }

  async getAudioBlob(key: string): Promise<AudioRecord | null> {
    const db = await this.getDb();
    const tx = db.transaction(STORES.audioBlobs, 'readonly');
    const rec = (await txRequest(tx.objectStore(STORES.audioBlobs).get(key))) as
      | AudioRecord
      | undefined;
    return rec ?? null;
  }

  async deleteAudioBlob(key: string): Promise<void> {
    const db = await this.getDb();
    const tx = db.transaction(STORES.audioBlobs, 'readwrite');
    tx.objectStore(STORES.audioBlobs).delete(key);
    await txComplete(tx);
  }

  // ---- Kithab PDF (device-local IndexedDB only, never in public/ or Firestore) ----

  async saveKithabPdf(record: {
    fileName: string;
    totalPages: number;
    buffer: ArrayBuffer;
  }): Promise<void> {
    const copy = record.buffer.slice(0);
    const fullRecord: KithabPdfRecord = {
      id: 'primary',
      fileName: record.fileName,
      sizeBytes: copy.byteLength,
      totalPages: record.totalPages,
      buffer: copy,
      uploadedAt: new Date().toISOString(),
    };
    const db = await this.getDb();
    const tx = db.transaction(STORES.kithabPdf, 'readwrite');
    tx.objectStore(STORES.kithabPdf).put(fullRecord);
    await txComplete(tx);

    this.cachedPdfBuffer = copy;
    this.state.kithabPdfMeta = {
      id: 'primary',
      fileName: fullRecord.fileName,
      sizeBytes: fullRecord.sizeBytes,
      totalPages: fullRecord.totalPages,
      uploadedAt: fullRecord.uploadedAt,
    };
    this.emit();
  }

  async getKithabPdfBuffer(): Promise<ArrayBuffer | null> {
    if (this.cachedPdfBuffer && this.cachedPdfBuffer.byteLength > 0) {
      return this.cachedPdfBuffer.slice(0);
    }
    const db = await this.getDb();
    const tx = db.transaction(STORES.kithabPdf, 'readonly');
    const rec = (await txRequest(tx.objectStore(STORES.kithabPdf).get('primary'))) as
      | KithabPdfRecord
      | undefined;
    if (!rec) return null;
    this.cachedPdfBuffer = rec.buffer;
    return rec.buffer.slice(0);
  }

  // ---- Settings ----

  async updateSettings(patch: Partial<AppSettings>): Promise<AppSettings> {
    const next: AppSettings = {
      ...this.state.settings,
      ...patch,
      notifications: patch.notifications
        ? { ...this.state.settings.notifications, ...patch.notifications }
        : this.state.settings.notifications,
      appLock: patch.appLock
        ? { ...this.state.settings.appLock, ...patch.appLock }
        : this.state.settings.appLock,
    };
    const db = await this.getDb();
    const tx = db.transaction(STORES.settings, 'readwrite');
    tx.objectStore(STORES.settings).put({ id: 'app', ...next });
    await txComplete(tx);

    this.state.settings = next;
    this.emit();

    const uid = this.getActiveCloudUid();
    if (uid) {
      void syncSettingsToFirestore(uid, next).catch(console.error);
    }

    return next;
  }

  // ---- Restore from JSON ----

  async restoreBundle(bundle: ExportBundle, mode: 'merge' | 'replace'): Promise<void> {
    const db = await this.getDb();
    let finalStudents: Student[];
    let finalRecitations: Recitation[];
    let finalRevisions: Revision[];

    if (mode === 'replace') {
      finalStudents = sortStudentsByRollNo(bundle.students);
      finalRecitations = [...bundle.recitations];
      finalRevisions = [...bundle.revisions];
    } else {
      const stuMap = new Map(this.state.students.map((s) => [s.id, s]));
      for (const s of bundle.students) stuMap.set(s.id, s);
      finalStudents = sortStudentsByRollNo(Array.from(stuMap.values()));

      const recMap = new Map(this.state.recitations.map((r) => [r.id, r]));
      for (const r of bundle.recitations) recMap.set(r.id, r);
      finalRecitations = Array.from(recMap.values());

      const revMap = new Map(this.state.revisions.map((r) => [r.id, r]));
      for (const r of bundle.revisions) revMap.set(r.id, r);
      finalRevisions = Array.from(revMap.values());
    }

    const nextSettings: AppSettings = {
      ...this.state.settings,
      seededStudents: true,
      ...(bundle.settings?.theme ? { theme: bundle.settings.theme } : {}),
      ...(bundle.settings?.language ? { language: bundle.settings.language } : {}),
      notifications: bundle.settings?.notifications
        ? { ...this.state.settings.notifications, ...bundle.settings.notifications }
        : this.state.settings.notifications,
    };

    const tx = db.transaction(
      [STORES.students, STORES.recitations, STORES.revisions, STORES.settings],
      'readwrite',
    );
    const stuStore = tx.objectStore(STORES.students);
    const recStore = tx.objectStore(STORES.recitations);
    const revStore = tx.objectStore(STORES.revisions);

    if (mode === 'replace') {
      stuStore.clear();
      recStore.clear();
      revStore.clear();
    }
    for (const s of finalStudents) stuStore.put(s);
    for (const r of finalRecitations) recStore.put(r);
    for (const rev of finalRevisions) revStore.put(rev);
    tx.objectStore(STORES.settings).put({ id: 'app', ...nextSettings });
    await txComplete(tx);

    this.state.students = finalStudents;
    this.state.recitations = finalRecitations;
    this.state.revisions = finalRevisions;
    this.state.settings = nextSettings;
    this.emit();

    const uid = this.getActiveCloudUid();
    if (uid) {
      void pushAllLocalToFirestore(
        uid,
        finalStudents,
        finalRecitations,
        finalRevisions,
        nextSettings,
      ).catch(console.error);
    }
  }
}

export const alfiyaStore = new AlfiyaStore();
