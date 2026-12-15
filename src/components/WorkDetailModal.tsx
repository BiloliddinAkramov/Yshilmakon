import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { AnimatePresence, motion } from 'motion/react';
import { ArrowUpRight, ChevronLeft, ChevronRight, X } from 'lucide-react';
import type { EcoWork } from '../types/index.ts';
import { formatUzDate } from '../lib/api.ts';
import { DuotoneIcon } from './DuotoneIcons.tsx';
import { EcoImage } from './EcoImage.tsx';
import { EASE_OUT_EXPO, SPRING_GENTLE } from './MotionPrimitives.tsx';

interface WorkDetailModalProps {
  work: EcoWork | null;
  onClose: () => void;
}

export function WorkDetailModal({ work, onClose }: WorkDetailModalProps) {
  const [activeIdx, setActiveIdx] = useState(0);

  useEffect(() => {
    setActiveIdx(0);
  }, [work?.id]);

  useEffect(() => {
    if (!work) return;
    const count = work.images.length;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
      if (count > 1 && e.key === 'ArrowRight') {
        setActiveIdx((i) => (i + 1) % count);
      }
      if (count > 1 && e.key === 'ArrowLeft') {
        setActiveIdx((i) => (i - 1 + count) % count);
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [work, onClose]);

  const images = work?.images ?? [];
  const currentImg = images[activeIdx]?.imageUrl ?? null;

  return (
    <AnimatePresence>
      {work && (
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.2 }}
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-[#111815]/60 backdrop-blur-[3px]"
          onClick={onClose}
          role="dialog"
          aria-modal="true"
          aria-labelledby="work-detail-heading"
        >
          <motion.div
            initial={{ opacity: 0, scale: 0.95, y: 16 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.96, y: 10 }}
            transition={SPRING_GENTLE}
            className="w-full max-w-3xl max-h-[90vh] overflow-y-auto bg-white rounded-2xl border border-[#e4e9e5] shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="relative aspect-[16/10] bg-[#f7f8f7] overflow-hidden">
              <AnimatePresence mode="wait">
                <motion.div
                  key={currentImg || 'fallback'}
                  initial={{ opacity: 0, scale: 1.02 }}
                  animate={{ opacity: 1, scale: 1 }}
                  exit={{ opacity: 0 }}
                  transition={{ duration: 0.25, ease: EASE_OUT_EXPO }}
                  className="w-full h-full"
                >
                  <EcoImage
                    src={currentImg}
                    alt={work.title}
                    fallbackTitle={work.typeName}
                    className="w-full h-full object-cover"
                  />
                </motion.div>
              </AnimatePresence>

              {images.length > 1 && (
                <div className="absolute top-4 left-4 px-2.5 py-1 rounded-lg bg-[#111815]/75 text-white font-mono text-xs tabular-nums">
                  {activeIdx + 1} / {images.length}
                </div>
              )}

              <button
                type="button"
                onClick={onClose}
                aria-label="Yopish"
                className="absolute top-4 right-4 w-10 h-10 rounded-full bg-white/95 text-[#111815] hover:bg-white flex items-center justify-center shadow-sm transition-colors cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>

              {images.length > 1 && (
                <>
                  <button
                    type="button"
                    onClick={() => setActiveIdx((i) => (i - 1 + images.length) % images.length)}
                    aria-label="Oldingi rasm"
                    className="absolute left-3 top-1/2 -translate-y-1/2 w-10 h-10 rounded-full bg-white/90 hover:bg-white text-[#111815] flex items-center justify-center shadow-sm cursor-pointer"
                  >
                    <ChevronLeft className="w-5 h-5" />
                  </button>
                  <button
                    type="button"
                    onClick={() => setActiveIdx((i) => (i + 1) % images.length)}
                    aria-label="Keyingi rasm"
                    className="absolute right-3 top-1/2 -translate-y-1/2 w-10 h-10 rounded-full bg-white/90 hover:bg-white text-[#111815] flex items-center justify-center shadow-sm cursor-pointer"
                  >
                    <ChevronRight className="w-5 h-5" />
                  </button>
                </>
              )}
            </div>

            {images.length > 1 && (
              <div className="grid grid-cols-3 sm:grid-cols-6 gap-2 px-6 pt-4">
                {images.map((img, idx) => (
                  <button
                    key={img.id || idx}
                    type="button"
                    onClick={() => setActiveIdx(idx)}
                    className={`aspect-[4/3] rounded-lg overflow-hidden border-2 transition-all cursor-pointer ${
                      idx === activeIdx
                        ? 'border-[#15803d] opacity-100'
                        : 'border-transparent opacity-65 hover:opacity-100'
                    }`}
                  >
                    <EcoImage
                      src={img.imageUrl}
                      alt={`${work.title} ${idx + 1}`}
                      className="w-full h-full object-cover"
                    />
                  </button>
                ))}
              </div>
            )}

            <div className="p-6 sm:p-8">
              <div className="flex flex-wrap items-center gap-2 text-xs text-[#526059] mb-2.5">
                <span className="inline-flex items-center gap-1.5 font-medium text-[#15803d]">
                  <DuotoneIcon name={work.typeIcon} className="w-4 h-4" />
                  <span>{work.typeName}</span>
                </span>
                <span aria-hidden="true">·</span>
                <span className="font-mono tabular-nums">+{work.typePoints} ball</span>
                <span aria-hidden="true">·</span>
                <span>{formatUzDate(work.workDate)}</span>
              </div>

              <h2
                id="work-detail-heading"
                className="font-display text-xl sm:text-2xl font-bold text-[#111815] tracking-tight mb-3"
              >
                {work.title}
              </h2>

              <p className="text-[15px] text-[#3a4640] leading-relaxed mb-6 whitespace-pre-line">
                {work.description}
              </p>

              <div className="pt-5 border-t border-[#e4e9e5] flex flex-wrap items-center justify-between gap-4">
                <div>
                  <div className="text-xs text-[#526059]">Bajaruvchi maktab</div>
                  <div className="text-sm font-semibold text-[#111815]">{work.schoolName}</div>
                </div>

                <Link
                  to={`/maktab/${work.schoolId}`}
                  onClick={onClose}
                  className="inline-flex items-center gap-1.5 text-sm font-medium text-[#15803d] hover:text-[#166534] transition-colors whitespace-nowrap"
                >
                  <span>Maktab sahifasiga o‘tish</span>
                  <ArrowUpRight className="w-4 h-4" />
                </Link>
              </div>
            </div>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
