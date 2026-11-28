import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  BookOpen,
  FileSpreadsheet,
  LayoutDashboard,
  Moon,
  Search,
  Settings,
  Sun,
  User,
  Users,
  Wifi,
  WifiOff,
  X,
} from 'lucide-react';
import { useI18n } from '../i18n';
import { formatNumber } from '../lib/dates';
import { matchesStudentSearch } from '../lib/stats';
import type { NavSection, Student, ThemePreference } from '../lib/types';
import { AlfiyaMark } from './AlfiyaLogo';
import { PWAInstallButton } from './PWAInstallButton';
import { SidebarCalendar, SidebarLiveClock } from './SidebarCalendar';

export interface ToastMessage {
  id: string;
  text: string;
  variant?: 'default' | 'error';
  undoAction?: () => void;
}

interface LayoutShellProps {
  activeNav: NavSection;
  onNavigate: (nav: NavSection) => void;
  students: Student[];
  onSelectStudentFromSearch: (studentId: string) => void;
  todayDate: string;
  selectedDate: string;
  scheduledCounts: Record<string, number>;
  onCalendarSelectDate: (dateStr: string) => void;
  resolvedTheme: 'light' | 'dark';
  themePreference: ThemePreference;
  onToggleTheme: () => void;
  isOnline: boolean;
  toast: ToastMessage | null;
  onDismissToast: () => void;
  children: React.ReactNode;
}

