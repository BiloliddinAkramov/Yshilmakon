import type { ReactNode } from 'react';
import { motion } from 'motion/react';

export type DuotoneIconName =
  | 'tree-pine'
  | 'recycle'
  | 'flower-2'
  | 'wind'
  | 'book-open'
  | 'leaf'
  | 'schools'
  | 'verified-works'
  | 'step-code'
  | 'step-upload'
  | 'step-rank'
  | 'trophy'
  | 'calendar'
  | 'dashboard'
  | 'moderation'
  | 'sliders'
  | 'shield';

interface DuotoneIconProps {
  name: DuotoneIconName | string;
  className?: string;
}

export function DuotoneIcon({ name, className = 'w-6 h-6' }: DuotoneIconProps) {
  switch (name) {
    case 'tree-pine':
      return (
        <svg viewBox="0 0 24 24" fill="none" className={className} aria-hidden="true">
          <path
            d="M12 3L6.5 10.5H9.2L5.5 16.5H18.5L14.8 10.5H17.5L12 3Z"
            fill="#bbf7d0"
          />
          <path
            d="M12 3L6.5 10.5H9.2L5.5 16.5H18.5L14.8 10.5H17.5L12 3Z"
            stroke="#15803d"
            strokeWidth="1.7"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
          <path
            d="M12 16.5V21M9 21H15"
            stroke="#14532d"
            strokeWidth="1.7"
            strokeLinecap="round"
          />
        </svg>
      );

    case 'recycle':
      return (
        <svg viewBox="0 0 24 24" fill="none" className={className} aria-hidden="true">
          <circle cx="12" cy="12" r="8.5" fill="#dcfce7" />
          <path
            d="M7.5 10.2L10.3 5.4C11.05 4.1 12.95 4.1 13.7 5.4L15.1 7.8"
            stroke="#15803d"
            strokeWidth="1.7"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
          <path
            d="M15.4 5.2L15.3 8.1L12.4 7.7"
            stroke="#15803d"
            strokeWidth="1.7"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
          <path
            d="M16.8 11.4L19.2 15.6C19.95 16.9 19 18.5 17.5 18.5H14.5"
            stroke="#15803d"
            strokeWidth="1.7"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
          <path
            d="M16.5 16.4L14.2 18.5L16.5 20.5"
            stroke="#15803d"
            strokeWidth="1.7"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
          <path
            d="M10.4 18.5H6.5C5 18.5 4.05 16.9 4.8 15.6L6.4 12.8"
            stroke="#14532d"
            strokeWidth="1.7"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
          <path
            d="M4.2 13.7L6.7 12.4L7.4 15.2"
            stroke="#14532d"
            strokeWidth="1.7"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
        </svg>
      );

    case 'flower-2':
      return (
        <svg viewBox="0 0 24 24" fill="none" className={className} aria-hidden="true">
          <circle cx="12" cy="8.5" r="3.4" fill="#bbf7d0" />
          <circle cx="8.2" cy="11.5" r="2.7" fill="#dcfce7" />
          <circle cx="15.8" cy="11.5" r="2.7" fill="#dcfce7" />
          <path
            d="M12 12V20.5"
            stroke="#14532d"
            strokeWidth="1.75"
            strokeLinecap="round"
          />
          <path
            d="M12 18.5C9.5 18.5 7.5 16.8 7.5 14.5C9.8 14.5 11.7 16 12 18.5Z"
            fill="#bbf7d0"
            stroke="#15803d"
            strokeWidth="1.6"
            strokeLinejoin="round"
          />
          <path
            d="M12 17C14.5 17 16.5 15.4 16.5 13.2C14.3 13.2 12.3 14.7 12 17Z"
            fill="#dcfce7"
            stroke="#15803d"
            strokeWidth="1.6"
            strokeLinejoin="round"
          />
          <circle cx="12" cy="8.5" r="2.6" stroke="#15803d" strokeWidth="1.7" />
          <path
            d="M12 4V5.2M15.4 6.2L14.5 7M8.6 6.2L9.5 7"
            stroke="#15803d"
            strokeWidth="1.6"
            strokeLinecap="round"
          />
        </svg>
      );

    case 'wind':
      return (
        <svg viewBox="0 0 24 24" fill="none" className={className} aria-hidden="true">
          <rect x="3" y="6" width="14" height="12" rx="6" fill="#dcfce7" />
          <path
            d="M4 9.5H14.5C16.2 9.5 17.5 8.2 17.5 6.8C17.5 5.4 16.2 4.5 14.8 4.8"
            stroke="#15803d"
            strokeWidth="1.75"
            strokeLinecap="round"
          />
          <path
            d="M3.5 13H18.5C20 13 21 14 21 15.4C21 16.8 19.8 17.8 18.4 17.8C17.2 17.8 16.4 17.1 16.2 16.3"
            stroke="#14532d"
            strokeWidth="1.75"
            strokeLinecap="round"
          />
          <path
            d="M5.5 16.5H12.5"
            stroke="#15803d"
            strokeWidth="1.75"
            strokeLinecap="round"
          />
        </svg>
      );

    case 'book-open':
      return (
        <svg viewBox="0 0 24 24" fill="none" className={className} aria-hidden="true">
          <path
            d="M3.5 6.5C3.5 5.67 4.17 5 5 5H9.2C10.75 5 12 6.25 12 7.8V19C12 17.9 11.1 17 10 17H5C4.17 17 3.5 16.33 3.5 15.5V6.5Z"
            fill="#dcfce7"
            stroke="#15803d"
            strokeWidth="1.7"
            strokeLinejoin="round"
          />
          <path
            d="M20.5 6.5C20.5 5.67 19.83 5 19 5H14.8C13.25 5 12 6.25 12 7.8V19C12 17.9 12.9 17 14 17H19C19.83 17 20.5 16.33 20.5 15.5V6.5Z"
            fill="#bbf7d0"
            stroke="#14532d"
            strokeWidth="1.7"
            strokeLinejoin="round"
          />
          <path
            d="M7 9.5H9.2M14.8 9.5H17M14.8 12.8H17"
            stroke="#15803d"
            strokeWidth="1.6"
            strokeLinecap="round"
          />
        </svg>
      );

    case 'schools':
      return (
        <svg viewBox="0 0 24 24" fill="none" className={className} aria-hidden="true">
          <path
            d="M4 10.5L12 5L20 10.5V19.5H4V10.5Z"
            fill="#dcfce7"
          />
          <path
            d="M3 10.5L12 4.5L21 10.5"
            stroke="#15803d"
            strokeWidth="1.75"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
          <path
            d="M5 10V19.5H19V10"
            stroke="#14532d"
            strokeWidth="1.75"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
          <path
            d="M10 19.5V14.5H14V19.5"
            fill="#bbf7d0"
            stroke="#15803d"
            strokeWidth="1.7"
            strokeLinejoin="round"
          />
          <circle cx="12" cy="9.75" r="1.4" fill="#15803d" />
        </svg>
      );

    case 'verified-works':
      return (
        <svg viewBox="0 0 24 24" fill="none" className={className} aria-hidden="true">
          <path
            d="M12 3L19 6V11.8C19 16.3 15.9 19.8 12 21C8.1 19.8 5 16.3 5 11.8V6L12 3Z"
            fill="#dcfce7"
            stroke="#15803d"
            strokeWidth="1.75"
            strokeLinejoin="round"
          />
          <path
            d="M8.8 12.2L11 14.4L15.4 9.8"
            stroke="#14532d"
            strokeWidth="1.9"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
        </svg>
      );

    case 'step-code':
      return (
        <svg viewBox="0 0 24 24" fill="none" className={className} aria-hidden="true">
          <circle cx="8.5" cy="12" r="4.5" fill="#bbf7d0" stroke="#15803d" strokeWidth="1.75" />
          <circle cx="8.5" cy="12" r="1.4" fill="#14532d" />
          <path
            d="M13 12H20.5M18 12V15M20.5 12V14.5"
            stroke="#14532d"
            strokeWidth="1.8"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
        </svg>
      );

    case 'step-upload':
      return (
        <svg viewBox="0 0 24 24" fill="none" className={className} aria-hidden="true">
          <rect
            x="3.5"
            y="5.5"
            width="17"
            height="13.5"
            rx="3"
            fill="#dcfce7"
            stroke="#15803d"
            strokeWidth="1.75"
          />
          <path
            d="M4.5 16L9 11.8L12.5 15L15.3 12.5L19.5 16.5"
            stroke="#14532d"
            strokeWidth="1.7"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
          <circle cx="9.2" cy="9.2" r="1.3" fill="#15803d" />
          <path
            d="M17.5 3.5V7.5M15.5 5.5H19.5"
            stroke="#15803d"
            strokeWidth="1.8"
            strokeLinecap="round"
          />
        </svg>
      );

    case 'step-rank':
    case 'trophy':
      return (
        <svg viewBox="0 0 24 24" fill="none" className={className} aria-hidden="true">
          <path
            d="M7 4.5H17V10C17 12.8 14.8 15 12 15C9.2 15 7 12.8 7 10V4.5Z"
            fill="#bbf7d0"
            stroke="#15803d"
            strokeWidth="1.75"
            strokeLinejoin="round"
          />
          <path
            d="M7 6.5H4.5V8.5C4.5 10.2 5.6 11.4 7 11.7M17 6.5H19.5V8.5C19.5 10.2 18.4 11.4 17 11.7"
            stroke="#15803d"
            strokeWidth="1.7"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
          <path
            d="M12 15V19.5M8.5 19.5H15.5"
            stroke="#14532d"
            strokeWidth="1.8"
            strokeLinecap="round"
          />
        </svg>
      );

    case 'calendar':
      return (
        <svg viewBox="0 0 24 24" fill="none" className={className} aria-hidden="true">
          <rect x="3.5" y="5.5" width="17" height="15" rx="3" fill="#dcfce7" stroke="#15803d" strokeWidth="1.75" />
          <path d="M3.5 10H20.5" stroke="#15803d" strokeWidth="1.7" />
          <path d="M8 3.5V6.5M16 3.5V6.5" stroke="#14532d" strokeWidth="1.8" strokeLinecap="round" />
          <circle cx="9.5" cy="14.5" r="1.2" fill="#14532d" />
          <circle cx="14.5" cy="14.5" r="1.2" fill="#15803d" />
        </svg>
      );

    case 'dashboard':
      return (
        <svg viewBox="0 0 24 24" fill="none" className={className} aria-hidden="true">
          <rect x="3.5" y="3.5" width="7.5" height="9" rx="2" fill="#bbf7d0" stroke="#15803d" strokeWidth="1.65" />
          <rect x="13" y="3.5" width="7.5" height="5.5" rx="2" fill="#dcfce7" stroke="#15803d" strokeWidth="1.65" />
          <rect x="13" y="11" width="7.5" height="9.5" rx="2" fill="#bbf7d0" stroke="#14532d" strokeWidth="1.65" />
          <rect x="3.5" y="14.5" width="7.5" height="6" rx="2" fill="#dcfce7" stroke="#14532d" strokeWidth="1.65" />
        </svg>
      );

    case 'moderation':
      return (
        <svg viewBox="0 0 24 24" fill="none" className={className} aria-hidden="true">
          <rect x="4.5" y="4" width="15" height="16.5" rx="2.5" fill="#dcfce7" stroke="#15803d" strokeWidth="1.7" />
          <path d="M9 4V5.5H15V4" stroke="#14532d" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" />
          <path d="M8.5 12.5L10.8 14.8L15.6 9.8" stroke="#14532d" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" />
        </svg>
      );

    case 'sliders':
      return (
        <svg viewBox="0 0 24 24" fill="none" className={className} aria-hidden="true">
          <path d="M4 7H20M4 12H20M4 17H20" stroke="#15803d" strokeWidth="1.7" strokeLinecap="round" />
          <circle cx="9" cy="7" r="2.2" fill="#bbf7d0" stroke="#14532d" strokeWidth="1.7" />
          <circle cx="15.5" cy="12" r="2.2" fill="#bbf7d0" stroke="#14532d" strokeWidth="1.7" />
          <circle cx="10.5" cy="17" r="2.2" fill="#bbf7d0" stroke="#14532d" strokeWidth="1.7" />
        </svg>
      );

    case 'shield':
      return (
        <svg viewBox="0 0 24 24" fill="none" className={className} aria-hidden="true">
          <path
            d="M12 3L19.5 6.2V12C19.5 16.5 16.2 19.9 12 21.2C7.8 19.9 4.5 16.5 4.5 12V6.2L12 3Z"
            fill="#bbf7d0"
            stroke="#15803d"
            strokeWidth="1.75"
            strokeLinejoin="round"
          />
          <path
            d="M9.5 12.2L11.2 13.9L14.8 10.2"
            stroke="#14532d"
            strokeWidth="1.8"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
        </svg>
      );

    default:
      return (
        <svg viewBox="0 0 24 24" fill="none" className={className} aria-hidden="true">
          <path
            d="M19 5C12.5 5.2 7.5 8.5 6 14.5C5.6 16.1 5.5 17.8 5.5 19.5C7.2 19.5 8.9 19.4 10.5 19C16.5 17.5 19.3 12.5 19 5Z"
            fill="#bbf7d0"
            stroke="#15803d"
            strokeWidth="1.75"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
          <path
            d="M5.5 19.5L13 12"
            stroke="#14532d"
            strokeWidth="1.75"
            strokeLinecap="round"
          />
        </svg>
      );
  }
}

