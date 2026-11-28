import React, { useEffect, useMemo, useRef, useState } from 'react';
import { ChevronDown, Search, X } from 'lucide-react';
import { MAIN_CHAPTERS, searchChapters, type Chapter } from '../data/chapters';
import { useI18n } from '../i18n';
import { formatNumber } from '../lib/dates';

interface FaslComboboxProps {
  value: number | null;
  onChange: (chapter: Chapter | null) => void;
  placeholder?: string;
  allowClear?: boolean;
  chapters?: readonly Chapter[];
  compact?: boolean;
  ariaLabel?: string;
}

export const FaslCombobox: React.FC<FaslComboboxProps> = ({
  value,
  onChange,
  placeholder = 'فصل',
  allowClear = false,
  chapters = MAIN_CHAPTERS,
  compact = false,
  ariaLabel = 'فصل',
}) => {
  const { t, lang } = useI18n();
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState('');
  const containerRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);

  const selectedChapter = useMemo(
    () => (value !== null ? chapters.find((c) => c.no === value) ?? null : null),
    [value, chapters],
  );

  const filtered = useMemo(() => searchChapters(query, chapters), [query, chapters]);

  useEffect(() => {
    const handleOutside = (e: MouseEvent) => {
      if (containerRef.current && !containerRef.current.contains(e.target as Node)) {
        setOpen(false);
      }
    };
    document.addEventListener('mousedown', handleOutside);
    return () => document.removeEventListener('mousedown', handleOutside);
  }, []);

  useEffect(() => {
    if (open) {
      setTimeout(() => inputRef.current?.focus(), 20);
    } else {
      setQuery('');
    }
  }, [open]);

  return (
    <div ref={containerRef} className="relative w-full">
      <button
        type="button"
        aria-label={ariaLabel}
        aria-expanded={open}
        aria-haspopup="listbox"
        onClick={() => setOpen((prev) => !prev)}
        className={`w-full flex items-center justify-between gap-2 rounded-2xl border border-[#D9CBEB] dark:border-[#3E2E5E] bg-[#F8F6F1] dark:bg-[#16101F] text-left transition hover:border-[#6B4A8E] dark:hover:border-[#B79ADB] cursor-pointer ${
          compact ? 'min-h-[44px] px-3 py-1.5 text-sm' : 'min-h-[46px] px-3.5 py-2 text-sm'
        }`}
      >
        <div className="flex items-center gap-2 min-w-0 flex-1">
          {selectedChapter ? (
            <>
              <span className="tabular-nums text-xs font-medium text-[#6B4A8E] dark:text-[#B79ADB] shrink-0">
                {formatNumber(selectedChapter.printedPage, lang)}
              </span>
              <span
                lang="ar"
                dir="rtl"
                className="font-arabic text-base text-[#2D1146] dark:text-[#EDE7F6] truncate flex-1 text-right"
              >
                {selectedChapter.titleVocalized}
              </span>
            </>
          ) : (
            <span
              lang="ar"
              dir="rtl"
              className="font-arabic text-base text-[#6B4A8E]/80 dark:text-[#B79ADB]/80 flex-1 text-right"
            >
              {placeholder}
            </span>
          )}
        </div>

        <div className="flex items-center gap-1 shrink-0">
          {allowClear && selectedChapter && (
            <span
              role="button"
              tabIndex={0}
              aria-label={t.common.close}
              onClick={(e) => {
                e.stopPropagation();
                onChange(null);
                setOpen(false);
              }}
              onKeyDown={(e) => {
                if (e.key === 'Enter' || e.key === ' ') {
                  e.preventDefault();
                  e.stopPropagation();
                  onChange(null);
                  setOpen(false);
                }
              }}
              className="p-1 rounded-lg hover:bg-[#EFE8F7] dark:hover:bg-[#2E2147] text-[#6B4A8E] dark:text-[#B79ADB]"
            >
              <X className="w-3.5 h-3.5" />
            </span>
          )}
          <ChevronDown
            className={`w-4 h-4 text-[#6B4A8E] dark:text-[#B79ADB] transition-transform ${
              open ? 'rotate-180' : ''
            }`}
          />
        </div>
      </button>

      {open && (
        <div
          role="listbox"
          className="absolute left-0 right-0 z-40 mt-1.5 rounded-2xl bg-white dark:bg-[#211833] border border-[#D9CBEB] dark:border-[#3E2E5E] shadow-xl overflow-hidden min-w-[260px]"
        >
          <div className="p-2.5 border-b border-[#EFE8F7] dark:border-[#34264F]">
            <div className="relative">
              <Search className="w-4 h-4 text-[#6B4A8E] dark:text-[#B79ADB] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                ref={inputRef}
                type="text"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder={t.dashboard.faslSearchPlaceholder}
                aria-label={t.dashboard.faslSearchPlaceholder}
                className="w-full min-h-[40px] rounded-xl bg-[#F8F6F1] dark:bg-[#16101F] border border-[#EFE8F7] dark:border-[#34264F] pl-9 pr-3 text-sm text-[#2D1146] dark:text-[#EDE7F6] placeholder:text-[#6B4A8E]/60 focus:border-[#6B4A8E] focus:outline-none"
              />
            </div>
          </div>

          <div className="max-h-72 overflow-y-auto py-1">
            {filtered.length === 0 ? (
              <p className="px-4 py-6 text-center text-sm text-[#6B4A8E] dark:text-[#B79ADB]">
                —
              </p>
            ) : (
              filtered.map((ch) => {
                const isSelected = ch.no === value;
                return (
                  <button
                    key={ch.no}
                    type="button"
                    role="option"
                    aria-selected={isSelected}
                    onClick={() => {
                      onChange(ch);
                      setOpen(false);
                    }}
                    className={`w-full min-h-[44px] px-3.5 py-2 flex items-center justify-between gap-3 text-left transition cursor-pointer ${
                      isSelected
                        ? 'bg-[#EFE8F7] dark:bg-[#34264F] text-[#2D1146] dark:text-[#EDE7F6]'
                        : 'hover:bg-[#F8F6F1] dark:hover:bg-[#2A1F40] text-[#2D1146] dark:text-[#EDE7F6]'
                    }`}
                  >
                    <span className="tabular-nums text-xs text-[#6B4A8E] dark:text-[#B79ADB] shrink-0 whitespace-nowrap">
                      {t.book.printedPageShort} {formatNumber(ch.printedPage, lang)} · {formatNumber(ch.fromVerse, lang)}–{formatNumber(ch.toVerse, lang)}
                    </span>
                    <span
                      lang="ar"
                      dir="rtl"
                      className="font-arabic text-base text-right leading-snug"
                    >
                      {ch.titleVocalized}
                    </span>
                  </button>
                );
              })
            )}
          </div>
        </div>
      )}
    </div>
  );
};