export const LayoutShell: React.FC<LayoutShellProps> = ({
  activeNav,
  onNavigate,
  students,
  onSelectStudentFromSearch,
  todayDate,
  selectedDate,
  scheduledCounts,
  onCalendarSelectDate,
  resolvedTheme,
  onToggleTheme,
  isOnline,
  toast,
  onDismissToast,
  children,
}) => {
  const { t, lang } = useI18n();
  const [searchQuery, setSearchQuery] = useState('');
  const [searchOpen, setSearchOpen] = useState(false);
  const [accountOpen, setAccountOpen] = useState(false);

  const searchBoxRef = useRef<HTMLDivElement>(null);
  const accountRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const onOutside = (e: MouseEvent) => {
      const target = e.target as Node;
      if (searchBoxRef.current && !searchBoxRef.current.contains(target)) {
        setSearchOpen(false);
      }
      if (accountRef.current && !accountRef.current.contains(target)) {
        setAccountOpen(false);
      }
    };
    document.addEventListener('mousedown', onOutside);
    return () => document.removeEventListener('mousedown', onOutside);
  }, []);

  const searchMatches = useMemo(() => {
    const q = searchQuery.trim();
    if (!q) return [];
    return students.filter((s) => matchesStudentSearch(s, q)).slice(0, 8);
  }, [students, searchQuery]);

  const navItems: Array<{ id: NavSection; label: string; icon: React.ReactNode }> = [
    { id: 'dashboard', label: t.nav.dashboard, icon: <LayoutDashboard className="w-5 h-5" /> },
    { id: 'students', label: t.nav.students, icon: <Users className="w-5 h-5" /> },
    { id: 'book', label: t.nav.book, icon: <BookOpen className="w-5 h-5" /> },
    { id: 'sheets', label: t.nav.sheets, icon: <FileSpreadsheet className="w-5 h-5" /> },
    { id: 'settings', label: t.nav.settings, icon: <Settings className="w-5 h-5" /> },
  ];

  return (
    <div className="min-h-screen w-full flex bg-[#F8F6F1] dark:bg-[#16101F] text-[#2D1146] dark:text-[#EDE7F6] transition-colors">
      {/* Desktop & Tablet Left Plum Sidebar */}
      <aside className="hidden md:flex md:flex-col w-[264px] shrink-0 bg-[#2D1146] text-[#EFE8F7] sticky top-0 h-screen overflow-y-auto border-r border-white/10">
        <div className="px-5 pt-6 pb-4 flex items-center gap-3">
          <AlfiyaMark className="w-10 h-10 shrink-0" variant="light" />
          <span className="font-display text-3xl font-semibold tracking-tight text-white whitespace-nowrap">
            {t.app.name}
          </span>
        </div>

        <nav aria-label="Main navigation" className="px-3 space-y-1">
          {navItems.map((item) => {
            const active = activeNav === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => onNavigate(item.id)}
                aria-current={active ? 'page' : undefined}
                className={`w-full min-h-[44px] px-3.5 rounded-2xl flex items-center gap-3 text-sm font-medium transition cursor-pointer whitespace-nowrap ${
                  active
                    ? 'bg-[#6B4A8E] text-white shadow-md shadow-black/20'
                    : 'text-[#EFE8F7]/85 hover:bg-white/10 hover:text-white'
                }`}
              >
                {item.icon}
                <span>{item.label}</span>
              </button>
            );
          })}
        </nav>

        <div className="px-3 mt-5 space-y-2.5">
          <SidebarCalendar
            todayDate={todayDate}
            selectedDate={selectedDate}
            scheduledCounts={scheduledCounts}
            onSelectDate={onCalendarSelectDate}
          />
          <SidebarLiveClock />
        </div>

        <div className="mt-auto px-4 py-4 space-y-2.5 border-t border-white/10">
          <PWAInstallButton compact />
          <div className="flex items-center justify-between text-xs text-[#EFE8F7]/90">
            <span className="flex items-center gap-1.5 font-medium">
              {isOnline ? (
                <Wifi className="w-3.5 h-3.5 text-[#B79ADB]" />
              ) : (
                <WifiOff className="w-3.5 h-3.5 text-amber-300" />
              )}
              {isOnline ? t.app.online : t.app.offline}
            </span>
          </div>
          <p className="text-[11px] text-[#B79ADB]/85">{t.app.savedOnDevice}</p>
        </div>
      </aside>

      {/* Main Content Area */}
      <div className="flex-1 min-w-0 flex flex-col min-h-screen">
        {/* Top Bar */}
        <header className="sticky top-0 z-30 min-h-16 py-2.5 md:py-0 md:h-16 px-4 sm:px-6 flex flex-wrap md:flex-nowrap items-center justify-between gap-2.5 md:gap-3 bg-[#F8F6F1]/95 dark:bg-[#16101F]/95 backdrop-blur-md border-b border-[#E7DCF3] dark:border-[#2E2147]">
          {/* Mobile Brand Mark */}
          <div className="flex md:hidden items-center gap-2 shrink-0">
            <AlfiyaMark className="w-8 h-8" variant="plum" />
            <span className="font-display text-2xl font-semibold text-[#2D1146] dark:text-[#EDE7F6]">
              {t.app.name}
            </span>
          </div>

          {/* Search input */}
          <div ref={searchBoxRef} className="relative order-3 basis-full md:order-none md:basis-auto md:flex-1 md:max-w-xl">
            <Search className="w-4 h-4 text-[#6B4A8E] dark:text-[#B79ADB] absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="search"
              value={searchQuery}
              onFocus={() => setSearchOpen(true)}
              onChange={(e) => {
                setSearchQuery(e.target.value);
                setSearchOpen(true);
              }}
              placeholder={t.topBar.searchPlaceholder}
              aria-label={t.topBar.searchPlaceholder}
              className="w-full min-h-[44px] rounded-2xl bg-white dark:bg-[#211833] border border-[#E2D6F2] dark:border-[#34264F] pl-10 pr-9 text-sm text-[#2D1146] dark:text-[#EDE7F6] placeholder:text-[#6B4A8E]/60 dark:placeholder:text-[#B79ADB]/55 focus:border-[#6B4A8E] dark:focus:border-[#B79ADB] focus:outline-none transition"
            />
            {searchQuery && (
              <button
                type="button"
                aria-label={t.common.close}
                onClick={() => {
                  setSearchQuery('');
                  setSearchOpen(false);
                }}
                className="absolute right-1 top-1/2 -translate-y-1/2 min-w-[36px] min-h-[36px] flex items-center justify-center rounded-xl text-[#6B4A8E] dark:text-[#B79ADB]"
              >
                <X className="w-4 h-4" />
              </button>
            )}

            {searchOpen && searchQuery.trim().length > 0 && (
              <div className="absolute left-0 right-0 mt-1.5 rounded-2xl bg-white dark:bg-[#211833] border border-[#D9CBEB] dark:border-[#3E2E5E] shadow-xl overflow-hidden z-40">
                {searchMatches.length === 0 ? (
                  <p className="px-4 py-4 text-sm text-[#6B4A8E] dark:text-[#B79ADB]">
                    {t.topBar.noSearchMatches}
                  </p>
                ) : (
                  <ul className="divide-y divide-[#EFE8F7] dark:divide-[#2F2248] max-h-80 overflow-y-auto">
                    {searchMatches.map((stu) => (
                      <li key={stu.id}>
                        <button
                          type="button"
                          onClick={() => {
                            setSearchOpen(false);
                            setSearchQuery('');
                            onSelectStudentFromSearch(stu.id);
                          }}
                          className="w-full min-h-[48px] px-4 py-2.5 flex items-center justify-between gap-3 text-left hover:bg-[#EFE8F7]/60 dark:hover:bg-[#2E2147] transition cursor-pointer"
                        >
                          <div className="min-w-0">
                            <p className="text-sm font-medium text-[#2D1146] dark:text-[#EDE7F6] truncate">
                              {stu.name}
                            </p>
                            <p className="text-xs text-[#6B4A8E] dark:text-[#B79ADB] tabular-nums">
                              {t.students.rollNo} {formatNumber(stu.rollNo, lang)} ·{' '}
                              {t.students.admissionNo} {stu.admissionNo || '—'}
                              {stu.status === 'archived' ? ` · ${t.students.archivedBadge}` : ''}
                            </p>
                          </div>
                        </button>
                      </li>
                    ))}
                  </ul>
                )}
              </div>
            )}
          </div>

          {/* Right Controls: Theme Toggle, Account Menu */}
          <div className="flex items-center gap-1.5 shrink-0">
            {/* Theme Toggle */}
            <button
              type="button"
              onClick={onToggleTheme}
              aria-label={t.topBar.toggleTheme}
              className="min-w-[44px] min-h-[44px] rounded-2xl flex items-center justify-center bg-white dark:bg-[#211833] border border-[#E2D6F2] dark:border-[#34264F] text-[#2D1146] dark:text-[#EDE7F6] hover:bg-[#EFE8F7] dark:hover:bg-[#2E2147] transition cursor-pointer"
            >
              {resolvedTheme === 'dark' ? (
                <Sun className="w-4 h-4 text-[#B79ADB]" />
              ) : (
                <Moon className="w-4 h-4 text-[#6B4A8E]" />
              )}
            </button>

            {/* Account Menu */}
            <div ref={accountRef} className="relative">
              <button
                type="button"
                aria-label={t.topBar.accountMenu}
                aria-expanded={accountOpen}
                onClick={() => setAccountOpen((prev) => !prev)}
                className="min-w-[44px] min-h-[44px] rounded-2xl flex items-center justify-center bg-[#2D1146] dark:bg-[#6B4A8E] text-white hover:bg-[#3F1A60] dark:hover:bg-[#7A57A0] transition cursor-pointer"
              >
                <User className="w-4 h-4" />
              </button>

              {accountOpen && (
                <div className="absolute right-0 mt-2 w-56 rounded-2xl bg-white dark:bg-[#211833] border border-[#D9CBEB] dark:border-[#3E2E5E] shadow-xl overflow-hidden z-40 p-1.5">
                  <div className="px-3 py-2 border-b border-[#EFE8F7] dark:border-[#34264F] mb-1">
                    <p className="text-xs font-medium text-[#6B4A8E] dark:text-[#B79ADB]">
                      {isOnline ? t.app.online : t.app.offline} · {t.app.savedOnDevice}
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      setAccountOpen(false);
                      onNavigate('settings');
                    }}
                    className="w-full min-h-[44px] px-3 rounded-xl flex items-center gap-2.5 text-sm text-[#2D1146] dark:text-[#EDE7F6] hover:bg-[#EFE8F7] dark:hover:bg-[#2E2147] cursor-pointer"
                  >
                    <Settings className="w-4 h-4 text-[#6B4A8E] dark:text-[#B79ADB]" />
                    {t.nav.settings}
                  </button>
                </div>
              )}
            </div>
          </div>
        </header>

        {/* Main Viewport */}
        <main className="flex-1 w-full max-w-[1280px] mx-auto px-4 sm:px-6 lg:px-8 py-6 pb-24 md:pb-10">
          {children}
        </main>
      </div>

      {/* Phone Bottom Navigation */}
      <nav
        aria-label="Mobile navigation"
        className="md:hidden fixed bottom-0 left-0 right-0 z-30 h-16 bg-white/95 dark:bg-[#211833]/95 backdrop-blur-md border-t border-[#E2D6F2] dark:border-[#34264F] grid grid-cols-5 items-center px-1"
      >
        {navItems.map((item) => {
          const active = activeNav === item.id;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => onNavigate(item.id)}
              aria-current={active ? 'page' : undefined}
              className={`min-h-[48px] flex flex-col items-center justify-center gap-0.5 rounded-xl transition cursor-pointer ${
                active
                  ? 'text-[#6B4A8E] dark:text-[#B79ADB] font-semibold'
                  : 'text-[#6B4A8E]/65 dark:text-[#B79ADB]/65'
              }`}
            >
              {item.icon}
              <span className="text-[11px] leading-tight truncate max-w-full px-1">
                {item.label}
              </span>
            </button>
          );
        })}
      </nav>

      {/* Toast Notification with Optional Undo */}
      {toast && (
        <div
          role="status"
          aria-live="polite"
          className={`fixed z-50 bottom-20 md:bottom-6 right-4 left-4 sm:left-auto sm:min-w-[300px] sm:max-w-md rounded-2xl px-4 py-3 shadow-xl flex items-center justify-between gap-3 border ${
            toast.variant === 'error'
              ? 'bg-red-700 text-white border-red-800'
              : 'bg-[#2D1146] text-white border-[#6B4A8E]/60'
          }`}
        >
          <span className="text-sm font-medium">{toast.text}</span>
          <div className="flex items-center gap-2 shrink-0">
            {toast.undoAction && (
              <button
                type="button"
                onClick={() => {
                  toast.undoAction?.();
                  onDismissToast();
                }}
                className="min-h-[36px] px-3 rounded-xl bg-[#B79ADB] text-[#2D1146] text-xs font-semibold hover:bg-[#EFE8F7] transition cursor-pointer whitespace-nowrap"
              >
                {t.dashboard.undo}
              </button>
            )}
            <button
              type="button"
              aria-label={t.common.close}
              onClick={onDismissToast}
              className="min-w-[36px] min-h-[36px] flex items-center justify-center rounded-xl hover:bg-white/10 cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>
      )}
    </div>
  );
};
