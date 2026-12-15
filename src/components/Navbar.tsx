import { type MouseEvent, useEffect, useRef, useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { AnimatePresence, motion } from 'motion/react';
import { Menu, X } from 'lucide-react';
import { SITE_CONFIG } from '../config/site.ts';
import { EASE_OUT_EXPO } from './MotionPrimitives.tsx';
import { ThemeToggle } from './ThemeToggle.tsx';

interface NavbarProps {
  onStartClick: () => void;
}

const NAV_LINKS = [
  { href: '/#statistika', label: 'Statistika' },
  { href: '/#reyting', label: 'Reyting' },
  { href: '/#qanday-ishlaydi', label: 'Qanday ishlaydi' },
  { href: '/#ishlar', label: 'Ishlar' },
  { href: '/#maktablar', label: 'Maktablar' },
];

export function Navbar({ onStartClick }: NavbarProps) {
  const [mobileOpen, setMobileOpen] = useState(false);
  const [scrolled, setScrolled] = useState(false);
  const logoClicksRef = useRef(0);
  const logoTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const location = useLocation();
  const navigate = useNavigate();
  const isHome = location.pathname === '/';

  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 12);
    onScroll();
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => {
      window.removeEventListener('scroll', onScroll);
      if (logoTimerRef.current) clearTimeout(logoTimerRef.current);
    };
  }, []);

  function handleLogoClick(e: MouseEvent<HTMLAnchorElement>) {
    logoClicksRef.current += 1;
    if (logoTimerRef.current) {
      clearTimeout(logoTimerRef.current);
    }

    if (logoClicksRef.current >= 5) {
      e.preventDefault();
      logoClicksRef.current = 0;
      setMobileOpen(false);
      navigate('/admin');
      return;
    }

    logoTimerRef.current = setTimeout(() => {
      logoClicksRef.current = 0;
    }, 2500);

    if (isHome) {
      e.preventDefault();
    }
  }

  function handleNavClick(href: string) {
    setMobileOpen(false);
    if (isHome && href.startsWith('/#')) {
      const targetId = href.slice(2);
      const el = document.getElementById(targetId);
      if (el) {
        el.scrollIntoView({ behavior: 'smooth' });
      }
    }
  }

  return (
    <header
      className={`sticky top-0 z-40 transition-all duration-200 border-b ${
        scrolled
          ? 'bg-white/92 backdrop-blur-md border-[#dfe6e1] shadow-[0_2px_12px_rgba(17,24,21,0.04)]'
          : 'bg-white/95 backdrop-blur-sm border-[#e4e9e5]'
      }`}
    >
      <div className="max-w-[1200px] mx-auto px-4 sm:px-6 h-16 flex items-center justify-between gap-8">
        {/* Zone 1: Single-line brand wordmark (5 rapid clicks opens /admin) */}
        <Link
          to="/"
          onClick={handleLogoClick}
          className="group inline-flex items-center gap-2.5 font-display text-lg font-bold tracking-tight text-[#111815] whitespace-nowrap shrink-0 select-none"
        >
          <motion.svg
            whileHover={{ rotate: -8, scale: 1.06 }}
            transition={{ type: 'spring', stiffness: 420, damping: 22 }}
            width="26"
            height="26"
            viewBox="0 0 26 26"
            fill="none"
            aria-hidden="true"
            className="shrink-0"
          >
            <rect width="26" height="26" rx="8" fill="#15803d" />
            <path
              d="M18.6 7.4C13.8 7.6 10.1 10 8.8 14.5C8.5 15.7 8.4 17.1 8.4 18.6C9.9 18.6 11.3 18.5 12.5 18.2C17 16.9 18.8 13.2 18.6 7.4Z"
              fill="#86efac"
              fillOpacity="0.32"
              stroke="white"
              strokeWidth="1.75"
              strokeLinecap="round"
              strokeLinejoin="round"
            />
            <path
              d="M8.4 18.6L13.6 13.4"
              stroke="white"
              strokeWidth="1.75"
              strokeLinecap="round"
            />
          </motion.svg>
          <span>{SITE_CONFIG.siteName}</span>
        </Link>

        {/* Zone 2: Clean single-line navigation links */}
        <nav
          aria-label="Asosiy navigatsiya"
          className="hidden md:flex items-center gap-7 text-sm font-medium text-[#526059]"
        >
          {NAV_LINKS.map((item) =>
            isHome ? (
              <a
                key={item.href}
                href={item.href.slice(1)}
                onClick={(e) => {
                  e.preventDefault();
                  handleNavClick(item.href);
                }}
                className="relative py-1 hover:text-[#111815] transition-colors whitespace-nowrap shrink-0 after:content-[''] after:absolute after:left-0 after:right-0 after:bottom-0 after:h-[1.5px] after:bg-[#15803d] after:origin-left after:scale-x-0 hover:after:scale-x-100 after:transition-transform after:duration-200"
              >
                {item.label}
              </a>
            ) : (
              <Link
                key={item.href}
                to={item.href}
                className="relative py-1 hover:text-[#111815] transition-colors whitespace-nowrap shrink-0 after:content-[''] after:absolute after:left-0 after:right-0 after:bottom-0 after:h-[1.5px] after:bg-[#15803d] after:origin-left after:scale-x-0 hover:after:scale-x-100 after:transition-transform after:duration-200"
              >
                {item.label}
              </Link>
            ),
          )}
        </nav>

        {/* Zone 3: Theme toggle + primary action */}
        <div className="flex items-center gap-2.5 shrink-0">
          <ThemeToggle />

          <motion.button
            type="button"
            whileHover={{ y: -1 }}
            whileTap={{ scale: 0.97 }}
            transition={{ duration: 0.16, ease: EASE_OUT_EXPO }}
            onClick={onStartClick}
            className="hidden sm:inline-flex items-center justify-center h-10 px-5 rounded-xl bg-[#15803d] hover:bg-[#166534] text-white text-sm font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            Boshlash
          </motion.button>

          <button
            type="button"
            onClick={() => setMobileOpen((prev) => !prev)}
            className="md:hidden inline-flex items-center justify-center w-10 h-10 rounded-xl border border-[#e4e9e5] text-[#111815] hover:bg-[#f7f8f7] transition-colors"
            aria-label="Menyuni ochish"
            aria-expanded={mobileOpen}
          >
            {mobileOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
          </button>
        </div>
      </div>

      {/* Animated mobile navigation drawer */}
      <AnimatePresence>
        {mobileOpen && (
          <motion.div
            initial={{ opacity: 0, y: -8 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -8 }}
            transition={{ duration: 0.2, ease: EASE_OUT_EXPO }}
            className="md:hidden border-t border-[#e4e9e5] bg-white px-4 py-4 space-y-2"
          >
            <nav className="flex flex-col space-y-1">
              {NAV_LINKS.map((item) =>
                isHome ? (
                  <a
                    key={item.href}
                    href={item.href.slice(1)}
                    onClick={(e) => {
                      e.preventDefault();
                      handleNavClick(item.href);
                    }}
                    className="px-3 py-2.5 rounded-lg text-sm font-medium text-[#111815] hover:bg-[#f7f8f7]"
                  >
                    {item.label}
                  </a>
                ) : (
                  <Link
                    key={item.href}
                    to={item.href}
                    onClick={() => setMobileOpen(false)}
                    className="px-3 py-2.5 rounded-lg text-sm font-medium text-[#111815] hover:bg-[#f7f8f7]"
                  >
                    {item.label}
                  </Link>
                ),
              )}
            </nav>
            <div className="pt-2 border-t border-[#e4e9e5]">
              <button
                type="button"
                onClick={() => {
                  setMobileOpen(false);
                  onStartClick();
                }}
                className="w-full h-11 rounded-xl bg-[#15803d] hover:bg-[#166534] text-white text-sm font-medium transition-colors"
              >
                Boshlash
              </button>
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </header>
  );
}
