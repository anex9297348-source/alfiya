import React, {
  Component,
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
  useSyncExternalStore,
} from 'react';
import {
  LayoutShell,
  type ToastMessage,
} from './components/LayoutShell';
import { KithabPdfPage } from './features/book-viewer/KithabPdfPage';
import { DashboardPage } from './features/dashboard/DashboardPage';
import { SettingsPage } from './features/settings/SettingsPage';
import { SavedSheetsPage } from './features/sheets/SavedSheetsPage';
import { StudentProfile } from './features/students/StudentProfile';
import { StudentsPage } from './features/students/StudentsPage';
import { dictionaries, I18nContext } from './i18n';
import { buildScheduledCountsForActiveStudents } from './lib/calendar';
import { getTodayDateString } from './lib/dates';
import { alfiyaStore } from './lib/indexedDb';
import type { NavSection } from './lib/types';

class AppErrorBoundary extends Component<
  { children: React.ReactNode },
  { hasError: boolean; message: string }
> {
  constructor(props: { children: React.ReactNode }) {
    super(props);
    this.state = { hasError: false, message: '' };
  }

  static getDerivedStateFromError(error: Error) {
    return { hasError: true, message: error.message || 'Unexpected error' };
  }

  render() {
    if (this.state.hasError) {
      return (
        <div className="min-h-screen flex items-center justify-center p-6 bg-[#F8F6F1] dark:bg-[#16101F] text-[#2D1146] dark:text-[#EDE7F6]">
          <div className="max-w-md rounded-2xl bg-white dark:bg-[#211833] border border-[#E7DCF3] dark:border-[#34264F] p-6 text-center space-y-4">
            <h1 className="font-display text-3xl font-semibold">Alfiya</h1>
            <p className="text-sm text-[#6B4A8E] dark:text-[#B79ADB]">
              {this.state.message}
            </p>
            <button
              type="button"
              onClick={() => window.location.reload()}
              className="min-h-[44px] px-5 rounded-2xl bg-[#6B4A8E] text-white text-sm font-medium cursor-pointer"
            >
              Reload
            </button>
          </div>
        </div>
      );
    }
    return this.props.children;
  }
}