interface DuotoneIconFrameProps {
  children: ReactNode;
  size?: 'sm' | 'md' | 'lg';
  className?: string;
}

export function DuotoneIconFrame({
  children,
  size = 'md',
  className = '',
}: DuotoneIconFrameProps) {
  const dims =
    size === 'sm'
      ? 'w-9 h-9 rounded-xl'
      : size === 'lg'
        ? 'w-14 h-14 rounded-2xl'
        : 'w-11 h-11 rounded-xl';

  return (
    <motion.div
      whileHover={{ scale: 1.07, rotate: -3 }}
      transition={{ type: 'spring', stiffness: 420, damping: 24 }}
      className={`${dims} shrink-0 inline-flex items-center justify-center bg-[#f0fdf4] border border-[#d1edd9] shadow-[0_1px_2px_rgba(21,128,61,0.06)] ${className}`}
    >
      {children}
    </motion.div>
  );
}

interface RankMedalProps {
  rank: number;
}

export function RankMedal({ rank }: RankMedalProps) {
  if (rank > 3) {
    return (
      <span className="inline-flex items-center justify-center w-8 h-8 font-mono text-sm text-[#526059] tabular-nums">
        {String(rank).padStart(2, '0')}
      </span>
    );
  }

  const palette =
    rank === 1
      ? { bg: '#fef3c7', stroke: '#d97706', text: '#92400e' }
      : rank === 2
        ? { bg: '#f1f5f9', stroke: '#64748b', text: '#334155' }
        : { bg: '#ffedd5', stroke: '#c2410c', text: '#9a3412' };

  return (
    <div
      className="relative inline-flex items-center justify-center w-8 h-8 shrink-0"
      aria-label={`${rank}-o‘rin`}
    >
      <svg viewBox="0 0 32 32" fill="none" className="w-8 h-8" aria-hidden="true">
        <path
          d="M16 2.5L27 8.8V21.2L16 27.5L5 21.2V8.8L16 2.5Z"
          fill={palette.bg}
          stroke={palette.stroke}
          strokeWidth="1.6"
          strokeLinejoin="round"
        />
      </svg>
      <span
        className="absolute inset-0 flex items-center justify-center font-mono text-xs font-bold tabular-nums"
        style={{ color: palette.text }}
      >
        {rank}
      </span>
    </div>
  );
}
