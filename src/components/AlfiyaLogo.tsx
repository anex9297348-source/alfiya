import React from 'react';

interface MarkProps {
  className?: string;
  variant?: 'plum' | 'light';
}

/**
 * Open-book "A" mark used in the sidebar, favicon, and PWA icons.
 */
export const AlfiyaMark: React.FC<MarkProps> = ({ className = 'w-9 h-9', variant = 'light' }) => {
  const bgFill = variant === 'plum' ? '#2D1146' : '#3C1B5C';
  const mainFill = '#EFE8F7';
  const cutFill = variant === 'plum' ? '#2D1146' : '#3C1B5C';
  const accentStroke = '#B79ADB';

  return (
    <svg
      viewBox="0 0 128 128"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      className={className}
      aria-hidden="true"
    >
      <rect width="128" height="128" rx="28" fill={bgFill} />
      <g transform="translate(19, 19)">
        <circle cx="45" cy="45" r="36" fill="#6B4A8E" fillOpacity="0.22" />
        <path
          d="M45 10.5 L17 73 C24.5 70 33.5 69 41 72 L45 62.5 L49 72 C56.5 69 65.5 70 73 73 L45 10.5 Z"
          fill={mainFill}
        />
        <path
          d="M45 28 L33.5 54.5 C37.8 53.2 41.5 53.5 45 55.5 C48.5 53.5 52.2 53.2 56.5 54.5 L45 28 Z"
          fill={cutFill}
        />
        <path
          d="M13 74 C24.5 68 36.5 68 45 74.5 C53.5 68 65.5 68 77 74"
          stroke={accentStroke}
          strokeWidth="4.5"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
        <path
          d="M31.5 56.5 C37 54.2 41.5 54.7 45 57.2 C48.5 54.7 53 54.2 58.5 56.5"
          stroke={accentStroke}
          strokeWidth="3.5"
          strokeLinecap="round"
        />
        <path d="M45 3 L48 7 L45 11 L42 7 Z" fill={accentStroke} />
      </g>
    </svg>
  );
};

/**
 * Full Alfiya emblem + Cormorant Garamond wordmark lockup for the login screen.
 */
export const AlfiyaFullLogo: React.FC<{ className?: string }> = ({ className = '' }) => {
  return (
    <div className={`flex flex-col items-center select-none ${className}`}>
      <div className="relative flex items-center justify-center rounded-[22px] bg-[#2D1146] p-3.5 shadow-lg shadow-[#2D1146]/15 ring-1 ring-[#B79ADB]/30">
        <AlfiyaMark className="w-16 h-16" variant="plum" />
      </div>
      <h1 className="font-display mt-4 text-5xl font-semibold tracking-tight text-[#2D1146] dark:text-[#EDE7F6]">
        Alfiya
      </h1>
      <p
        lang="ar"
        dir="rtl"
        className="font-arabic mt-1 text-xl text-[#6B4A8E] dark:text-[#B79ADB]"
      >
        أَلْفِيَّةُ ابْنِ مَالِكٍ
      </p>
    </div>
  );
};