function AlfiyaAppInner() {
  const snapshot = useSyncExternalStore(
    alfiyaStore.subscribe,
    alfiyaStore.getSnapshot,
  );

  const [todayDate, setTodayDate] = useState(() => getTodayDateString());
  const [selectedDate, setSelectedDate] = useState(() => getTodayDateString());
  const [activeNav, setActiveNav] = useState<NavSection>('dashboard');

  const [selectedStudentId, setSelectedStudentId] = useState<string | null>(null);
  const [profileInitialTab, setProfileInitialTab] = useState<'review' | 'history'>('review');
  const [profileRecitationId, setProfileRecitationId] = useState<string | undefined>(undefined);
  const [bookTargetPage, setBookTargetPage] = useState<number>(1);
  const [bookReturnStudent, setBookReturnStudent] = useState<{
    studentId: string;
    studentName: string;
    recitationId?: string;
  } | null>(null);

  const [isOnline, setIsOnline] = useState(() =>
    typeof navigator !== 'undefined' ? navigator.onLine : true,
  );
  const [toast, setToast] = useState<ToastMessage | null>(null);
  const toastTimerRef = useRef<number | null>(null);

  const [systemDark, setSystemDark] = useState(() =>
    typeof window !== 'undefined'
      ? window.matchMedia('(prefers-color-scheme: dark)').matches
      : false,
  );

  // Boot IndexedDB store
  useEffect(() => {
    void alfiyaStore.init();
  }, []);

  // Online/offline listeners
  useEffect(() => {
    const onOnline = () => setIsOnline(true);
    const onOffline = () => setIsOnline(false);
    window.addEventListener('online', onOnline);
    window.addEventListener('offline', onOffline);
    return () => {
      window.removeEventListener('online', onOnline);
      window.removeEventListener('offline', onOffline);
    };
  }, []);

  // Refresh local date every minute so midnight rollover stays accurate
  useEffect(() => {
    const id = window.setInterval(() => {
      const nowDate = getTodayDateString();
      setTodayDate((prev) => (prev === nowDate ? prev : nowDate));
    }, 60_000);
    return () => window.clearInterval(id);
  }, []);

  // Watch OS color scheme
  useEffect(() => {
    const mq = window.matchMedia('(prefers-color-scheme: dark)');
    const onChange = (e: MediaQueryListEvent) => setSystemDark(e.matches);
    mq.addEventListener('change', onChange);
    return () => mq.removeEventListener('change', onChange);
  }, []);

  const resolvedTheme: 'light' | 'dark' =
    snapshot.settings.theme === 'system'
      ? systemDark
        ? 'dark'
        : 'light'
      : snapshot.settings.theme;

  // Apply .dark class and lang attribute (always keep UI dir="ltr")
  useEffect(() => {
    const root = document.documentElement;
    if (resolvedTheme === 'dark') {
      root.classList.add('dark');
    } else {
      root.classList.remove('dark');
    }
    root.lang = snapshot.settings.language;
    root.dir = 'ltr';
  }, [resolvedTheme, snapshot.settings.language]);

  const lang = snapshot.settings.language;
  const t = dictionaries[lang];

  const showToast = useCallback(
    (
      text: string,
      opts?: { variant?: 'default' | 'error'; undoAction?: () => void },
    ) => {
      if (toastTimerRef.current) window.clearTimeout(toastTimerRef.current);
      setToast({
        id: String(Date.now()),
        text,
        variant: opts?.variant,
        undoAction: opts?.undoAction,
      });
      toastTimerRef.current = window.setTimeout(() => {
        setToast(null);
      }, opts?.undoAction ? 6500 : 3500);
    },
    [],
  );

  const scheduledCounts = useMemo(
    () =>
      buildScheduledCountsForActiveStudents(
        snapshot.students,
        snapshot.recitations,
      ),
    [snapshot.students, snapshot.recitations],
  );

  const handleNavigate = (nav: NavSection) => {
    setSelectedStudentId(null);
    setBookReturnStudent(null);
    setActiveNav(nav);
  };

  const handleOpenStudentProfile = (
    studentId: string,
    tab: 'review' | 'history' = 'review',
    recitationId?: string,
  ) => {
    setSelectedStudentId(studentId);
    setProfileInitialTab(tab);
    setProfileRecitationId(recitationId);
    setBookReturnStudent(null);
    setActiveNav('students');
  };

  const handleOpenKithabPage = (
    page?: number,
    fromStudent?: { studentId: string; studentName: string; recitationId?: string },
  ) => {
    if (page && page > 0) setBookTargetPage(page);
    setBookReturnStudent(fromStudent ?? null);
    setSelectedStudentId(null);
    setActiveNav('book');
  };

  const selectedStudent = useMemo(
    () =>
      selectedStudentId
        ? snapshot.students.find((s) => s.id === selectedStudentId) ?? null
        : null,
    [selectedStudentId, snapshot.students],
  );

  return (
    <I18nContext.Provider value={{ lang, t }}>
      <LayoutShell
        activeNav={activeNav}
        onNavigate={handleNavigate}
        students={snapshot.students}
        onSelectStudentFromSearch={(id) => handleOpenStudentProfile(id, 'review')}
        todayDate={todayDate}
        selectedDate={selectedDate}
        scheduledCounts={scheduledCounts}
        onCalendarSelectDate={(dateStr) => {
          setSelectedDate(dateStr);
          setSelectedStudentId(null);
          setActiveNav('dashboard');
        }}
        resolvedTheme={resolvedTheme}
        themePreference={snapshot.settings.theme}
        onToggleTheme={() =>
          void alfiyaStore.updateSettings({
            theme: resolvedTheme === 'dark' ? 'light' : 'dark',
          })
        }
        isOnline={isOnline}
        toast={toast}
        onDismissToast={() => setToast(null)}
      >
            {!snapshot.initialized ? (
              /* Loading Skeleton */
              <div className="space-y-6 animate-pulse" aria-busy="true">
                <div className="h-9 w-48 rounded-xl bg-[#EFE8F7] dark:bg-[#2A1F40]" />
                <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3.5">
                  {Array.from({ length: 6 }).map((_, i) => (
                    <div
                      key={i}
                      className="h-32 rounded-2xl bg-[#EFE8F7] dark:bg-[#2A1F40]"
                    />
                  ))}
                </div>
                <div className="h-44 rounded-2xl bg-white dark:bg-[#211833]" />
              </div>
            ) : selectedStudent ? (
              <StudentProfile
                student={selectedStudent}
                allStudents={snapshot.students}
                recitations={snapshot.recitations}
                todayDate={todayDate}
                initialTab={profileInitialTab}
                initialRecitationId={profileRecitationId}
                sessionToken={null}
                onBack={() => setSelectedStudentId(null)}
                onSwitchStudent={(id) => {
                  setSelectedStudentId(id);
                  setProfileRecitationId(undefined);
                }}
                onOpenInBook={(pdfPage) =>
                  handleOpenKithabPage(pdfPage, {
                    studentId: selectedStudent.id,
                    studentName: selectedStudent.name,
                    recitationId: profileRecitationId,
                  })
                }
                onToast={showToast}
              />
            ) : activeNav === 'dashboard' ? (
              <DashboardPage
                students={snapshot.students}
                recitations={snapshot.recitations}
                revisions={snapshot.revisions}
                todayDate={todayDate}
                selectedDate={selectedDate}
                onSelectDate={setSelectedDate}
                onOpenStudentsPage={() => handleNavigate('students')}
                onToast={showToast}
              />
            ) : activeNav === 'students' ? (
              <StudentsPage
                students={snapshot.students}
                recitations={snapshot.recitations}
                revisions={snapshot.revisions}
                todayDate={todayDate}
                selectedDate={selectedDate}
                onSelectDate={setSelectedDate}
                onSelectStudent={(id) => handleOpenStudentProfile(id, 'review')}
                onToast={showToast}
              />
            ) : activeNav === 'book' ? (
              <KithabPdfPage
                hasPdf={Boolean(snapshot.kithabPdfMeta)}
                totalPagesMeta={snapshot.kithabPdfMeta?.totalPages ?? 75}
                initialPage={bookTargetPage}
                onPageChange={setBookTargetPage}
                returnToStudentName={bookReturnStudent?.studentName ?? null}
                onReturnToStudent={
                  bookReturnStudent
                    ? () =>
                        handleOpenStudentProfile(
                          bookReturnStudent.studentId,
                          'review',
                          bookReturnStudent.recitationId,
                        )
                    : undefined
                }
                onReturnToStudentsList={
                  bookReturnStudent ? () => handleNavigate('students') : undefined
                }
                onToast={showToast}
              />
            ) : activeNav === 'sheets' ? (
              <SavedSheetsPage
                savedSheets={snapshot.savedSheets}
                todayDate={todayDate}
                onToast={showToast}
              />
            ) : (
              <SettingsPage
                settings={snapshot.settings}
                students={snapshot.students}
                recitations={snapshot.recitations}
                revisions={snapshot.revisions}
                cloudUserEmail={snapshot.cloudUserEmail}
                onToast={showToast}
              />
            )}
      </LayoutShell>
    </I18nContext.Provider>
  );
}

export default function App() {
  return (
    <AppErrorBoundary>
      <AlfiyaAppInner />
    </AppErrorBoundary>
  );
}
