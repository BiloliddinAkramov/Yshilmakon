import { type FormEvent, useEffect, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { AnimatePresence, motion } from 'motion/react';
import { ArrowRight, X } from 'lucide-react';
import { apiRequest, setSchoolMemoryToken } from '../lib/api.ts';
import { DuotoneIcon, DuotoneIconFrame } from './DuotoneIcons.tsx';
import { EASE_OUT_EXPO, SPRING_GENTLE } from './MotionPrimitives.tsx';

interface CodeLoginModalProps {
  isOpen: boolean;
  onClose: () => void;
}

export function CodeLoginModal({ isOpen, onClose }: CodeLoginModalProps) {
  const navigate = useNavigate();
  const inputRef = useRef<HTMLInputElement>(null);
  const [accessCode, setAccessCode] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    if (isOpen) {
      setError(null);
      setTimeout(() => inputRef.current?.focus(), 80);
    }
  }, [isOpen]);

  useEffect(() => {
    if (!isOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [isOpen, onClose]);

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    const cleaned = accessCode.trim();
    if (!cleaned) {
      setError('Tasdiqlash kodini kiriting.');
      return;
    }

    setSubmitting(true);
    setError(null);

    try {
      const res = await apiRequest<{ school: { id: number }; token?: string }>('/api/school/login', {
        method: 'POST',
        body: JSON.stringify({ accessCode: cleaned }),
      });
      if (res.token) {
        setSchoolMemoryToken(res.token);
      }
      setAccessCode('');
      onClose();
      navigate('/kabinet');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Kod noto‘g‘ri.');
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <AnimatePresence>
      {isOpen && (
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.2 }}
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-[#111815]/50 backdrop-blur-[3px]"
          onClick={onClose}
          role="dialog"
          aria-modal="true"
          aria-labelledby="school-login-title"
        >
          <motion.div
            initial={{ opacity: 0, scale: 0.95, y: 14 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.96, y: 10 }}
            transition={SPRING_GENTLE}
            className="w-full max-w-md bg-white rounded-2xl border border-[#e4e9e5] p-6 sm:p-8 shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-start justify-between gap-4 mb-5">
              <DuotoneIconFrame size="md">
                <DuotoneIcon name="step-code" className="w-6 h-6" />
              </DuotoneIconFrame>
              <button
                type="button"
                onClick={onClose}
                className="p-2 rounded-lg text-[#526059] hover:text-[#111815] hover:bg-[#f7f8f7] transition-colors cursor-pointer"
                aria-label="Yopish"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <h2
              id="school-login-title"
              className="font-display text-xl sm:text-2xl font-bold tracking-tight text-[#111815] mb-2"
            >
              Maktabingiz uchun tasdiqlash kodini kiriting
            </h2>
            <p className="text-sm text-[#526059] leading-relaxed mb-6">
              Kod tuman administratori tomonidan har bir maktabga alohida taqdim etiladi.
              Tasdiqlangach, maktab kabinetiga kirasiz.
            </p>

            <form onSubmit={handleSubmit} className="space-y-4">
              <div>
                <label
                  htmlFor="school-access-code"
                  className="block text-xs font-medium text-[#111815] mb-1.5"
                >
                  Tasdiqlash kodi
                </label>
                <input
                  ref={inputRef}
                  id="school-access-code"
                  type="text"
                  value={accessCode}
                  onChange={(e) => setAccessCode(e.target.value.toUpperCase())}
                  placeholder="Masalan: EKO-103A"
                  autoComplete="off"
                  className="w-full h-12 px-4 rounded-xl border border-[#d6ded8] bg-white font-mono text-base tracking-wider uppercase text-[#111815] placeholder:text-[#9aa69f] focus:outline-none focus:border-[#15803d] focus:ring-2 focus:ring-[#15803d]/15 transition-colors"
                />
              </div>

              <AnimatePresence>
                {error && (
                  <motion.div
                    initial={{ opacity: 0, y: -4 }}
                    animate={{ opacity: 1, y: 0 }}
                    exit={{ opacity: 0, y: -4 }}
                    transition={{ duration: 0.18, ease: EASE_OUT_EXPO }}
                    role="alert"
                    className="text-sm text-[#b91c1c] bg-[#fef2f2] border border-[#fecaca] rounded-xl px-4 py-3"
                  >
                    {error}
                  </motion.div>
                )}
              </AnimatePresence>

              <motion.button
                type="submit"
                disabled={submitting}
                whileTap={{ scale: 0.985 }}
                className="group w-full h-12 px-6 rounded-xl bg-[#15803d] hover:bg-[#166534] disabled:opacity-60 text-white font-medium text-sm flex items-center justify-center gap-2 transition-colors whitespace-nowrap cursor-pointer"
              >
                <span>{submitting ? 'Tekshirilmoqda...' : 'Kabinetga kirish'}</span>
                {!submitting && (
                  <ArrowRight className="w-4 h-4 transition-transform group-hover:translate-x-0.5" />
                )}
              </motion.button>
            </form>

            <div className="mt-6 pt-5 border-t border-[#e4e9e5] text-xs text-[#526059] leading-relaxed">
              Sinov uchun namunaviy maktab kodlari:{' '}
              <span className="font-mono text-[#111815]">EKO-103A</span>,{' '}
              <span className="font-mono text-[#111815]">EKO-164B</span>,{' '}
              <span className="font-mono text-[#111815]">EKO-188C</span>
            </div>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
