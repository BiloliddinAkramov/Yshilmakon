import { useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { AnimatePresence, motion } from 'motion/react';
import {
  ArrowRight,
  ArrowUpRight,
  Mail,
  MapPin,
  Phone,
  Search,
} from 'lucide-react';
import { SITE_CONFIG } from '../config/site.ts';
import { apiRequest, formatNumber, formatUzDate } from '../lib/api.ts';
import { subscribeApprovedEcoWorks } from '../lib/firebase.ts';
import type { EcoWork, PublicOverviewResponse } from '../types/index.ts';
import { AnimatedCounter } from '../components/AnimatedCounter.tsx';
import {
  DuotoneIcon,
  DuotoneIconFrame,
  RankMedal,
} from '../components/DuotoneIcons.tsx';
import { EcoImage } from '../components/EcoImage.tsx';
import {
  EASE_OUT_EXPO,
  HeroParallaxFrame,
  MagneticButton,
  Reveal,
  SlidingTabs,
  SpotlightCard,
  SPRING_SNAPPY,
  StaggerGroup,
  StaggerItem,
  Tilt3DPreview,
} from '../components/MotionPrimitives.tsx';
import { Navbar } from '../components/Navbar.tsx';
import { SchoolEmblem } from '../components/SchoolEmblem.tsx';
import { WorkDetailModal } from '../components/WorkDetailModal.tsx';
import { WorkTypeIcon } from '../components/WorkTypeIcon.tsx';

interface LandingPageProps {
  onOpenCodeModal: () => void;
}

const STEPS = [
  {
    num: '01',
    icon: 'step-code' as const,
    title: 'Tasdiqlash kodini oling',
    desc: 'Har bir maktab tuman ma’muriyatidan o‘zining noyob kirish kodini oladi. Parol eslab qolish shart emas — bitta kod orqali kabinet ochiladi.',
  },
  {
    num: '02',
    icon: 'step-upload' as const,
    title: 'Ekologik ishlarni yuklang',
    desc: 'Daraxt ekish, makulatura topshirish, obodonlashtirish yoki ekologik darslarni 1–6 ta haqiqiy foto dalil bilan kabinetga qo‘shing.',
  },
  {
    num: '03',
    icon: 'step-rank' as const,
    title: 'Reytingda yuqorilang',
    desc: 'Administrator ishni tasdiqlashi bilan tegishli ballar maktab hisobiga qo‘shiladi va oylik hamda umumiy jadval avtomatik yangilanadi.',
  },
];

const RANKING_OPTIONS = [
  { value: 'monthly' as const, label: 'Oylik' },
  { value: 'overall' as const, label: 'Umumiy' },
];

export function LandingPage({ onOpenCodeModal }: LandingPageProps) {
  const [data, setData] = useState<PublicOverviewResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [rankingTab, setRankingTab] = useState<'monthly' | 'overall'>('overall');
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedWork, setSelectedWork] = useState<EcoWork | null>(null);
  const [firestoreWorks, setFirestoreWorks] = useState<EcoWork[]>([]);
  const [activeStepIndex, setActiveStepIndex] = useState(0);

  useEffect(() => {
    let active = true;
    setLoading(true);
    apiRequest<PublicOverviewResponse>('/api/public/overview')
      .then((res) => {
        if (!active) return;
        setData(res);
        setError(null);
      })
      .catch((err) => {
        if (!active) return;
        setError(err instanceof Error ? err.message : 'Ma’lumotlarni yuklab bo‘lmadi.');
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    let unsubscribe: (() => void) | null = null;
    try {
      unsubscribe = subscribeApprovedEcoWorks((items) => {
        setFirestoreWorks(items);
      });
    } catch {
      // Firestore optional live sync — public API remains authoritative
    }
    return () => {
      if (unsubscribe) unsubscribe();
    };
  }, []);

  const mergedRecentWorks = useMemo(() => {
    const base = data?.recentWorks ?? [];
    if (firestoreWorks.length === 0) return base;
    const byId = new Map<number, EcoWork>();
    for (const w of base) {
      byId.set(w.id, w);
    }
    for (const fw of firestoreWorks) {
      if (!byId.has(fw.id)) {
        byId.set(fw.id, fw);
      }
    }
    return Array.from(byId.values())
      .sort((a, b) => (b.workDate > a.workDate ? 1 : b.workDate < a.workDate ? -1 : b.id - a.id))
      .slice(0, 12);
  }, [data, firestoreWorks]);

  const currentRankings = useMemo(() => {
    if (!data) return [];
    return rankingTab === 'monthly' ? data.rankings.monthly : data.rankings.overall;
  }, [data, rankingTab]);

  const maxRankingPoints = useMemo(() => {
    return Math.max(1, ...currentRankings.map((s) => s.points));
  }, [currentRankings]);

  const filteredSchools = useMemo(() => {
    if (!data) return [];
    const q = searchQuery.trim().toLowerCase();
    if (!q) return data.schools;
    return data.schools.filter(
      (s) =>
        s.name.toLowerCase().includes(q) ||
        s.number.toLowerCase().includes(q) ||
        s.address.toLowerCase().includes(q),
    );
  }, [data, searchQuery]);

  const statItems = [
    {
      icon: 'schools' as const,
      value: data?.stats.schoolsCount ?? 0,
      suffix: '',
      label: 'Faol maktablar',
      sub: `${SITE_CONFIG.districtName} bo‘yicha`,
      accent: false,
    },
    {
      icon: 'verified-works' as const,
      value: data?.stats.approvedWorksCount ?? 0,
      suffix: '',
      label: 'Tasdiqlangan ishlar',
      sub: 'Moderatsiyadan o‘tgan',
      accent: false,
    },
    {
      icon: 'tree-pine' as const,
      value: data?.stats.treesPlanted ?? 0,
      suffix: '',
      label: 'Ekilgan daraxtlar',
      sub: 'Jami tup ko‘chatlar',
      accent: true,
    },
    {
      icon: 'recycle' as const,
      value: data?.stats.paperCollectedKg ?? 0,
      suffix: ' kg',
      label: 'Yig‘ilgan makulatura',
      sub: 'Qayta ishlashga topshirilgan',
      accent: true,
    },
  ];

  return (
    <div className="min-h-screen flex flex-col bg-[#f3f2ed] text-[#111815]">
      <Navbar onStartClick={onOpenCodeModal} />

      <main className="flex-1">
        {/* 2. HERO SECTION */}
        <section className="relative border-b border-[#e4e1d8] bg-[#f3f2ed] overflow-x-clip">
          {/* Subtle architectural dot grid fading into bottom */}
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-0 opacity-[0.5] dark:opacity-[0.18]"
            style={{
              backgroundImage: 'radial-gradient(#c8c5b9 1px, transparent 1px)',
              backgroundSize: '26px 26px',
              maskImage: 'linear-gradient(to bottom, rgba(0,0,0,0.85), rgba(0,0,0,0))',
              WebkitMaskImage: 'linear-gradient(to bottom, rgba(0,0,0,0.85), rgba(0,0,0,0))',
            }}
          />

          <div className="relative max-w-[1200px] mx-auto px-4 sm:px-6 py-12 sm:py-16 lg:py-20">
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 lg:gap-12 items-stretch">
              <div className="lg:col-span-6 flex flex-col justify-center">
                <motion.p
                  initial={{ opacity: 0, y: 12 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ duration: 0.45, ease: EASE_OUT_EXPO }}
                  className="inline-flex items-center gap-2 text-sm font-medium text-[#15803d] mb-4"
                >
                  <DuotoneIcon name="leaf" className="w-4 h-4 shrink-0" />
                  <span>{SITE_CONFIG.districtName} maktablari ekologik reytingi</span>
                </motion.p>

                <motion.h1
                  initial={{ opacity: 0, y: 18, filter: 'blur(4px)' }}
                  animate={{ opacity: 1, y: 0, filter: 'blur(0px)' }}
                  transition={{ duration: 0.6, delay: 0.06, ease: EASE_OUT_EXPO }}
                  className="font-display font-bold tracking-[-0.03em] text-[#111815] leading-[1.08] mb-5"
                  style={{ fontSize: 'clamp(2.15rem, 4.1vw, 3.6rem)', textWrap: 'balance' }}
                >
                  Har bir maktab: yashil kelajak sari bir qadam
                </motion.h1>

                <motion.p
                  initial={{ opacity: 0, y: 14 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ duration: 0.52, delay: 0.14, ease: EASE_OUT_EXPO }}
                  className="text-base sm:text-[17px] text-[#526059] leading-[1.65] max-w-[54ch] mb-8"
                >
                  Tuman maktablarida amalga oshirilayotgan daraxt ekish, makulatura yig‘ish va
                  obodonlashtirish ishlarini bir joyda jamlaydigan ochiq va shaffof ekologik
                  reyting platformasi.
                </motion.p>

                <motion.div
                  initial={{ opacity: 0, y: 14 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ duration: 0.48, delay: 0.21, ease: EASE_OUT_EXPO }}
                  className="flex flex-wrap items-center gap-3.5 sm:gap-4"
                >
                  <MagneticButton
                    onClick={onOpenCodeModal}
                    className="group inline-flex items-center justify-center gap-2.5 h-12 px-7 rounded-xl bg-[#15803d] hover:bg-[#166534] text-white text-sm sm:text-[15px] font-medium transition-colors whitespace-nowrap cursor-pointer shadow-[0_8px_22px_rgba(21,128,61,0.2)]"
                  >
                    <span>Boshlash</span>
                    <ArrowRight className="w-4 h-4 transition-transform duration-200 group-hover:translate-x-1" />
                  </MagneticButton>

                  <motion.a
                    href="#reyting"
                    whileHover={{ y: -1 }}
                    whileTap={{ scale: 0.98 }}
                    transition={{ duration: 0.16, ease: EASE_OUT_EXPO }}
                    className="inline-flex items-center justify-center gap-2 h-12 px-5 rounded-xl border border-[#dce3de] hover:border-[#111815] bg-white/90 backdrop-blur-sm text-sm sm:text-[15px] font-medium text-[#111815] transition-colors whitespace-nowrap"
                  >
                    <DuotoneIcon name="trophy" className="w-4 h-4 shrink-0" />
                    <span>TOP-10 reytingni ko‘rish</span>
                  </motion.a>
                </motion.div>
              </div>

              <motion.div
                initial={{ opacity: 0, y: 20, scale: 0.98 }}
                animate={{ opacity: 1, y: 0, scale: 1 }}
                transition={{ duration: 0.68, delay: 0.1, ease: EASE_OUT_EXPO }}
                className="lg:col-span-6 flex flex-col gap-3"
              >
                <Tilt3DPreview className="flex-1">
                  <HeroParallaxFrame className="h-full min-h-[260px] sm:min-h-[360px] lg:min-h-[395px] rounded-2xl border border-[#e4e1d8] bg-white shadow-[0_20px_48px_rgba(17,24,21,0.08)]">
                    <EcoImage
                      src={SITE_CONFIG.heroImage}
                      alt="O‘quvchilar va ustoz maktab bog‘ida ko‘chat ekmoqda"
                      fallbackTitle="Yashil Maktab"
                      className="w-full h-full object-cover"
                    />
                  </HeroParallaxFrame>
                </Tilt3DPreview>

                {/* Interactive live summary strip directly beneath hero image */}
                <div className="grid grid-cols-3 gap-2.5 sm:gap-3">
                  {[
                    { label: 'Maktablar', val: data?.stats.schoolsCount ?? 0, href: '#maktablar' },
                    { label: 'Tasdiqlangan', val: data?.stats.approvedWorksCount ?? 0, href: '#ishlar' },
                    { label: 'Ko‘chatlar', val: data?.stats.treesPlanted ?? 0, href: '#statistika' },
                  ].map((m, i) => (
                    <motion.a
                      key={m.label}
                      href={m.href}
                      initial={{ opacity: 0, y: 12 }}
                      animate={{ opacity: 1, y: 0 }}
                      transition={{ duration: 0.42, delay: 0.28 + i * 0.06, ease: EASE_OUT_EXPO }}
                      whileHover={{ y: -2 }}
                      className="rounded-xl border border-[#e4e1d8] hover:border-[#b7d3bf] bg-white px-3.5 py-2.5 shadow-[0_2px_10px_rgba(17,24,21,0.04)] transition-colors flex flex-col"
                    >
                      <span className="font-mono text-base sm:text-lg font-semibold text-[#111815] tabular-nums leading-tight">
                        {loading ? '—' : formatNumber(m.val)}
                      </span>
                      <span className="text-[11px] sm:text-xs text-[#526059] truncate mt-0.5">
                        {m.label}
                      </span>
                    </motion.a>
                  ))}
                </div>
              </motion.div>
            </div>
          </div>
        </section>

        {/* 3. STATISTIKA SECTION */}
        <section id="statistika" className="bg-[#eceae2] border-b border-[#e4e1d8]">
          <div className="max-w-[1200px] mx-auto px-4 sm:px-6 py-12 sm:py-16">
            {error && (
              <div className="mb-6 rounded-xl border border-[#fecaca] bg-[#fef2f2] px-4 py-3 text-sm text-[#b91c1c]">
                {error}
              </div>
            )}

            <StaggerGroup
              stagger={0.08}
              className="grid grid-cols-2 lg:grid-cols-4 gap-4 sm:gap-5"
            >
              {statItems.map((item) => (
                <StaggerItem key={item.label}>
                  <SpotlightCard className="h-full rounded-2xl border border-[#e4e1d8] bg-white p-5 sm:p-6 shadow-[0_4px_16px_rgba(17,24,21,0.04)] hover:border-[#b7d3bf] transition-all">
                    <div className="mb-4">
                      <DuotoneIconFrame size="md">
                        <DuotoneIcon name={item.icon} className="w-6 h-6" />
                      </DuotoneIconFrame>
                    </div>
                    <div
                      className={`font-mono text-2xl sm:text-4xl font-semibold tracking-tight mb-1.5 ${
                        item.accent ? 'text-[#15803d]' : 'text-[#111815]'
                      }`}
                    >
                      {loading ? (
                        <span className="inline-block w-20 h-9 rounded bg-[#eceae2] animate-pulse" />
                      ) : (
                        <AnimatedCounter value={item.value} suffix={item.suffix} />
                      )}
                    </div>
                    <div className="text-sm font-medium text-[#111815]">{item.label}</div>
                    <div className="text-xs text-[#526059] mt-0.5">{item.sub}</div>
                  </SpotlightCard>
                </StaggerItem>
              ))}
            </StaggerGroup>
          </div>
        </section>

        {/* 4. REYTING TOP-10 SECTION */}
        <section id="reyting" className="bg-[#f3f2ed] border-b border-[#e4e1d8]">
          <div className="max-w-[1200px] mx-auto px-4 sm:px-6 py-16 sm:py-24">
            <Reveal className="flex flex-col md:flex-row md:items-end justify-between gap-6 mb-10">
              <div>
                <h2
                  className="font-display text-2xl sm:text-3xl lg:text-[34px] font-bold tracking-tight text-[#111815] mb-2"
                  style={{ textWrap: 'balance' }}
                >
                  TOP-10 maktablar reytingi
                </h2>
                <p className="text-sm sm:text-[15px] text-[#526059]">
                  Faqat tasdiqlangan ekologik ishlar ballga hisoblanadi
                  {rankingTab === 'monthly' && data?.rankings.monthLabel
                    ? ` · ${data.rankings.monthLabel}`
                    : ' · Umumiy hisob'}
                </p>
              </div>

              <div className="self-start md:self-auto">
                <SlidingTabs
                  options={RANKING_OPTIONS}
                  value={rankingTab}
                  onChange={setRankingTab}
                  layoutId="ranking-period-tab"
                  ariaLabel="Reyting davri"
                />
              </div>
            </Reveal>

            <Reveal delay={0.06}>
              <div className="rounded-2xl border border-[#e4e1d8] bg-white overflow-hidden shadow-[0_6px_22px_rgba(17,24,21,0.045)]">
                <div className="overflow-x-auto">
                  <table className="w-full text-left border-collapse">
                    <thead>
                      <tr className="border-b border-[#e4e1d8] bg-[#f8f7f2] text-xs font-medium text-[#526059]">
                        <th className="py-3.5 pl-5 pr-3 w-20">O‘rin</th>
                        <th className="py-3.5 px-3">Maktab</th>
                        <th className="py-3.5 px-3 text-right w-32">Ishlar soni</th>
                        <th className="py-3.5 pl-3 pr-5 text-right w-32">Ball</th>
                      </tr>
                    </thead>
                    <AnimatePresence mode="wait">
                      <motion.tbody
                        key={rankingTab}
                        initial={{ opacity: 0, y: 6 }}
                        animate={{ opacity: 1, y: 0 }}
                        exit={{ opacity: 0, y: -6 }}
                        transition={{ duration: 0.22, ease: EASE_OUT_EXPO }}
                        className="divide-y divide-[#eef1ef]"
                      >
                        {loading ? (
                          Array.from({ length: 5 }).map((_, i) => (
                            <tr key={i}>
                              <td className="py-4 pl-5 pr-3">
                                <div className="w-8 h-8 rounded-lg bg-[#eff2f0] animate-pulse" />
                              </td>
                              <td className="py-4 px-3">
                                <div className="w-60 h-5 rounded bg-[#eff2f0] animate-pulse" />
                              </td>
                              <td className="py-4 px-3 text-right">
                                <div className="w-10 h-5 rounded bg-[#eff2f0] animate-pulse ml-auto" />
                              </td>
                              <td className="py-4 pl-3 pr-5 text-right">
                                <div className="w-14 h-5 rounded bg-[#eff2f0] animate-pulse ml-auto" />
                              </td>
                            </tr>
                          ))
                        ) : currentRankings.length === 0 ? (
                          <tr>
                            <td colSpan={4} className="py-12 text-center text-sm text-[#526059]">
                              Hozircha reyting ma’lumotlari mavjud emas.
                            </td>
                          </tr>
                        ) : (
                          currentRankings.map((school, idx) => {
                            const ratio = school.points > 0 ? Math.max(0.08, school.points / maxRankingPoints) : 0;
                            return (
                              <motion.tr
                                key={school.id}
                                layout
                                initial={{ opacity: 0, y: 8 }}
                                animate={{ opacity: 1, y: 0 }}
                                transition={{
                                  duration: 0.28,
                                  delay: idx * 0.035,
                                  ease: EASE_OUT_EXPO,
                                }}
                                className="group hover:bg-[#f8fbf9] transition-colors"
                              >
                                <td className="py-3.5 pl-5 pr-3">
                                  <RankMedal rank={school.rank} />
                                </td>
                                <td className="py-3.5 px-3">
                                  <Link
                                    to={`/maktab/${school.id}`}
                                    className="flex items-center gap-3.5 min-w-[210px]"
                                  >
                                    <SchoolEmblem
                                      number={school.number}
                                      name={school.name}
                                      logoUrl={school.logoUrl}
                                      size="sm"
                                    />
                                    <div className="min-w-0 flex-1 max-w-md">
                                      <div className="text-sm sm:text-[15px] font-semibold text-[#111815] group-hover:text-[#15803d] transition-colors truncate flex items-center gap-1.5">
                                        <span className="truncate">{school.name}</span>
                                        <ArrowUpRight className="w-3.5 h-3.5 opacity-0 -translate-x-1 group-hover:opacity-100 group-hover:translate-x-0 transition-all text-[#15803d] shrink-0" />
                                      </div>
                                      <div className="text-xs text-[#526059] truncate">
                                        {school.address}
                                      </div>
                                      {school.points > 0 && (
                                        <div className="mt-1.5 h-1 rounded-full bg-[#eef1ef] overflow-hidden max-w-[180px]">
                                          <motion.div
                                            initial={{ scaleX: 0 }}
                                            whileInView={{ scaleX: ratio }}
                                            viewport={{ once: true }}
                                            transition={{
                                              duration: 0.7,
                                              delay: idx * 0.05,
                                              ease: EASE_OUT_EXPO,
                                            }}
                                            className="h-full bg-[#15803d] origin-left rounded-full"
                                          />
                                        </div>
                                      )}
                                    </div>
                                  </Link>
                                </td>
                                <td className="py-3.5 px-3 text-right font-mono text-sm text-[#526059] tabular-nums">
                                  {school.worksCount} ta
                                </td>
                                <td className="py-3.5 pl-3 pr-5 text-right font-mono text-sm sm:text-base font-semibold text-[#111815] tabular-nums">
                                  {formatNumber(school.points)}
                                </td>
                              </motion.tr>
                            );
                          })
                        )}
                      </motion.tbody>
                    </AnimatePresence>
                  </table>
                </div>
              </div>
            </Reveal>
          </div>
        </section>

        {/* 5. QANDAY ISHLAYDI SECTION */}
        <section id="qanday-ishlaydi" className="bg-[#eceae2] border-b border-[#e4e1d8]">
          <div className="max-w-[1200px] mx-auto px-4 sm:px-6 py-16 sm:py-24">
            <Reveal className="max-w-2xl mb-12">
              <h2
                className="font-display text-2xl sm:text-3xl lg:text-[34px] font-bold tracking-tight text-[#111815] mb-3"
                style={{ textWrap: 'balance' }}
              >
                Platforma qanday ishlaydi?
              </h2>
              <p className="text-sm sm:text-[15px] text-[#526059] leading-relaxed">
                Uchta oddiy qadamda maktabingiz ekologik faoliyatini qayd eting va tuman reytingida
                yetakchilar safiga qo‘shiling.
              </p>
            </Reveal>

            <div className="relative mb-12">
              {/* Interactive animated progress connector on desktop */}
              <svg
                className="hidden md:block absolute top-[44px] left-[16%] right-[16%] w-[68%] h-4 pointer-events-none z-0"
                viewBox="0 0 600 16"
                fill="none"
                preserveAspectRatio="none"
                aria-hidden="true"
              >
                <path
                  d="M0 8 H600"
                  stroke="#dfe6e1"
                  strokeWidth="2"
                  strokeDasharray="6 6"
                />
                <motion.path
                  d="M0 8 H600"
                  stroke="#15803d"
                  strokeWidth="2.5"
                  initial={{ pathLength: 0 }}
                  animate={{ pathLength: activeStepIndex === 0 ? 0.16 : activeStepIndex === 1 ? 0.52 : 1 }}
                  transition={{ duration: 0.55, ease: EASE_OUT_EXPO }}
                />
              </svg>

              <StaggerGroup
                stagger={0.09}
                className="relative z-10 grid grid-cols-1 md:grid-cols-3 gap-5 sm:gap-6"
              >
                {STEPS.map((step, idx) => {
                  const isActive = activeStepIndex === idx;
                  return (
                    <StaggerItem key={step.num}>
                      <SpotlightCard
                        onClick={() => setActiveStepIndex(idx)}
                        className={`relative h-full bg-white rounded-2xl border p-6 sm:p-7 flex flex-col justify-between transition-colors cursor-pointer ${
                          isActive
                            ? 'border-[#15803d]/60 shadow-[0_10px_28px_rgba(21,128,61,0.08)]'
                            : 'border-[#e4e1d8] shadow-[0_4px_14px_rgba(17,24,21,0.035)] hover:border-[#b7d3bf]'
                        }`}
                      >
                        {isActive && (
                          <motion.span
                            layoutId="active-step-indicator"
                            transition={SPRING_SNAPPY}
                            className="absolute left-6 right-6 bottom-0 h-[2.5px] rounded-t-full bg-[#15803d]"
                            aria-hidden="true"
                          />
                        )}
                        <div>
                          <div className="flex items-center justify-between gap-4 mb-6">
                            <DuotoneIconFrame size="lg">
                              <DuotoneIcon name={step.icon} className="w-7 h-7" />
                            </DuotoneIconFrame>
                            <span
                              className={`font-mono text-sm font-semibold tabular-nums transition-colors ${
                                isActive ? 'text-[#15803d]' : 'text-[#8ba092]'
                              }`}
                            >
                              {step.num}
                            </span>
                          </div>
                          <h3 className="font-display text-lg font-bold text-[#111815] mb-2.5">
                            {step.title}
                          </h3>
                          <p className="text-sm text-[#526059] leading-relaxed">{step.desc}</p>
                        </div>
                      </SpotlightCard>
                    </StaggerItem>
                  );
                })}
              </StaggerGroup>
            </div>

            {/* Scoring guide strip with bespoke duotone icons */}
            {data && data.workTypes.length > 0 && (
              <Reveal delay={0.08}>
                <div className="bg-white rounded-2xl border border-[#e4e1d8] shadow-[0_6px_20px_rgba(17,24,21,0.04)] p-6 sm:p-8">
                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-6 mb-6 border-b border-[#eceae2]">
                    <div>
                      <h3 className="font-display text-lg font-bold text-[#111815]">
                        Baholash mezonlari
                      </h3>
                      <p className="text-xs sm:text-sm text-[#526059] mt-0.5">
                        Har bir tasdiqlangan ekologik ish turi uchun beriladigan ballar
                      </p>
                    </div>
                    <motion.button
                      type="button"
                      whileHover={{ y: -1 }}
                      whileTap={{ scale: 0.98 }}
                      transition={{ duration: 0.16, ease: EASE_OUT_EXPO }}
                      onClick={onOpenCodeModal}
                      className="group inline-flex items-center gap-2 h-10 px-5 rounded-xl bg-[#15803d] hover:bg-[#166534] text-white text-sm font-medium transition-colors whitespace-nowrap self-start sm:self-auto cursor-pointer"
                    >
                      <span>Ish qo‘shishni boshlash</span>
                      <ArrowRight className="w-4 h-4 transition-transform group-hover:translate-x-0.5" />
                    </motion.button>
                  </div>

                  <StaggerGroup
                    stagger={0.05}
                    className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-4"
                  >
                    {data.workTypes.map((wt) => (
                      <StaggerItem key={wt.id}>
                        <div className="flex items-start justify-between gap-3 py-2">
                          <div className="flex items-start gap-3 min-w-0">
                            <DuotoneIconFrame size="sm">
                              <WorkTypeIcon icon={wt.icon} className="w-5 h-5" />
                            </DuotoneIconFrame>
                            <div className="min-w-0">
                              <div className="text-sm font-medium text-[#111815] leading-snug">
                                {wt.name}
                              </div>
                              <div className="font-mono text-xs font-semibold text-[#15803d] mt-1 tabular-nums">
                                +{wt.points} ball
                              </div>
                            </div>
                          </div>
                        </div>
                      </StaggerItem>
                    ))}
                  </StaggerGroup>
                </div>
              </Reveal>
            )}
          </div>
        </section>

        {/* 6. SO'NGGI ISHLAR SECTION */}
        <section id="ishlar" className="bg-[#f3f2ed] border-b border-[#e4e1d8]">
          <div className="max-w-[1200px] mx-auto px-4 sm:px-6 py-16 sm:py-24">
            <Reveal className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 mb-10">
              <div>
                <h2
                  className="font-display text-2xl sm:text-3xl lg:text-[34px] font-bold tracking-tight text-[#111815] mb-2"
                  style={{ textWrap: 'balance' }}
                >
                  So‘nggi tasdiqlangan ishlar
                </h2>
                <p className="text-sm sm:text-[15px] text-[#526059]">
                  Maktablar tomonidan amalga oshirilgan va moderatsiyadan o‘tgan ekologik tadbirlar
                </p>
              </div>
            </Reveal>

            {loading ? (
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6">
                {Array.from({ length: 6 }).map((_, idx) => (
                  <div key={idx} className="rounded-2xl border border-[#e4e1d8] bg-white overflow-hidden">
                    <div className="aspect-[4/3] bg-[#eceae2] animate-pulse" />
                    <div className="p-5 space-y-2.5">
                      <div className="w-2/3 h-4 bg-[#eceae2] rounded animate-pulse" />
                      <div className="w-full h-5 bg-[#eceae2] rounded animate-pulse" />
                    </div>
                  </div>
                ))}
              </div>
            ) : mergedRecentWorks.length === 0 ? (
              <div className="rounded-2xl border border-[#e4e1d8] bg-white shadow-[0_4px_16px_rgba(17,24,21,0.04)] py-14 px-6 text-center">
                <p className="text-sm text-[#526059]">Hozircha tasdiqlangan ishlar mavjud emas.</p>
              </div>
            ) : (
              <StaggerGroup
                stagger={0.06}
                className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6"
              >
                {mergedRecentWorks.map((work) => (
                  <StaggerItem key={work.id}>
                    <SpotlightCard
                      onClick={() => setSelectedWork(work)}
                      className="group h-full rounded-2xl border border-[#e4e1d8] bg-white shadow-[0_4px_16px_rgba(17,24,21,0.04)] hover:border-[#b7d3bf] hover:shadow-[0_14px_30px_rgba(17,24,21,0.07)] transition-all cursor-pointer flex flex-col"
                    >
                      <div className="aspect-[4/3] overflow-hidden bg-[#f7f8f7]">
                        <EcoImage
                          src={work.images[0]?.imageUrl}
                          alt={work.title}
                          fallbackTitle={work.typeName}
                          className="w-full h-full object-cover group-hover:scale-[1.04] transition-transform duration-500 ease-out"
                        />
                      </div>
                      {work.images.length > 1 && (
                        <div className="grid grid-cols-5 gap-1 p-1.5 bg-[#f7f8f7] border-t border-[#eef1ef]">
                          {work.images.slice(1, 6).map((img, idx) => (
                            <div
                              key={img.id || idx}
                              className="aspect-[4/3] rounded overflow-hidden bg-[#eef1ef]"
                            >
                              <EcoImage
                                src={img.imageUrl}
                                alt={`${work.title} ${idx + 2}`}
                                className="w-full h-full object-cover"
                              />
                            </div>
                          ))}
                        </div>
                      )}
                      <div className="p-5 flex-1 flex flex-col justify-between gap-4">
                        <div>
                          <div className="flex flex-wrap items-center gap-1.5 text-xs text-[#526059] mb-2">
                            <span className="inline-flex items-center gap-1.5 font-medium text-[#15803d]">
                              <WorkTypeIcon icon={work.typeIcon} className="w-4 h-4 shrink-0" />
                              <span>{work.typeName}</span>
                            </span>
                            <span aria-hidden="true">·</span>
                            <span>{formatUzDate(work.workDate)}</span>
                            {work.images.length > 1 && (
                              <>
                                <span aria-hidden="true">·</span>
                                <span className="font-mono tabular-nums">
                                  {work.images.length} rasm
                                </span>
                              </>
                            )}
                          </div>
                          <h3 className="font-display text-base font-bold text-[#111815] leading-snug group-hover:text-[#15803d] transition-colors line-clamp-2">
                            {work.title}
                          </h3>
                          <p className="text-xs sm:text-[13px] text-[#526059] leading-relaxed line-clamp-2 mt-2">
                            {work.description}
                          </p>
                        </div>

                        <div className="pt-3 border-t border-[#eef1ef] flex items-center justify-between gap-2 text-xs text-[#526059]">
                          <span className="font-medium text-[#111815] truncate" title={work.schoolName}>
                            {work.schoolName}
                          </span>
                          <span className="font-mono font-semibold text-[#15803d] shrink-0 tabular-nums">
                            +{work.typePoints} ball
                          </span>
                        </div>
                      </div>
                    </SpotlightCard>
                  </StaggerItem>
                ))}
              </StaggerGroup>
            )}
          </div>
        </section>

        {/* 7. BARCHA MAKTABLAR SECTION */}
        <section id="maktablar" className="bg-[#eceae2]">
          <div className="max-w-[1200px] mx-auto px-4 sm:px-6 py-16 sm:py-24">
            <Reveal className="flex flex-col md:flex-row md:items-end justify-between gap-6 mb-10">
              <div>
                <h2
                  className="font-display text-2xl sm:text-3xl lg:text-[34px] font-bold tracking-tight text-[#111815] mb-2"
                  style={{ textWrap: 'balance' }}
                >
                  Barcha maktablar
                </h2>
                <p className="text-sm sm:text-[15px] text-[#526059]">
                  Har bir maktabning ekologik natijalari va tasdiqlangan ishlari galereyasini ko‘ring
                </p>
              </div>

              <div className="relative w-full md:w-80">
                <Search className="w-4 h-4 text-[#6d7c74] absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                <input
                  type="search"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder="Maktab nomi yoki raqami..."
                  aria-label="Maktablarni qidirish"
                  className="w-full h-11 pl-10 pr-4 rounded-xl border border-[#d6ded8] bg-white text-sm text-[#111815] placeholder:text-[#86948c] focus:outline-none focus:border-[#15803d] focus:ring-2 focus:ring-[#15803d]/15 transition-colors"
                />
              </div>
            </Reveal>

            {loading ? (
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-5">
                {Array.from({ length: 6 }).map((_, idx) => (
                  <div
                    key={idx}
                    className="h-36 rounded-2xl border border-[#e4e9e5] bg-white animate-pulse"
                  />
                ))}
              </div>
            ) : filteredSchools.length === 0 ? (
              <div className="rounded-2xl border border-[#e4e9e5] bg-white py-12 px-6 text-center">
                <p className="text-sm text-[#526059]">
                  “{searchQuery}” so‘rovi bo‘yicha maktab topilmadi.
                </p>
              </div>
            ) : (
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-5">
                {filteredSchools.map((school) => (
                  <motion.div
                    key={school.id}
                    layout
                    initial={{ opacity: 0, y: 12 }}
                    animate={{ opacity: 1, y: 0 }}
                    transition={{ duration: 0.3, ease: EASE_OUT_EXPO }}
                  >
                    <SpotlightCard className="h-full bg-white rounded-2xl border border-[#e4e1d8] shadow-[0_4px_16px_rgba(17,24,21,0.04)] hover:border-[#15803d]/50 hover:shadow-[0_12px_28px_rgba(17,24,21,0.07)] transition-all">
                      <Link
                        to={`/maktab/${school.id}`}
                        className="group h-full p-5 sm:p-6 flex flex-col justify-between gap-5"
                      >
                        <div className="flex items-start gap-3.5">
                          <SchoolEmblem
                            number={school.number}
                            name={school.name}
                            logoUrl={school.logoUrl}
                            size="md"
                          />
                          <div className="min-w-0 flex-1">
                            <div className="flex items-start justify-between gap-2">
                              <h3 className="font-display text-[15px] font-bold text-[#111815] group-hover:text-[#15803d] transition-colors leading-snug">
                                {school.name}
                              </h3>
                              <ArrowUpRight className="w-4 h-4 text-[#86948c] group-hover:text-[#15803d] group-hover:translate-x-0.5 group-hover:-translate-y-0.5 shrink-0 mt-0.5 transition-all" />
                            </div>
                            <p className="text-xs text-[#526059] mt-1 line-clamp-1">
                              {school.address}
                            </p>
                          </div>
                        </div>

                        <div className="pt-4 border-t border-[#eef1ef] flex items-center justify-between text-xs text-[#526059]">
                          <span className="inline-flex items-center gap-2 tabular-nums">
                            {school.rank <= 3 ? (
                              <RankMedal rank={school.rank} />
                            ) : (
                              <span>{school.rank}-o‘rin</span>
                            )}
                            <span aria-hidden="true">·</span>
                            <span>{school.worksCount} ta ish</span>
                          </span>
                          <span className="font-mono text-sm font-semibold text-[#111815] tabular-nums">
                            {formatNumber(school.points)} ball
                          </span>
                        </div>
                      </Link>
                    </SpotlightCard>
                  </motion.div>
                ))}
              </div>
            )}
          </div>
        </section>
      </main>

      {/* 8. FOOTER */}
      <footer className="bg-white border-t border-[#e4e1d8]">
        <div className="max-w-[1200px] mx-auto px-4 sm:px-6 py-12 sm:py-16">
          <div className="grid grid-cols-1 md:grid-cols-12 gap-10 pb-10 border-b border-[#e4e9e5]">
            <div className="md:col-span-5">
              <div className="inline-flex items-center gap-2 font-display text-lg font-bold text-[#111815] mb-2.5">
                <DuotoneIcon name="leaf" className="w-5 h-5" />
                <span>{SITE_CONFIG.siteName}</span>
              </div>
              <p className="text-sm text-[#526059] leading-relaxed max-w-sm">
                {SITE_CONFIG.administrationName} tomonidan maktablarning ekologik tashabbuslarini
                qo‘llab-quvvatlash va ochiq baholash loyihasi.
              </p>
            </div>

            <div className="md:col-span-4 space-y-2.5 text-sm text-[#526059]">
              <div className="font-semibold text-[#111815] mb-3">Aloqa ma’lumotlari</div>
              <div className="flex items-start gap-2.5">
                <MapPin className="w-4 h-4 text-[#15803d] mt-0.5 shrink-0" />
                <span>{SITE_CONFIG.contactAddress}</span>
              </div>
              <div className="flex items-center gap-2.5">
                <Phone className="w-4 h-4 text-[#15803d] shrink-0" />
                <span className="font-mono text-xs sm:text-sm">{SITE_CONFIG.contactPhone}</span>
              </div>
              <div className="flex items-center gap-2.5">
                <Mail className="w-4 h-4 text-[#15803d] shrink-0" />
                <a
                  href={`mailto:${SITE_CONFIG.contactEmail}`}
                  className="hover:text-[#111815] transition-colors"
                >
                  {SITE_CONFIG.contactEmail}
                </a>
              </div>
            </div>

            <div className="md:col-span-3 space-y-2.5 text-sm">
              <div className="font-semibold text-[#111815] mb-3">Bo‘limlar</div>
              <div className="flex flex-col space-y-2 text-[#526059]">
                <a href="#reyting" className="hover:text-[#111815] transition-colors">
                  TOP-10 reyting
                </a>
                <a href="#ishlar" className="hover:text-[#111815] transition-colors">
                  So‘nggi ishlar
                </a>
                <a href="#maktablar" className="hover:text-[#111815] transition-colors">
                  Barcha maktablar
                </a>
                <button
                  type="button"
                  onClick={onOpenCodeModal}
                  className="text-left hover:text-[#111815] transition-colors cursor-pointer"
                >
                  Maktab kabineti
                </button>
              </div>
            </div>
          </div>

          <div className="pt-6 flex flex-col sm:flex-row items-center justify-between gap-3 text-xs text-[#6d7c74]">
            <span>
              © {new Date().getFullYear()} {SITE_CONFIG.siteName} · {SITE_CONFIG.districtName}
            </span>
            <span>Barcha ekologik natijalar ochiq ma’lumotlar asosida shakllantiriladi</span>
          </div>
        </div>
      </footer>

      <WorkDetailModal work={selectedWork} onClose={() => setSelectedWork(null)} />
    </div>
  );
}
