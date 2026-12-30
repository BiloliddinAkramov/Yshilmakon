import { useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { ArrowLeft, MapPin } from 'lucide-react';
import { apiRequest, formatNumber, formatUzDate } from '../lib/api.ts';
import type { EcoWork, SchoolPublicDetailResponse } from '../types/index.ts';
import {
  DuotoneIcon,
  DuotoneIconFrame,
  RankMedal,
} from '../components/DuotoneIcons.tsx';
import { EcoImage } from '../components/EcoImage.tsx';
import {
  Reveal,
  StaggerGroup,
  StaggerItem,
  TactileCard,
} from '../components/MotionPrimitives.tsx';
import { Navbar } from '../components/Navbar.tsx';
import { SchoolEmblem } from '../components/SchoolEmblem.tsx';
import { WorkDetailModal } from '../components/WorkDetailModal.tsx';
import { WorkTypeIcon } from '../components/WorkTypeIcon.tsx';

interface SchoolDetailPageProps {
  onOpenCodeModal: () => void;
}

export function SchoolDetailPage({ onOpenCodeModal }: SchoolDetailPageProps) {
  const { id } = useParams<{ id: string }>();
  const [data, setData] = useState<SchoolPublicDetailResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [selectedWork, setSelectedWork] = useState<EcoWork | null>(null);

  useEffect(() => {
    if (!id) return;
    let active = true;
    setLoading(true);
    apiRequest<SchoolPublicDetailResponse>(`/api/public/schools/${id}`)
      .then((res) => {
        if (!active) return;
        setData(res);
        setError(null);
      })
      .catch((err) => {
        if (!active) return;
        setError(err instanceof Error ? err.message : 'Maktab topilmadi.');
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [id]);

  return (
    <div className="min-h-screen flex flex-col bg-[#f3f2ed] text-[#111815]">
      <Navbar onStartClick={onOpenCodeModal} />

      <main className="flex-1 max-w-[1200px] w-full mx-auto px-4 sm:px-6 py-10 sm:py-14">
        <Link
          to="/"
          className="group inline-flex items-center gap-2 text-sm font-medium text-[#526059] hover:text-[#111815] transition-colors mb-8"
        >
          <ArrowLeft className="w-4 h-4 transition-transform group-hover:-translate-x-0.5" />
          <span>Bosh sahifaga qaytish</span>
        </Link>

        {loading ? (
          <div className="space-y-6">
            <div className="h-44 rounded-2xl bg-[#f3f5f4] animate-pulse" />
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-6">
              <div className="h-64 rounded-2xl bg-[#f3f5f4] animate-pulse" />
              <div className="h-64 rounded-2xl bg-[#f3f5f4] animate-pulse" />
              <div className="h-64 rounded-2xl bg-[#f3f5f4] animate-pulse" />
            </div>
          </div>
        ) : error || !data ? (
          <div className="rounded-2xl border border-[#e4e9e5] bg-[#f7f8f7] p-10 text-center">
            <h1 className="font-display text-xl font-bold text-[#111815] mb-2">
              {error || 'Maktab topilmadi'}
            </h1>
            <p className="text-sm text-[#526059] mb-6">
              Ushbu maktab sahifasi mavjud emas yoki vaqtincha faol emas.
            </p>
            <Link
              to="/"
              className="inline-flex items-center justify-center h-10 px-5 rounded-xl bg-[#15803d] text-white text-sm font-medium"
            >
              Asosiy sahifaga o‘tish
            </Link>
          </div>
        ) : (
          <>
            {/* School Profile Header */}
            <Reveal>
              <section className="rounded-2xl border border-[#e4e1d8] bg-white shadow-[0_6px_22px_rgba(17,24,21,0.045)] p-6 sm:p-8 mb-12">
                <div className="flex flex-col md:flex-row md:items-center justify-between gap-6 pb-7 border-b border-[#dfe6e1]">
                  <div className="flex items-start sm:items-center gap-4">
                    <SchoolEmblem
                      number={data.school.number}
                      name={data.school.name}
                      logoUrl={data.school.logoUrl}
                      size="lg"
                    />
                    <div>
                      <h1 className="font-display text-2xl sm:text-3xl font-bold tracking-tight text-[#111815]">
                        {data.school.name}
                      </h1>
                      <div className="flex items-center gap-1.5 text-sm text-[#526059] mt-1.5">
                        <MapPin className="w-4 h-4 text-[#15803d] shrink-0" />
                        <span>{data.school.address}</span>
                      </div>
                    </div>
                  </div>
                </div>

                <div className="grid grid-cols-2 lg:grid-cols-4 gap-6 pt-7">
                  <div className="flex items-start gap-3">
                    <DuotoneIconFrame size="sm">
                      <DuotoneIcon name="leaf" className="w-5 h-5" />
                    </DuotoneIconFrame>
                    <div>
                      <div className="text-xs text-[#526059] mb-0.5">Umumiy ball</div>
                      <div className="font-mono text-2xl sm:text-3xl font-semibold text-[#15803d] tabular-nums">
                        {formatNumber(data.summary.overallPoints)}
                      </div>
                    </div>
                  </div>

                  <div className="flex items-start gap-3">
                    <DuotoneIconFrame size="sm">
                      <DuotoneIcon name="trophy" className="w-5 h-5" />
                    </DuotoneIconFrame>
                    <div>
                      <div className="text-xs text-[#526059] mb-0.5">Umumiy o‘rni</div>
                      <div className="flex items-center gap-2 mt-0.5">
                        {data.summary.overallRank <= 3 ? (
                          <RankMedal rank={data.summary.overallRank} />
                        ) : (
                          <span className="font-mono text-2xl sm:text-3xl font-semibold text-[#111815] tabular-nums">
                            #{data.summary.overallRank}
                          </span>
                        )}
                        <span className="text-xs font-mono text-[#526059] tabular-nums">
                          / {data.summary.totalSchoolsCount}
                        </span>
                      </div>
                    </div>
                  </div>

                  <div className="flex items-start gap-3">
                    <DuotoneIconFrame size="sm">
                      <DuotoneIcon name="calendar" className="w-5 h-5" />
                    </DuotoneIconFrame>
                    <div>
                      <div className="text-xs text-[#526059] mb-0.5">
                        Oylik ({data.summary.monthLabel})
                      </div>
                      <div className="font-mono text-2xl sm:text-3xl font-semibold text-[#111815] tabular-nums">
                        {formatNumber(data.summary.monthlyPoints)}
                      </div>
                    </div>
                  </div>

                  <div className="flex items-start gap-3">
                    <DuotoneIconFrame size="sm">
                      <DuotoneIcon name="verified-works" className="w-5 h-5" />
                    </DuotoneIconFrame>
                    <div>
                      <div className="text-xs text-[#526059] mb-0.5">Tasdiqlangan ishlar</div>
                      <div className="font-mono text-2xl sm:text-3xl font-semibold text-[#111815] tabular-nums">
                        {data.summary.approvedWorksCount} ta
                      </div>
                    </div>
                  </div>
                </div>
              </section>
            </Reveal>

            {/* Approved Works Gallery */}
            <section>
              <Reveal className="mb-8">
                <h2 className="font-display text-2xl font-bold tracking-tight text-[#111815]">
                  Tasdiqlangan ishlar galereyasi
                </h2>
                <p className="text-sm text-[#526059] mt-1">
                  Batafsil ma’lumot va barcha fotolarni ko‘rish uchun istalgan ish ustiga bosing
                </p>
              </Reveal>

              {data.works.length === 0 ? (
                <div className="rounded-2xl border border-[#e4e1d8] bg-white shadow-[0_4px_16px_rgba(17,24,21,0.04)] py-14 px-6 text-center text-sm text-[#526059]">
                  Ushbu maktabda hozircha tasdiqlangan ekologik ishlar mavjud emas.
                </div>
              ) : (
                <StaggerGroup
                  stagger={0.06}
                  className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6"
                >
                  {data.works.map((work) => (
                    <StaggerItem key={work.id}>
                      <TactileCard
                        onClick={() => setSelectedWork(work)}
                        className="group h-full rounded-2xl border border-[#e4e9e5] bg-white overflow-hidden hover:border-[#b7d3bf] hover:shadow-[0_12px_28px_rgba(17,24,21,0.06)] transition-all cursor-pointer flex flex-col"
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
                            </div>
                            <h3 className="font-display text-base font-bold text-[#111815] leading-snug group-hover:text-[#15803d] transition-colors line-clamp-2">
                              {work.title}
                            </h3>
                            <p className="text-xs sm:text-[13px] text-[#526059] leading-relaxed line-clamp-2 mt-2">
                              {work.description}
                            </p>
                          </div>
                          <div className="pt-3 border-t border-[#eef1ef] flex items-center justify-between text-xs text-[#526059]">
                            <span>{work.images.length} ta rasm</span>
                            <span className="font-mono font-semibold text-[#15803d] tabular-nums">
                              +{work.typePoints} ball
                            </span>
                          </div>
                        </div>
                      </TactileCard>
                    </StaggerItem>
                  ))}
                </StaggerGroup>
              )}
            </section>
          </>
        )}
      </main>

      <WorkDetailModal work={selectedWork} onClose={() => setSelectedWork(null)} />
    </div>
  );
}
