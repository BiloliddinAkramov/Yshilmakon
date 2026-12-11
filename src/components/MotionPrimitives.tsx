import { type ReactNode, useRef } from 'react';
import { motion, useScroll, useSpring, useTransform } from 'motion/react';

export const EASE_OUT_EXPO = [0.22, 1, 0.36, 1] as const;

export const SPRING_SNAPPY = {
  type: 'spring' as const,
  stiffness: 440,
  damping: 32,
  mass: 0.8,
};

export const SPRING_GENTLE = {
  type: 'spring' as const,
  stiffness: 280,
  damping: 28,
};

export function ScrollProgressBar() {
  const { scrollYProgress } = useScroll();
  const scaleX = useSpring(scrollYProgress, {
    stiffness: 280,
    damping: 34,
    restDelta: 0.001,
  });

  return (
    <motion.div
      style={{ scaleX }}
      className="fixed top-0 left-0 right-0 h-[2.5px] bg-[#15803d] origin-left z-50 pointer-events-none"
      aria-hidden="true"
    />
  );
}

interface RevealProps {
  children: ReactNode;
  delay?: number;
  y?: number;
  className?: string;
}

export function Reveal({ children, delay = 0, y = 20, className = '' }: RevealProps) {
  return (
    <motion.div
      initial={{ opacity: 0, y }}
      whileInView={{ opacity: 1, y: 0 }}
      viewport={{ once: true, amount: 0.16 }}
      transition={{ duration: 0.52, delay, ease: EASE_OUT_EXPO }}
      className={className}
    >
      {children}
    </motion.div>
  );
}

interface StaggerGroupProps {
  children: ReactNode;
  className?: string;
  stagger?: number;
}

export function StaggerGroup({ children, className = '', stagger = 0.07 }: StaggerGroupProps) {
  return (
    <motion.div
      initial="hidden"
      whileInView="visible"
      viewport={{ once: true, amount: 0.14 }}
      variants={{
        hidden: {},
        visible: {
          transition: {
            staggerChildren: stagger,
          },
        },
      }}
      className={className}
    >
      {children}
    </motion.div>
  );
}

export function StaggerItem({
  children,
  className = '',
}: {
  children: ReactNode;
  className?: string;
}) {
  return (
    <motion.div
      variants={{
        hidden: { opacity: 0, y: 18 },
        visible: {
          opacity: 1,
          y: 0,
          transition: { duration: 0.48, ease: EASE_OUT_EXPO },
        },
      }}
      className={className}
    >
      {children}
    </motion.div>
  );
}

interface SlidingTabOption<T extends string> {
  value: T;
  label: string;
}

interface SlidingTabsProps<T extends string> {
  options: readonly SlidingTabOption<T>[];
  value: T;
  onChange: (val: T) => void;
  layoutId: string;
  ariaLabel?: string;
  size?: 'sm' | 'md';
  tone?: 'surface' | 'white';
}

export function SlidingTabs<T extends string>({
  options,
  value,
  onChange,
  layoutId,
  ariaLabel,
  size = 'md',
  tone = 'surface',
}: SlidingTabsProps<T>) {
  const heightClass = size === 'sm' ? 'h-8 px-3 text-xs' : 'h-9 px-4 text-sm';
  const containerBg =
    tone === 'white'
      ? 'bg-white border border-[#e4e9e5]'
      : 'bg-[#f1f4f2] border border-[#e4e9e5]';
  const activeBg = tone === 'white' ? 'bg-[#f0fdf4] border border-[#cdebd7]' : 'bg-white shadow-xs';
  const activeText = tone === 'white' ? 'text-[#15803d]' : 'text-[#111815]';

  return (
    <div
      className={`inline-flex items-center p-1 rounded-xl ${containerBg}`}
      role="tablist"
      aria-label={ariaLabel}
    >
      {options.map((opt) => {
        const selected = opt.value === value;
        return (
          <button
            key={opt.value}
            type="button"
            role="tab"
            aria-selected={selected}
            onClick={() => onChange(opt.value)}
            className={`relative ${heightClass} rounded-lg font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
              selected ? activeText : 'text-[#526059] hover:text-[#111815]'
            }`}
          >
            {selected && (
              <motion.span
                layoutId={layoutId}
                transition={SPRING_SNAPPY}
                className={`absolute inset-0 rounded-lg ${activeBg}`}
                aria-hidden="true"
              />
            )}
            <span className="relative z-10">{opt.label}</span>
          </button>
        );
      })}
    </div>
  );
}

interface HeroParallaxFrameProps {
  children: ReactNode;
  className?: string;
}

export function HeroParallaxFrame({ children, className = '' }: HeroParallaxFrameProps) {
  const ref = useRef<HTMLDivElement>(null);
  const { scrollYProgress } = useScroll({
    target: ref,
    offset: ['start start', 'end start'],
  });

  const y = useTransform(scrollYProgress, [0, 1], ['0%', '8%']);
  const scale = useTransform(scrollYProgress, [0, 1], [1.05, 1]);

  return (
    <div ref={ref} className={`relative overflow-hidden ${className}`}>
      <motion.div style={{ y, scale }} className="w-full h-full will-change-transform">
        {children}
      </motion.div>
    </div>
  );
}

interface TactileCardProps {
  children: ReactNode;
  className?: string;
  onClick?: () => void;
}

export function TactileCard({ children, className = '', onClick }: TactileCardProps) {
  return (
    <motion.div
      whileHover={{ y: -4 }}
      whileTap={{ scale: 0.99 }}
      transition={{ duration: 0.2, ease: EASE_OUT_EXPO }}
      onClick={onClick}
      className={className}
    >
      {children}
    </motion.div>
  );
}
