import React, { useEffect, useState } from 'react';
import { X } from 'lucide-react';
import { FaslCombobox } from '../../components/FaslCombobox';
import { getChapterByNo } from '../../data/chapters';
import { useI18n } from '../../i18n';
import { getTodayDateString } from '../../lib/dates';
import type { Student } from '../../lib/types';

interface StudentFormModalProps {
  open: boolean;
  editingStudent: Student | null;
  suggestedNextRollNo: number;
  onClose: () => void;
  onSubmit: (data: {
    name: string;
    rollNo: number;
    admissionNo: string;
    className: string;
    phone: string;
    notes: string;
    startDate: string;
    firstChapterRange?: { fromVerse: number; toVerse: number } | null;
    firstRecitationDate?: string | null;
  }) => Promise<void>;
}

export const StudentFormModal: React.FC<StudentFormModalProps> = ({
  open,
  editingStudent,
  suggestedNextRollNo,
  onClose,
  onSubmit,
}) => {
  const { t } = useI18n();
  const [name, setName] = useState('');
  const [rollNo, setRollNo] = useState('');
  const [admissionNo, setAdmissionNo] = useState('');
  const [className, setClassName] = useState('');
  const [phone, setPhone] = useState('');
  const [notes, setNotes] = useState('');
  const [startDate, setStartDate] = useState(() => getTodayDateString());
  const [firstChapterNo, setFirstChapterNo] = useState<number | null>(null);
  const [firstRecitationDate, setFirstRecitationDate] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (!open) return;
    if (editingStudent) {
      setName(editingStudent.name);
      setRollNo(String(editingStudent.rollNo));
      setAdmissionNo(editingStudent.admissionNo);
      setClassName(editingStudent.className);
      setPhone(editingStudent.phone);
      setNotes(editingStudent.notes);
      setStartDate(editingStudent.startDate || getTodayDateString());
      setFirstChapterNo(null);
      setFirstRecitationDate('');
    } else {
      setName('');
      setRollNo(String(suggestedNextRollNo));
      setAdmissionNo('');
      setClassName('');
      setPhone('');
      setNotes('');
      setStartDate(getTodayDateString());
      setFirstChapterNo(null);
      setFirstRecitationDate('');
    }
    setError(null);
  }, [open, editingStudent, suggestedNextRollNo]);

  if (!open) return null;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim()) {
      setError(t.students.nameRequired);
      return;
    }
    setSaving(true);
    setError(null);
    try {
      const ch = firstChapterNo !== null ? getChapterByNo(firstChapterNo) : undefined;
      await onSubmit({
        name: name.trim(),
        rollNo: Number(rollNo) || 0,
        admissionNo: admissionNo.trim(),
        className: className.trim(),
        phone: phone.trim(),
        notes: notes.trim(),
        startDate: startDate || getTodayDateString(),
        firstChapterRange:
          !editingStudent && ch
            ? { fromVerse: ch.fromVerse, toVerse: ch.toVerse }
            : null,
        firstRecitationDate:
          !editingStudent && ch
            ? firstRecitationDate || getTodayDateString()
            : null,
      });
      onClose();
    } catch {
      setError(t.common.error);
    } finally {
      setSaving(false);
    }
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="student-form-title"
      className="fixed inset-0 z-50 flex items-center justify-center bg-[#16101F]/65 backdrop-blur-xs p-4 overflow-y-auto"
    >
      <div className="w-full max-w-lg rounded-2xl bg-white dark:bg-[#211833] p-6 shadow-2xl border border-[#EFE8F7] dark:border-[#34264F] my-8">
        <div className="flex items-start justify-between gap-3">
          <h2
            id="student-form-title"
            className="font-display text-2xl sm:text-3xl font-semibold text-[#2D1146] dark:text-[#EDE7F6]"
          >
            {editingStudent ? t.students.editStudent : t.students.addStudent}
          </h2>
          <button
            type="button"
            onClick={onClose}
            aria-label={t.common.close}
            className="min-w-[44px] min-h-[44px] -mt-2 -mr-2 flex items-center justify-center rounded-xl text-[#6B4A8E] dark:text-[#B79ADB] hover:bg-[#EFE8F7] dark:hover:bg-[#2E2147] cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="mt-4 space-y-4" noValidate>
          <div>
            <label
              htmlFor="stu-name"
              className="block text-sm font-medium text-[#2D1146] dark:text-[#EDE7F6] mb-1"
            >
              {t.students.title.slice(0, -1) || 'Name'} *
            </label>
            <input
              id="stu-name"
              type="text"
              required
              autoFocus
              value={name}
              onChange={(e) => {
                setName(e.target.value);
                if (error) setError(null);
              }}
              className="w-full min-h-[44px] rounded-xl border border-[#D9CBEB] dark:border-[#3E2E5E] bg-[#F8F6F1] dark:bg-[#16101F] px-3.5 text-sm text-[#2D1146] dark:text-[#EDE7F6] focus:border-[#6B4A8E] focus:outline-none"
            />
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label
                htmlFor="stu-roll"
                className="block text-sm font-medium text-[#2D1146] dark:text-[#EDE7F6] mb-1"
              >
                {t.students.rollNo}
              </label>
              <input
                id="stu-roll"
                type="number"
                min={0}
                value={rollNo}
                onChange={(e) => setRollNo(e.target.value)}
                className="w-full min-h-[44px] rounded-xl border border-[#D9CBEB] dark:border-[#3E2E5E] bg-[#F8F6F1] dark:bg-[#16101F] px-3.5 text-sm tabular-nums text-[#2D1146] dark:text-[#EDE7F6] focus:border-[#6B4A8E] focus:outline-none"
              />
            </div>

            <div>
              <label
                htmlFor="stu-adm"
                className="block text-sm font-medium text-[#2D1146] dark:text-[#EDE7F6] mb-1"
              >
                {t.students.admissionNo}
              </label>
              <input
                id="stu-adm"
                type="text"
                value={admissionNo}
                onChange={(e) => setAdmissionNo(e.target.value)}
                className="w-full min-h-[44px] rounded-xl border border-[#D9CBEB] dark:border-[#3E2E5E] bg-[#F8F6F1] dark:bg-[#16101F] px-3.5 text-sm tabular-nums text-[#2D1146] dark:text-[#EDE7F6] focus:border-[#6B4A8E] focus:outline-none"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label
                htmlFor="stu-class"
                className="block text-sm font-medium text-[#2D1146] dark:text-[#EDE7F6] mb-1"
              >
                {t.students.className}
              </label>
              <input
                id="stu-class"
                type="text"
                value={className}
                onChange={(e) => setClassName(e.target.value)}
                className="w-full min-h-[44px] rounded-xl border border-[#D9CBEB] dark:border-[#3E2E5E] bg-[#F8F6F1] dark:bg-[#16101F] px-3.5 text-sm text-[#2D1146] dark:text-[#EDE7F6] focus:border-[#6B4A8E] focus:outline-none"
              />
            </div>

            <div>
              <label
                htmlFor="stu-phone"
                className="block text-sm font-medium text-[#2D1146] dark:text-[#EDE7F6] mb-1"
              >
                {t.students.phone}
              </label>
              <input
                id="stu-phone"
                type="tel"
                value={phone}
                onChange={(e) => setPhone(e.target.value)}
                className="w-full min-h-[44px] rounded-xl border border-[#D9CBEB] dark:border-[#3E2E5E] bg-[#F8F6F1] dark:bg-[#16101F] px-3.5 text-sm tabular-nums text-[#2D1146] dark:text-[#EDE7F6] focus:border-[#6B4A8E] focus:outline-none"
              />
            </div>
          </div>

          <div>
            <label
              htmlFor="stu-start"
              className="block text-sm font-medium text-[#2D1146] dark:text-[#EDE7F6] mb-1"
            >
              {t.students.startDate}
            </label>
            <input
              id="stu-start"
              type="date"
              value={startDate}
              onChange={(e) => setStartDate(e.target.value)}
              className="w-full min-h-[44px] rounded-xl border border-[#D9CBEB] dark:border-[#3E2E5E] bg-[#F8F6F1] dark:bg-[#16101F] px-3.5 text-sm tabular-nums text-[#2D1146] dark:text-[#EDE7F6] focus:border-[#6B4A8E] focus:outline-none"
            />
          </div>

          <div>
            <label
              htmlFor="stu-notes"
              className="block text-sm font-medium text-[#2D1146] dark:text-[#EDE7F6] mb-1"
            >
              {t.students.notes}
            </label>
            <textarea
              id="stu-notes"
              rows={2}
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              className="w-full rounded-xl border border-[#D9CBEB] dark:border-[#3E2E5E] bg-[#F8F6F1] dark:bg-[#16101F] p-3 text-sm text-[#2D1146] dark:text-[#EDE7F6] focus:border-[#6B4A8E] focus:outline-none"
            />
          </div>

          {!editingStudent && (
            <div className="pt-2 border-t border-[#EFE8F7] dark:border-[#34264F] grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <span className="block text-xs font-medium text-[#6B4A8E] dark:text-[#B79ADB] mb-1">
                  {t.students.firstChapterOptional}
                </span>
                <FaslCombobox
                  value={firstChapterNo}
                  onChange={(ch) => setFirstChapterNo(ch ? ch.no : null)}
                  allowClear
                  compact
                />
              </div>
              <div>
                <label
                  htmlFor="stu-first-date"
                  className="block text-xs font-medium text-[#6B4A8E] dark:text-[#B79ADB] mb-1"
                >
                  {t.students.firstRecitationDateOptional}
                </label>
                <input
                  id="stu-first-date"
                  type="date"
                  value={firstRecitationDate}
                  onChange={(e) => setFirstRecitationDate(e.target.value)}
                  className="w-full min-h-[44px] rounded-2xl border border-[#D9CBEB] dark:border-[#3E2E5E] bg-[#F8F6F1] dark:bg-[#16101F] px-3 text-sm tabular-nums text-[#2D1146] dark:text-[#EDE7F6] focus:border-[#6B4A8E] focus:outline-none"
                />
              </div>
            </div>
          )}

          {error && (
            <p role="alert" className="text-sm text-red-600 dark:text-red-300">
              {error}
            </p>
          )}

          <div className="flex items-center justify-end gap-3 pt-2">
            <button
              type="button"
              onClick={onClose}
              className="min-h-[44px] px-4 rounded-2xl border border-[#D9CBEB] dark:border-[#3E2E5E] text-sm font-medium text-[#2D1146] dark:text-[#EDE7F6] cursor-pointer"
            >
              {t.common.cancel}
            </button>
            <button
              type="submit"
              disabled={saving}
              className="min-h-[44px] px-5 rounded-2xl bg-[#6B4A8E] hover:bg-[#5A3B7A] disabled:opacity-55 text-white text-sm font-medium cursor-pointer"
            >
              {t.students.saveStudent}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
