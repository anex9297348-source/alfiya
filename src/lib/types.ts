export type StudentStatus = 'active' | 'archived';

export interface Student {
  id: string;
  name: string;
  nameLower: string;
  rollNo: number;
  admissionNo: string;
  className: string;
  phone: string;
  notes: string;
  startDate: string; // YYYY-MM-DD local date
  status: StudentStatus;
  archivedAt: string | null;
  createdAt: string;
  updatedAt: string;
}

export type RecitationType = 'new' | 'revision';
export type RecitationResult = 'pending' | 'approved' | 'needs_correction' | 'not_recited';

export interface Recitation {
  id: string;
  studentId: string;
  date: string; // YYYY-MM-DD local date
  fromVerse: number;
  toVerse: number;
  type: RecitationType;
  result: RecitationResult;
  locked: boolean;
  remarks: string;
  mistakeVerses: number[];
  audioBlobKey: string | null;
  audioDurationSec: number | null;
  createdAt: string;
  updatedAt: string;
}

export type RevisionStage = 1 | 2 | 3 | 4;

export interface Revision {
  id: string;
  studentId: string;
  fromVerse: number;
  toVerse: number;
  dueDate: string; // YYYY-MM-DD local date
  stage: RevisionStage;
  done: boolean;
}

export type ThemePreference = 'light' | 'dark' | 'system';
export type LanguageCode = 'en' | 'ml';

export interface NotificationSettings {
  dailySummaryEnabled: boolean;
  dailySummaryTime: string; // HH:MM
  revisionDueEnabled: boolean;
  pendingCorrectionsEnabled: boolean;
}

export interface PinLockConfig {
  enabled: boolean;
  salt: string;
  hash: string;
  autoLockMinutes: number; // 1, 5, 15, 30, 0 (never)
}

export interface AppSettings {
  theme: ThemePreference;
  language: LanguageCode;
  notifications: NotificationSettings;
  appLock: PinLockConfig;
  seededStudents: boolean;
}

export interface KithabPdfRecord {
  id: 'primary';
  fileName: string;
  sizeBytes: number;
  totalPages: number;
  buffer: ArrayBuffer;
  uploadedAt: string;
}

export interface AudioRecord {
  key: string;
  blob: Blob;
  mimeType: string;
  durationSec: number;
  createdAt: string;
}

export type SheetStudentStatus =
  | 'completed'
  | 'needs_correction'
  | 'pending'
  | 'overdue'
  | 'not_completed';

export interface StudentSheetRow {
  studentId: string;
  rollNo: number;
  admissionNo: string;
  studentName: string;
  status: SheetStudentStatus;
  fromVerse?: number | null;
  toVerse?: number | null;
  faslTitle?: string | null;
}

export interface StudentStatusSheet {
  id: string;
  title: string;
  savedAt: string; // ISO timestamp
  date: string; // YYYY-MM-DD local date
  source: 'clear_all' | 'manual';
  counts: {
    total: number;
    completed: number;
    needsCorrection: number;
    pending: number;
    overdue: number;
    notCompleted: number;
  };
  rows: StudentSheetRow[];
}

export type NavSection = 'dashboard' | 'students' | 'book' | 'sheets' | 'settings';

export type DashboardFilter =
  | 'all'
  | 'today'
  | 'completed'
  | 'pending'
  | 'corrections'
  | 'revisions';

export interface ExportBundle {
  version: 1;
  exportedAt: string;
  students: Student[];
  recitations: Recitation[];
  revisions: Revision[];
  savedSheets?: StudentStatusSheet[];
  settings?: Partial<Pick<AppSettings, 'theme' | 'language' | 'notifications'>>;
}
