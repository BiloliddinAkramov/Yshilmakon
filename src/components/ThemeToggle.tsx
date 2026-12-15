import { AnimatePresence, motion } from 'motion/react';
import { Moon, Sun } from 'lucide-react';
import { useTheme } from '../context/ThemeContext.tsx';
import { EASE_OUT_EXPO } from './MotionPrimitives.tsx';

interface ThemeToggleProps {
  showLabel?: boolean;
  className?: string;
}

export function ThemeToggle({ showLabel = false, className = '' }: ThemeToggleProps) {
  const { theme, toggleTheme } = useTheme();
  const isDark = theme === 'dark';

  return (
    <motion.button
      type="button"
      onClick={toggleTheme}
      whileTap={{ scale: 0.95 }}
      aria-label={isDark ? 'Kunduzgi rejimga o‘tish' : 'Tungi rejimga o‘tish'}
      title={isDark ? 'Kunduzgi rejim' : 'Tungi rejim'}
      className={`inline-flex items-center justify-center gap-2 rounded-xl border border-[#dce3de] hover:border-[#15803d] bg-white text-[#111815] transition-colors cursor-pointer shrink-0 ${
        showLabel ? 'h-9 px-3 text-xs font-medium w-full justify-start' : 'w-10 h-10'
      } ${className}`}
    >
      <span className="relative w-4 h-4 flex items-center justify-center shrink-0">
        <AnimatePresence mode="wait" initial={false}>
          {isDark ? (
            <motion.span
              key="sun"
              initial={{ opacity: 0, rotate: -60, scale: 0.7 }}
              animate={{ opacity: 1, rotate: 0, scale: 1 }}
              exit={{ opacity: 0, rotate: 60, scale: 0.7 }}
              transition={{ duration: 0.18, ease: EASE_OUT_EXPO }}
              className="flex items-center justify-center text-[#fbbf24]"
            >
              <Sun className="w-4 h-4" />
            </motion.span>
          ) : (
            <motion.span
              key="moon"
              initial={{ opacity: 0, rotate: 60, scale: 0.7 }}
              animate={{ opacity: 1, rotate: 0, scale: 1 }}
              exit={{ opacity: 0, rotate: -60, scale: 0.7 }}
              transition={{ duration: 0.18, ease: EASE_OUT_EXPO }}
              className="flex items-center justify-center text-[#15803d]"
            >
              <Moon className="w-4 h-4" />
            </motion.span>
          )}
        </AnimatePresence>
      </span>
      {showLabel && <span>{isDark ? 'Kunduzgi rejim' : 'Tungi rejim'}</span>}
    </motion.button>
  );
}
