import React, { useRef, useState } from 'react';
import {
  Bell,
  Cloud,
  Download,
  Globe,
  Monitor,
  Moon,
  Sun,
  Upload,
} from 'lucide-react';
import { ConfirmDialog } from '../../components/ConfirmDialog';
import { useI18n } from '../../i18n';
import { formatNumber, getTodayDateString } from '../../lib/dates';
import {
  buildExportBundle,
  buildRecitationsCsv,
  buildStudentsCsv,
  triggerFileDownload,
  validateExportBundle,
  type RestoreValidationResult,
} from '../../lib/exportRestore';
import { signInWithGoogleForSync, signOutFirebaseSync } from '../../lib/firebase';
import { alfiyaStore } from '../../lib/indexedDb';
import type {
  AppSettings,
  LanguageCode,
  Recitation,
  Revision,
  Student,
  ThemePreference,
} from '../../lib/types';

type SettingsTab = 'appearance' | 'language' | 'notifications' | 'data' | 'security';

interface SettingsPageProps {
  settings: AppSettings;
  students: Student[];
  recitations: Recitation[];
  revisions: Revision[];
  cloudUserEmail: string | null;
  onToast: (text: string, opts?: { variant?: 'default' | 'error' }) => void;
}

export const SettingsPage: React.FC<SettingsPageProps> = ({
  settings,
  students,
  recitations,
  revisions,
  cloudUserEmail,
  onToast,
}) => {
  const { t, lang } = useI18n();
  const [activeTab, setActiveTab] = useState<SettingsTab>('appearance');

  // Notifications permission state
  const [notifPerm, setNotifPerm] = useState<NotificationPermission | 'unsupported'>(() => {
    if (typeof window === 'undefined' || !('Notification' in window)) return 'unsupported';
    return Notification.permission;
  });

  // Restore state
  const restoreInputRef = useRef<HTMLInputElement | null>(null);
  const [restorePreview, setRestorePreview] = useState<RestoreValidationResult | null>(null);
  const [restoreMode, setRestoreMode] = useState<'merge' | 'replace'>('merge');
  const [restoreConfirmOpen, setRestoreConfirmOpen] = useState(false);

  const [cloudConnecting, setCloudConnecting] = useState(false);

  const tabs: Array<{ id: SettingsTab; label: string; icon: React.ReactNode }> = [
    { id: 'appearance', label: t.settings.tabs.appearance, icon: <Sun className="w-4 h-4" /> },
    { id: 'language', label: t.settings.tabs.language, icon: <Globe className="w-4 h-4" /> },
    { id: 'notifications', label: t.settings.tabs.notifications, icon: <Bell className="w-4 h-4" /> },
    { id: 'data', label: t.settings.tabs.data, icon: <Download className="w-4 h-4" /> },
    { id: 'security', label: t.settings.tabs.security, icon: <Cloud className="w-4 h-4" /> },
  ];

  const handleRequestNotifPermission = async () => {
    if (typeof window === 'undefined' || !('Notification' in window)) return;
    const perm = await Notification.requestPermission();
    setNotifPerm(perm);
  };

  const handleChooseRestoreFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    try {
      const text = await file.text();
      const parsed = JSON.parse(text);
      const checked = validateExportBundle(parsed);
      setRestorePreview(checked);
      if (!checked.ok) {
        onToast(checked.error || t.settings.data.invalidFile, { variant: 'error' });
      }
    } catch {
      setRestorePreview({ ok: false, error: t.settings.data.invalidFile });
      onToast(t.settings.data.invalidFile, { variant: 'error' });
    }
  };

  const handleConnectCloud = async () => {
    setCloudConnecting(true);
    try {
      await signInWithGoogleForSync();
      onToast(t.dashboard.savedWithUndo);
    } catch (err) {
      console.error('Google sync sign-in failed:', err);
      onToast(t.common.error, { variant: 'error' });
    } finally {
      setCloudConnecting(false);
    }
  };

  return (
    <div className="space-y-6">
      <h1 className="font-display text-3xl sm:text-4xl font-semibold text-[#2D1146] dark:text-[#EDE7F6]">
        {t.settings.title}
      </h1>

      {/* Tabs */}
      <div
        role="tablist"
        aria-label={t.settings.title}
        className="flex flex-wrap items-center gap-1.5 p-1.5 rounded-2xl bg-[#EFE8F7] dark:bg-[#2A1F40] border border-[#E2D6F2] dark:border-[#3B2C59]"
      >
        {tabs.map((tab) => (
          <button
            key={tab.id}
            type="button"
            role="tab"
            aria-selected={activeTab === tab.id}
            onClick={() => setActiveTab(tab.id)}
            className={`min-h-[42px] px-4 rounded-xl text-sm font-medium flex items-center gap-2 transition cursor-pointer whitespace-nowrap ${
              activeTab === tab.id
                ? 'bg-white dark:bg-[#211833] text-[#2D1146] dark:text-[#EDE7F6] shadow-xs'
                : 'text-[#6B4A8E] dark:text-[#B79ADB] hover:text-[#2D1146] dark:hover:text-white'
            }`}
          >
            {tab.icon}
            <span>{tab.label}</span>
          </button>
        ))}
      </div>

      {/* Tab Panel */}
      <section className="rounded-2xl bg-white dark:bg-[#211833] border border-[#E7DCF3] dark:border-[#34264F] p-6 shadow-xs">
        {activeTab === 'appearance' && (
          <div className="space-y-4">
            <div>
              <h2 className="font-display text-2xl font-semibold text-[#2D1146] dark:text-[#EDE7F6]">
                {t.settings.appearance.heading}
              </h2>
              <p className="mt-1 text-sm text-[#6B4A8E] dark:text-[#B79ADB]">
                {t.settings.appearance.description}
              </p>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 max-w-xl">
              {(
                [
                  { id: 'light', label: t.settings.appearance.light, icon: <Sun className="w-5 h-5" /> },
                  { id: 'dark', label: t.settings.appearance.dark, icon: <Moon className="w-5 h-5" /> },
                  { id: 'system', label: t.settings.appearance.system, icon: <Monitor className="w-5 h-5" /> },
                ] as Array<{ id: ThemePreference; label: string; icon: React.ReactNode }>
              ).map((opt) => (
                <button
                  key={opt.id}
                  type="button"
                  aria-pressed={settings.theme === opt.id}
                  onClick={() => void alfiyaStore.updateSettings({ theme: opt.id })}
                  className={`min-h-[56px] p-4 rounded-2xl border-2 flex items-center justify-center gap-2.5 text-sm font-semibold transition cursor-pointer ${
                    settings.theme === opt.id
                      ? 'border-[#6B4A8E] bg-[#EFE8F7] dark:bg-[#2E2147] text-[#2D1146] dark:text-white'
                      : 'border-[#E7DCF3] dark:border-[#34264F] bg-[#F8F6F1] dark:bg-[#16101F] text-[#4B3663] dark:text-[#CFC3E3] hover:border-[#B79ADB]'
                  }`}
                >
                  {opt.icon}
                  {opt.label}
                </button>
              ))}
            </div>
          </div>
        )}

        {activeTab === 'language' && (
          <div className="space-y-4">
            <div>
              <h2 className="font-display text-2xl font-semibold text-[#2D1146] dark:text-[#EDE7F6]">
                {t.settings.language.heading}
              </h2>
              <p className="mt-1 text-sm text-[#6B4A8E] dark:text-[#B79ADB]">
                {t.settings.language.description}
              </p>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 max-w-lg">
              {(
                [
                  { id: 'en', label: t.settings.language.english },
                  { id: 'ml', label: t.settings.language.malayalam },
                ] as Array<{ id: LanguageCode; label: string }>
              ).map((opt) => (
                <button
                  key={opt.id}
                  type="button"
                  aria-pressed={settings.language === opt.id}
                  onClick={() => void alfiyaStore.updateSettings({ language: opt.id })}
                  className={`min-h-[56px] p-4 rounded-2xl border-2 text-sm font-semibold transition cursor-pointer ${
                    settings.language === opt.id
                      ? 'border-[#6B4A8E] bg-[#EFE8F7] dark:bg-[#2E2147] text-[#2D1146] dark:text-white'
                      : 'border-[#E7DCF3] dark:border-[#34264F] bg-[#F8F6F1] dark:bg-[#16101F] text-[#4B3663] dark:text-[#CFC3E3] hover:border-[#B79ADB]'
                  }`}
                >
                  {opt.label}
                </button>
              ))}
            </div>
          </div>
        )}

        {activeTab === 'notifications' && (
          <div className="space-y-5 max-w-2xl">
            <h2 className="font-display text-2xl font-semibold text-[#2D1146] dark:text-[#EDE7F6]">
              {t.settings.notifications.heading}
            </h2>

            <div className="space-y-3">
              <label className="flex items-center justify-between gap-4 p-4 rounded-2xl bg-[#F8F6F1] dark:bg-[#16101F] border border-[#EFE8F7] dark:border-[#34264F] cursor-pointer">
                <span className="text-sm font-medium text-[#2D1146] dark:text-[#EDE7F6]">
                  {t.settings.notifications.dailySummary}
                </span>
                <input
                  type="checkbox"
                  checked={settings.notifications.dailySummaryEnabled}
                  onChange={(e) =>
                    void alfiyaStore.updateSettings({
                      notifications: {
                        ...settings.notifications,
                        dailySummaryEnabled: e.target.checked,
                      },
                    })
                  }
                  className="w-5 h-5 accent-[#6B4A8E]"
                />
              </label>

              {settings.notifications.dailySummaryEnabled && (
                <div className="pl-4 flex items-center gap-3">
                  <label
                    htmlFor="daily-summary-time"
                    className="text-sm text-[#6B4A8E] dark:text-[#B79ADB]"
                  >
                    {t.settings.notifications.dailySummaryTime}
                  </label>
                  <input
                    id="daily-summary-time"
                    type="time"
                    value={settings.notifications.dailySummaryTime}
                    onChange={(e) =>
                      void alfiyaStore.updateSettings({
                        notifications: {
                          ...settings.notifications,
                          dailySummaryTime: e.target.value,
                        },
                      })
                    }
                    className="min-h-[42px] px-3 rounded-xl border border-[#D9CBEB] dark:border-[#3E2E5E] bg-[#F8F6F1] dark:bg-[#16101F] text-sm tabular-nums"
                  />
                </div>
              )}

              <label className="flex items-center justify-between gap-4 p-4 rounded-2xl bg-[#F8F6F1] dark:bg-[#16101F] border border-[#EFE8F7] dark:border-[#34264F] cursor-pointer">
                <span className="text-sm font-medium text-[#2D1146] dark:text-[#EDE7F6]">
                  {t.settings.notifications.revisionDue}
                </span>
                <input
                  type="checkbox"
                  checked={settings.notifications.revisionDueEnabled}
                  onChange={(e) =>
                    void alfiyaStore.updateSettings({
                      notifications: {
                        ...settings.notifications,
                        revisionDueEnabled: e.target.checked,
                      },
                    })
                  }
                  className="w-5 h-5 accent-[#6B4A8E]"
                />
              </label>

              <label className="flex items-center justify-between gap-4 p-4 rounded-2xl bg-[#F8F6F1] dark:bg-[#16101F] border border-[#EFE8F7] dark:border-[#34264F] cursor-pointer">
                <span className="text-sm font-medium text-[#2D1146] dark:text-[#EDE7F6]">
                  {t.settings.notifications.pendingCorrections}
                </span>
                <input
                  type="checkbox"
                  checked={settings.notifications.pendingCorrectionsEnabled}
                  onChange={(e) =>
                    void alfiyaStore.updateSettings({
                      notifications: {
                        ...settings.notifications,
                        pendingCorrectionsEnabled: e.target.checked,
                      },
                    })
                  }
                  className="w-5 h-5 accent-[#6B4A8E]"
                />
              </label>
            </div>

            {notifPerm !== 'unsupported' && (
              <div className="flex flex-wrap items-center justify-between gap-3 pt-2">
                <span className="text-sm font-medium text-[#2D1146] dark:text-[#EDE7F6]">
                  {t.settings.notifications.browserPermission}
                </span>
                {notifPerm === 'granted' ? (
                  <span className="text-sm font-medium text-emerald-700 dark:text-emerald-300">
                    {t.settings.notifications.permissionGranted}
                  </span>
                ) : notifPerm === 'denied' ? (
                  <span className="text-sm text-amber-700 dark:text-amber-300">
                    {t.settings.notifications.permissionDenied}
                  </span>
                ) : (
                  <button
                    type="button"
                    onClick={() => void handleRequestNotifPermission()}
                    className="min-h-[44px] px-4 rounded-2xl bg-[#6B4A8E] hover:bg-[#5A3B7A] text-white text-sm font-medium cursor-pointer"
                  >
                    {t.settings.notifications.grantPermission}
                  </button>
                )}
              </div>
            )}

            <p className="rounded-2xl bg-[#EFE8F7]/70 dark:bg-[#2A1F40] p-4 text-xs leading-relaxed text-[#4B3663] dark:text-[#CFC3E3]">
              {t.settings.notifications.caveatNote}
            </p>
          </div>
        )}

        {activeTab === 'data' && (
          <div className="space-y-6 max-w-2xl">
            <div className="space-y-3">
              <h2 className="font-display text-2xl font-semibold text-[#2D1146] dark:text-[#EDE7F6]">
                {t.settings.data.exportHeading}
              </h2>
              <div className="flex flex-wrap gap-3">
                <button
                  type="button"
                  onClick={() => {
                    const bundle = buildExportBundle(
                      students,
                      recitations,
                      revisions,
                      settings,
                    );
                    triggerFileDownload(
                      JSON.stringify(bundle, null, 2),
                      `alfiya-backup-${getTodayDateString()}.json`,
                      'application/json',
                    );
                  }}
                  className="min-h-[44px] px-4 rounded-2xl bg-[#6B4A8E] hover:bg-[#5A3B7A] text-white text-sm font-medium flex items-center gap-2 cursor-pointer"
                >
                  <Download className="w-4 h-4" />
                  {t.settings.data.exportJson}
                </button>

                <button
                  type="button"
                  onClick={() => {
                    const csv = buildStudentsCsv(students);
                    triggerFileDownload(
                      csv,
                      `alfiya-students-${getTodayDateString()}.csv`,
                      'text/csv;charset=utf-8',
                    );
                  }}
                  className="min-h-[44px] px-4 rounded-2xl border border-[#D9CBEB] dark:border-[#3E2E5E] text-sm font-medium text-[#2D1146] dark:text-[#EDE7F6] hover:bg-[#EFE8F7] dark:hover:bg-[#2E2147] flex items-center gap-2 cursor-pointer"
                >
                  <Download className="w-4 h-4" />
                  {t.settings.data.exportStudentsCsv}
                </button>

                <button
                  type="button"
                  onClick={() => {
                    const csv = buildRecitationsCsv(recitations, students);
                    triggerFileDownload(
                      csv,
                      `alfiya-recitations-${getTodayDateString()}.csv`,
                      'text/csv;charset=utf-8',
                    );
                  }}
                  className="min-h-[44px] px-4 rounded-2xl border border-[#D9CBEB] dark:border-[#3E2E5E] text-sm font-medium text-[#2D1146] dark:text-[#EDE7F6] hover:bg-[#EFE8F7] dark:hover:bg-[#2E2147] flex items-center gap-2 cursor-pointer"
                >
                  <Download className="w-4 h-4" />
                  {t.settings.data.exportRecitationsCsv}
                </button>
              </div>
            </div>

            <div className="pt-5 border-t border-[#EFE8F7] dark:border-[#34264F] space-y-4">
              <h2 className="font-display text-2xl font-semibold text-[#2D1146] dark:text-[#EDE7F6]">
                {t.settings.data.restoreHeading}
              </h2>

              <input
                ref={restoreInputRef}
                type="file"
                accept="application/json,.json"
                onChange={(e) => void handleChooseRestoreFile(e)}
                className="hidden"
              />
              <button
                type="button"
                onClick={() => restoreInputRef.current?.click()}
                className="min-h-[44px] px-4 rounded-2xl border border-[#D9CBEB] dark:border-[#3E2E5E] bg-[#F8F6F1] dark:bg-[#16101F] text-sm font-medium text-[#2D1146] dark:text-[#EDE7F6] hover:bg-[#EFE8F7] dark:hover:bg-[#2E2147] inline-flex items-center gap-2 cursor-pointer"
              >
                <Upload className="w-4 h-4" />
                {t.settings.data.chooseJson}
              </button>

              {restorePreview && restorePreview.ok && restorePreview.counts && (
                <div className="rounded-2xl bg-[#F8F6F1] dark:bg-[#16101F] border border-[#D9CBEB] dark:border-[#3E2E5E] p-4 space-y-4">
                  <p className="text-sm font-semibold text-[#2D1146] dark:text-[#EDE7F6]">
                    {t.settings.data.previewTitle}
                  </p>
                  <div className="flex flex-wrap gap-x-5 gap-y-1 text-sm tabular-nums text-[#4B3663] dark:text-[#CFC3E3]">
                    <span>
                      {t.students.title}: <strong>{formatNumber(restorePreview.counts.students, lang)}</strong>
                    </span>
                    <span>
                      {t.dashboard.listForDate}: <strong>{formatNumber(restorePreview.counts.recitations, lang)}</strong>
                    </span>
                    <span>
                      {t.dashboard.typeRevision}: <strong>{formatNumber(restorePreview.counts.revisions, lang)}</strong>
                    </span>
                  </div>

                  <div className="flex flex-wrap gap-3">
                    <label className="flex items-center gap-2 text-sm cursor-pointer">
                      <input
                        type="radio"
                        name="restore-mode"
                        checked={restoreMode === 'merge'}
                        onChange={() => setRestoreMode('merge')}
                        className="accent-[#6B4A8E]"
                      />
                      {t.settings.data.modeMerge}
                    </label>
                    <label className="flex items-center gap-2 text-sm cursor-pointer">
                      <input
                        type="radio"
                        name="restore-mode"
                        checked={restoreMode === 'replace'}
                        onChange={() => setRestoreMode('replace')}
                        className="accent-[#6B4A8E]"
                      />
                      {t.settings.data.modeReplace}
                    </label>
                  </div>

                  <button
                    type="button"
                    onClick={() => setRestoreConfirmOpen(true)}
                    className="min-h-[44px] px-5 rounded-2xl bg-[#6B4A8E] hover:bg-[#5A3B7A] text-white text-sm font-medium cursor-pointer"
                  >
                    {t.settings.data.restoreButton}
                  </button>
                </div>
              )}
            </div>
          </div>
        )}

        {activeTab === 'security' && (
          <div className="space-y-4 max-w-xl">
            {/* Cloud Sync (Optional Google Sign-In backed by Firestore) */}
            <div className="space-y-3">
              <div className="flex items-center gap-2">
                <Cloud className="w-5 h-5 text-[#6B4A8E] dark:text-[#B79ADB]" />
                <h2 className="font-display text-2xl font-semibold text-[#2D1146] dark:text-[#EDE7F6]">
                  {t.settings.security.cloudSyncHeading}
                </h2>
              </div>
              <p className="text-sm text-[#6B4A8E] dark:text-[#B79ADB]">
                {t.settings.security.cloudSyncDesc}
              </p>
              {cloudUserEmail ? (
                <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl bg-[#F8F6F1] dark:bg-[#16101F] border border-[#E2D6F2] dark:border-[#34264F] p-4">
                  <span className="text-sm text-[#2D1146] dark:text-[#EDE7F6]">
                    {t.settings.security.connectedAs}: <strong>{cloudUserEmail}</strong>
                  </span>
                  <button
                    type="button"
                    onClick={() => void signOutFirebaseSync()}
                    className="min-h-[40px] px-4 rounded-xl border border-[#D9CBEB] dark:border-[#3E2E5E] text-xs font-medium text-[#2D1146] dark:text-[#EDE7F6] cursor-pointer"
                  >
                    {t.settings.security.disconnectCloud}
                  </button>
                </div>
              ) : (
                <button
                  type="button"
                  disabled={cloudConnecting}
                  onClick={() => void handleConnectCloud()}
                  className="min-h-[44px] px-5 rounded-2xl border border-[#6B4A8E] text-[#6B4A8E] dark:text-[#B79ADB] dark:border-[#B79ADB] hover:bg-[#EFE8F7] dark:hover:bg-[#2E2147] text-sm font-medium cursor-pointer disabled:opacity-50"
                >
                  {t.settings.security.connectCloud}
                </button>
              )}
            </div>
          </div>
        )}
      </section>

      <ConfirmDialog
        open={restoreConfirmOpen}
        title={t.settings.data.restoreConfirmTitle}
        description={
          restoreMode === 'replace'
            ? t.settings.data.restoreConfirmReplace
            : t.settings.data.restoreConfirmMerge
        }
        confirmLabel={t.settings.data.restoreButton}
        destructive={restoreMode === 'replace'}
        onConfirm={async () => {
          if (restorePreview?.bundle) {
            await alfiyaStore.restoreBundle(restorePreview.bundle, restoreMode);
            setRestorePreview(null);
            onToast(t.settings.data.restoreSuccess);
          }
          setRestoreConfirmOpen(false);
        }}
        onCancel={() => setRestoreConfirmOpen(false)}
      />
    </div>
  );
};
