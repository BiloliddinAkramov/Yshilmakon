import { type ChangeEvent, type FormEvent, useCallback, useEffect, useMemo, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { AnimatePresence, motion } from 'motion/react';
import {
  AlertCircle,
  ArrowLeft,
  CheckCircle2,
  Clock,
  LogOut,
  Pencil,
  Plus,
  Trash2,
  X,
  XCircle,
} from 'lucide-react';
import {
  ApiError,
  apiRequest,
  formatNumber,
  formatUzDate,
  setSchoolMemoryToken,
} from '../lib/api.ts';
import type { EcoWork, SchoolCabinetResponse } from '../types/index.ts';
import {
  DuotoneIcon,
  DuotoneIconFrame,
  RankMedal,
} from '../components/DuotoneIcons.tsx';
import { EcoImage } from '../components/EcoImage.tsx';
import {
  EASE_OUT_EXPO,
  Reveal,
  SlidingTabs,
} from '../components/MotionPrimitives.tsx';
import { SchoolEmblem } from '../components/SchoolEmblem.tsx';
import { ThemeToggle } from '../components/ThemeToggle.tsx';
import { WorkDetailModal } from '../components/WorkDetailModal.tsx';
import { WorkTypeIcon } from '../components/WorkTypeIcon.tsx';

interface SchoolCabinetPageProps {
  onOpenCodeModal: () => void;
}

const MAX_FILE_BYTES = 5 * 1024 * 1024;
const ALLOWED_MIME = new Set(['image/jpeg', 'image/png', 'image/webp']);

const CABINET_STATUS_OPTIONS = [
  { value: 'all' as const, label: 'Barchasi' },
  { value: 'pending' as const, label: 'Kutilmoqda' },
  { value: 'approved' as const, label: 'Tasdiqlandi' },
  { value: 'rejected' as const, label: 'Rad etildi' },
];

function todayIso(): string {
  return new Date().toISOString().slice(0, 10);
}

export function SchoolCabinetPage({ onOpenCodeModal }: SchoolCabinetPageProps) {
  const navigate = useNavigate();
  const [data, setData] = useState<SchoolCabinetResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [unauthorized, setUnauthorized] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [statusFilter, setStatusFilter] = useState<'all' | 'pending' | 'approved' | 'rejected'>(
    'all',
  );

  // Form state (create or edit pending work)
  const [showForm, setShowForm] = useState(false);
  const [editingWork, setEditingWork] = useState<EcoWork | null>(null);
  const [typeId, setTypeId] = useState<string>('');
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [workDate, setWorkDate] = useState(todayIso());
  const [quantity, setQuantity] = useState('');
  const [files, setFiles] = useState<File[]>([]);
  const [previews, setPreviews] = useState<string[]>([]);
  const [formError, setFormError] = useState<string | null>(null);
  const [formSuccess, setFormSuccess] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  const [deletingId, setDeletingId] = useState<number | null>(null);
  const [confirmDeleteId, setConfirmDeleteId] = useState<number | null>(null);
  const [previewWork, setPreviewWork] = useState<EcoWork | null>(null);

  const fetchCabinet = useCallback(async () => {
    setLoading(true);
    try {
      const res = await apiRequest<SchoolCabinetResponse>('/api/school/me', {
        authMode: 'school',
      });
      setData(res);
      setUnauthorized(false);
      setError(null);
      if (res.workTypes.length > 0 && !typeId) {
        setTypeId(String(res.workTypes[0].id));
      }
    } catch (err) {
      if (err instanceof ApiError && (err.status === 401 || err.status === 403)) {
        setUnauthorized(true);
        setError(err.message);
      } else {
        setError(err instanceof Error ? err.message : 'Kabinetni yuklashda xatolik yuz berdi.');
      }
    } finally {
      setLoading(false);
    }
  }, [typeId]);

  useEffect(() => {
    fetchCabinet();
  }, [fetchCabinet]);

  useEffect(() => {
    const urls = files.map((f) => URL.createObjectURL(f));
    setPreviews(urls);
    return () => {
      urls.forEach((u) => URL.revokeObjectURL(u));
    };
  }, [files]);

  const selectedWorkType = useMemo(() => {
    return data?.workTypes.find((wt) => String(wt.id) === typeId) ?? null;
  }, [data, typeId]);

  const filteredWorks = useMemo(() => {
    if (!data) return [];
    if (statusFilter === 'all') return data.works;
    return data.works.filter((w) => w.status === statusFilter);
  }, [data, statusFilter]);

  function openCreateForm() {
    setEditingWork(null);
    setTypeId(data?.workTypes[0] ? String(data.workTypes[0].id) : '');
    setTitle('');
    setDescription('');
    setWorkDate(todayIso());
    setQuantity('');
    setFiles([]);
    setFormError(null);
    setFormSuccess(null);
    setShowForm(true);
  }

  function openEditForm(work: EcoWork) {
    setEditingWork(work);
    setTypeId(String(work.typeId));
    setTitle(work.title);
    setDescription(work.description);
    setWorkDate(work.workDate);
    setQuantity(work.quantity > 0 ? String(work.quantity) : '');
    setFiles([]);
    setFormError(null);
    setFormSuccess(null);
    setShowForm(true);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }

  function handleFileChange(e: ChangeEvent<HTMLInputElement>) {
    setFormError(null);
    const chosen = Array.from(e.target.files || []);
    if (chosen.length === 0) return;

    const combined = [...files, ...chosen].slice(0, 6);
    for (const f of combined) {
      if (!ALLOWED_MIME.has(f.type)) {
        setFormError('Faqat JPG, PNG yoki WebP formatidagi rasmlar qabul qilinadi.');
        return;
      }
      if (f.size > MAX_FILE_BYTES) {
        setFormError(`“${f.name}” hajmi 5 MB dan katta. Kichikroq rasm yuklang.`);
        return;
      }
    }
    setFiles(combined);
    e.target.value = '';
  }

  function removeFile(index: number) {
    setFiles((prev) => prev.filter((_, idx) => idx !== index));
  }

  async function handleSubmitWork(e: FormEvent) {
    e.preventDefault();
    setFormError(null);
    setFormSuccess(null);

    if (!typeId) {
      setFormError('Ish turini tanlang.');
      return;
    }
    if (title.trim().length < 4) {
      setFormError('Sarlavha kamida 4 ta belgidan iborat bo‘lishi kerak.');
      return;
    }
    if (description.trim().length < 10) {
      setFormError('Tavsif kamida 10 ta belgidan iborat bo‘lishi kerak.');
      return;
    }
    if (!editingWork && files.length < 1) {
      setFormError('Kamida 1 ta foto dalil yuklash shart (ko‘pi bilan 6 ta).');
      return;
    }

    const fd = new FormData();
    fd.append('typeId', typeId);
    fd.append('title', title.trim());
    fd.append('description', description.trim());
    fd.append('workDate', workDate);
    fd.append('quantity', quantity.trim() ? quantity.trim() : '0');
    files.forEach((f) => fd.append('images', f));

    setSubmitting(true);
    try {
      if (editingWork) {
        await apiRequest(`/api/school/works/${editingWork.id}`, {
          method: 'PUT',
          authMode: 'school',
          body: fd,
        });
        setFormSuccess('Ish muvaffaqiyatli yangilandi.');
      } else {
        await apiRequest('/api/school/works', {
          method: 'POST',
          authMode: 'school',
          body: fd,
        });
        setFormSuccess('Yangi ekologik ish moderatsiyaga yuborildi.');
      }
      setShowForm(false);
      setEditingWork(null);
      setFiles([]);
      await fetchCabinet();
    } catch (err) {
      setFormError(err instanceof Error ? err.message : 'Saqlashda xatolik yuz berdi.');
    } finally {
      setSubmitting(false);
    }
  }

  async function handleDeleteWork(workId: number) {
    setDeletingId(workId);
    try {
      await apiRequest(`/api/school/works/${workId}`, {
        method: 'DELETE',
        authMode: 'school',
      });
      setConfirmDeleteId(null);
      await fetchCabinet();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'O‘chirishda xatolik yuz berdi.');
    } finally {
      setDeletingId(null);
    }
  }

  async function handleLogout() {
    try {
      await apiRequest('/api/school/logout', { method: 'POST', authMode: 'school' });
    } catch {
      // ignore
    }
    setSchoolMemoryToken(null);
    navigate('/');
  }

  function renderStatus(status: string) {
    if (status === 'approved') {
      return (
        <span className="inline-flex items-center gap-1.5 text-xs font-medium text-[#15803d]">
          <CheckCircle2 className="w-3.5 h-3.5" />
          <span>Tasdiqlandi</span>
        </span>
      );
    }
    if (status === 'rejected') {
      return (
        <span className="inline-flex items-center gap-1.5 text-xs font-medium text-[#b91c1c]">
          <XCircle className="w-3.5 h-3.5" />
          <span>Rad etildi</span>
        </span>
      );
    }
    return (
      <span className="inline-flex items-center gap-1.5 text-xs font-medium text-[#b45309]">
        <Clock className="w-3.5 h-3.5" />
        <span>Kutilmoqda</span>
      </span>
    );
  }

  if (loading && !data) {
    return (
      <div className="min-h-screen bg-[#f7f8f7] flex items-center justify-center p-6">
        <div className="text-sm text-[#526059]">Maktab kabineti yuklanmoqda...</div>
      </div>
    );
  }

  if (unauthorized || !data) {
    return (
      <div className="min-h-screen bg-[#f7f8f7] flex items-center justify-center p-4">
        <motion.div
          initial={{ opacity: 0, y: 14 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.35, ease: EASE_OUT_EXPO }}
          className="w-full max-w-md bg-white rounded-2xl border border-[#e4e9e5] p-8 text-center"
        >
          <div className="flex justify-center mb-4">
            <DuotoneIconFrame size="lg">
              {error ? (
                <AlertCircle className="w-6 h-6 text-[#15803d]" />
              ) : (
                <DuotoneIcon name="step-code" className="w-7 h-7" />
              )}
            </DuotoneIconFrame>
          </div>
          <h1 className="font-display text-xl font-bold text-[#111815] mb-2">
            Maktab kabinetiga kirish
          </h1>
          <p className="text-sm text-[#526059] mb-6 leading-relaxed">
            {error || 'Kabinetdan foydalanish uchun maktabingiz tasdiqlash kodini kiriting.'}
          </p>
          <div className="flex flex-col sm:flex-row items-center justify-center gap-3">
            <button
              type="button"
              onClick={onOpenCodeModal}
              className="w-full sm:w-auto h-11 px-6 rounded-xl bg-[#15803d] hover:bg-[#166534] text-white text-sm font-medium transition-colors cursor-pointer"
            >
              Kod kiritish
            </button>
            <Link
              to="/"
              className="w-full sm:w-auto h-11 px-5 rounded-xl border border-[#dce3de] hover:border-[#111815] text-sm font-medium text-[#111815] inline-flex items-center justify-center"
            >
              Bosh sahifa
            </Link>
          </div>
        </motion.div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-[#f7f8f7] text-[#111815]">
      {/* Top Bar */}
      <header className="sticky top-0 z-30 bg-white/95 backdrop-blur-md border-b border-[#e4e9e5]">
        <div className="max-w-[1200px] mx-auto px-4 sm:px-6 h-16 flex items-center justify-between gap-4">
          <div className="flex items-center gap-3 min-w-0">
            <SchoolEmblem
              number={data.school.number}
              name={data.school.name}
              logoUrl={data.school.logoUrl}
              size="sm"
            />
            <div className="min-w-0">
              <div className="font-display text-sm sm:text-base font-bold text-[#111815] truncate">
                {data.school.name}
              </div>
              <div className="text-xs text-[#526059] truncate">Maktab kabineti</div>
            </div>
          </div>

          <div className="flex items-center gap-2 sm:gap-3 shrink-0">
            <ThemeToggle className="w-9 h-9" />
            <Link
              to="/"
              className="inline-flex items-center gap-1.5 h-9 px-3 rounded-lg text-sm font-medium text-[#526059] hover:text-[#111815] hover:bg-[#f7f8f7] transition-colors whitespace-nowrap"
            >
              <ArrowLeft className="w-4 h-4" />
              <span className="hidden sm:inline">Bosh sahifa</span>
            </Link>
            <button
              type="button"
              onClick={handleLogout}
              className="inline-flex items-center gap-1.5 h-9 px-3.5 rounded-lg border border-[#dce3de] hover:border-[#111815] text-sm font-medium text-[#111815] transition-colors whitespace-nowrap cursor-pointer"
            >
              <LogOut className="w-4 h-4" />
              <span>Chiqish</span>
            </button>
          </div>
        </div>
      </header>

      <main className="max-w-[1200px] mx-auto px-4 sm:px-6 py-8 sm:py-10 space-y-8">
        {/* School Summary Band */}
        <Reveal>
          <section className="bg-white rounded-2xl border border-[#e4e9e5] p-6 sm:p-7">
            <div className="flex flex-col md:flex-row md:items-center justify-between gap-5 pb-6 border-b border-[#eef1ef]">
              <div>
                <h1 className="font-display text-2xl font-bold tracking-tight text-[#111815]">
                  Ekologik faoliyat boshqaruvi
                </h1>
                <p className="text-sm text-[#526059] mt-1">
                  Yangi ekologik ishlarni yuklang va moderatsiya holatini kuzating
                </p>
              </div>
              <motion.button
                type="button"
                whileHover={{ y: -1 }}
                whileTap={{ scale: 0.98 }}
                transition={{ duration: 0.16, ease: EASE_OUT_EXPO }}
                onClick={openCreateForm}
                className="inline-flex items-center justify-center gap-2 h-11 px-5 rounded-xl bg-[#15803d] hover:bg-[#166534] text-white text-sm font-medium transition-colors whitespace-nowrap self-start md:self-auto cursor-pointer shadow-[0_4px_12px_rgba(21,128,61,0.16)]"
              >
                <Plus className="w-4 h-4" />
                <span>Yangi ish qo‘shish</span>
              </motion.button>
            </div>

            <div className="grid grid-cols-2 lg:grid-cols-4 gap-6 pt-6">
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
                    {formatNumber(data.summary.monthlyPoints)}{' '}
                    <span className="text-xs font-normal text-[#526059]">
                      (#{data.summary.monthlyRank})
                    </span>
                  </div>
                </div>
              </div>

              <div className="flex items-start gap-3">
                <DuotoneIconFrame size="sm">
                  <DuotoneIcon name="verified-works" className="w-5 h-5" />
                </DuotoneIconFrame>
                <div>
                  <div className="text-xs text-[#526059] mb-0.5">Ishlar holati</div>
                  <div className="text-xs sm:text-sm font-medium text-[#111815] mt-1.5 space-x-1.5 tabular-nums">
                    <span className="text-[#15803d]">{data.summary.counts.approved} tasdiq</span>
                    <span className="text-[#cbd5ce]">·</span>
                    <span className="text-[#b45309]">{data.summary.counts.pending} kutish</span>
                    <span className="text-[#cbd5ce]">·</span>
                    <span className="text-[#b91c1c]">{data.summary.counts.rejected} rad</span>
                  </div>
                </div>
              </div>
            </div>
          </section>
        </Reveal>

        <AnimatePresence>
          {formSuccess && (
            <motion.div
              initial={{ opacity: 0, y: -8 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -8 }}
              transition={{ duration: 0.2, ease: EASE_OUT_EXPO }}
              className="rounded-xl border border-[#bbf7d0] bg-[#f0fdf4] px-4 py-3 text-sm text-[#15803d] flex items-center justify-between gap-3"
            >
              <span>{formSuccess}</span>
              <button
                type="button"
                onClick={() => setFormSuccess(null)}
                className="text-[#15803d] hover:opacity-75 cursor-pointer"
                aria-label="Yopish"
              >
                <X className="w-4 h-4" />
              </button>
            </motion.div>
          )}
        </AnimatePresence>

        {/* Create / Edit Work Form */}
        <AnimatePresence>
          {showForm && (
            <motion.section
              initial={{ opacity: 0, y: -12 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -12 }}
              transition={{ duration: 0.28, ease: EASE_OUT_EXPO }}
              className="bg-white rounded-2xl border border-[#e4e9e5] p-6 sm:p-8"
            >
              <div className="flex items-center justify-between gap-4 pb-5 mb-6 border-b border-[#eef1ef]">
                <div className="flex items-center gap-3.5">
                  <DuotoneIconFrame size="md">
                    <DuotoneIcon name="step-upload" className="w-6 h-6" />
                  </DuotoneIconFrame>
                  <div>
                    <h2 className="font-display text-xl font-bold text-[#111815]">
                      {editingWork
                        ? 'Kutilayotgan ishni tahrirlash'
                        : 'Yangi ekologik ish qo‘shish'}
                    </h2>
                    <p className="text-xs text-[#526059] mt-0.5">
                      Ish administrator tekshiruvidan o‘tgach, reytingga ball sifatida qo‘shiladi
                    </p>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => {
                    setShowForm(false);
                    setEditingWork(null);
                  }}
                  className="p-2 rounded-lg text-[#526059] hover:bg-[#f7f8f7] cursor-pointer"
                  aria-label="Yopish"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>

              <form onSubmit={handleSubmitWork} className="space-y-5">
                <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
                  <div>
                    <label
                      htmlFor="work-type"
                      className="block text-xs font-medium text-[#111815] mb-1.5"
                    >
                      Ish turi
                    </label>
                    <select
                      id="work-type"
                      value={typeId}
                      onChange={(e) => setTypeId(e.target.value)}
                      className="w-full h-11 px-3.5 rounded-xl border border-[#d6ded8] bg-white text-sm text-[#111815] focus:outline-none focus:border-[#15803d] focus:ring-2 focus:ring-[#15803d]/15"
                    >
                      {data.workTypes.map((wt) => (
                        <option key={wt.id} value={wt.id}>
                          {wt.name} (+{wt.points} ball)
                        </option>
                      ))}
                    </select>
                  </div>

                  <div>
                    <label
                      htmlFor="work-date"
                      className="block text-xs font-medium text-[#111815] mb-1.5"
                    >
                      Bajarilgan sana
                    </label>
                    <input
                      id="work-date"
                      type="date"
                      value={workDate}
                      onChange={(e) => setWorkDate(e.target.value)}
                      required
                      className="w-full h-11 px-3.5 rounded-xl border border-[#d6ded8] bg-white text-sm font-mono text-[#111815] focus:outline-none focus:border-[#15803d] focus:ring-2 focus:ring-[#15803d]/15"
                    />
                  </div>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
                  <div
                    className={
                      selectedWorkType?.metricKind === 'general' ? 'md:col-span-3' : 'md:col-span-2'
                    }
                  >
                    <label
                      htmlFor="work-title"
                      className="block text-xs font-medium text-[#111815] mb-1.5"
                    >
                      Ish sarlavhasi
                    </label>
                    <input
                      id="work-title"
                      type="text"
                      value={title}
                      onChange={(e) => setTitle(e.target.value)}
                      placeholder="Masalan: Maktab bog‘iga 40 tup archa ko‘chati ekildi"
                      required
                      className="w-full h-11 px-3.5 rounded-xl border border-[#d6ded8] bg-white text-sm text-[#111815] placeholder:text-[#86948c] focus:outline-none focus:border-[#15803d] focus:ring-2 focus:ring-[#15803d]/15"
                    />
                  </div>

                  {selectedWorkType && selectedWorkType.metricKind !== 'general' && (
                    <div>
                      <label
                        htmlFor="work-qty"
                        className="block text-xs font-medium text-[#111815] mb-1.5"
                      >
                        {selectedWorkType.metricKind === 'trees'
                          ? 'Ekilgan daraxtlar soni (tup)'
                          : 'Yig‘ilgan makulatura (kg)'}
                      </label>
                      <input
                        id="work-qty"
                        type="number"
                        min={0}
                        max={100000}
                        value={quantity}
                        onChange={(e) => setQuantity(e.target.value)}
                        placeholder={
                          selectedWorkType.metricKind === 'trees' ? 'Masalan: 40' : 'Masalan: 150'
                        }
                        className="w-full h-11 px-3.5 rounded-xl border border-[#d6ded8] bg-white text-sm font-mono text-[#111815] placeholder:text-[#86948c] focus:outline-none focus:border-[#15803d] focus:ring-2 focus:ring-[#15803d]/15"
                      />
                    </div>
                  )}
                </div>

                <div>
                  <label
                    htmlFor="work-desc"
                    className="block text-xs font-medium text-[#111815] mb-1.5"
                  >
                    Batafsil tavsif
                  </label>
                  <textarea
                    id="work-desc"
                    rows={4}
                    value={description}
                    onChange={(e) => setDescription(e.target.value)}
                    placeholder="Tadbir qanday o‘tdi, nechta o‘quvchi qatnashdi va qanday natija olindi?"
                    required
                    className="w-full p-3.5 rounded-xl border border-[#d6ded8] bg-white text-sm text-[#111815] placeholder:text-[#86948c] focus:outline-none focus:border-[#15803d] focus:ring-2 focus:ring-[#15803d]/15"
                  />
                </div>

                <div>
                  <div className="flex items-center justify-between mb-1.5">
                    <label className="text-xs font-medium text-[#111815]">
                      Rasmlar yuklash (1–6 ta · JPG, PNG, WebP · maks. 5 MB)
                    </label>
                    <span className="text-xs font-mono text-[#526059]">{files.length}/6</span>
                  </div>

                  {editingWork && files.length === 0 && (
                    <p className="text-xs text-[#526059] mb-2">
                      Agar yangi rasm tanlamasangiz, mavjud {editingWork.images.length} ta rasm
                      saqlanib qoladi.
                    </p>
                  )}

                  <label className="flex flex-col items-center justify-center border border-dashed border-[#c7d3cb] hover:border-[#15803d] rounded-xl p-6 bg-[#fafbfa] cursor-pointer transition-colors">
                    <DuotoneIcon name="step-upload" className="w-7 h-7 mb-2" />
                    <span className="text-sm font-medium text-[#111815]">Rasmlarni tanlang</span>
                    <span className="text-xs text-[#526059] mt-0.5">
                      JPG, PNG yoki WebP · har biri 5 MB gacha
                    </span>
                    <input
                      type="file"
                      accept="image/jpeg,image/png,image/webp"
                      multiple
                      onChange={handleFileChange}
                      className="hidden"
                    />
                  </label>

                  {previews.length > 0 && (
                    <div className="grid grid-cols-3 sm:grid-cols-6 gap-3 mt-4">
                      {previews.map((url, idx) => (
                        <div
                          key={url}
                          className="relative aspect-[4/3] rounded-xl overflow-hidden border border-[#e4e9e5] bg-[#f7f8f7]"
                        >
                          <img
                            src={url}
                            alt={`Tanlangan rasm ${idx + 1}`}
                            className="w-full h-full object-cover"
                          />
                          <button
                            type="button"
                            onClick={() => removeFile(idx)}
                            aria-label="Rasmni olib tashlash"
                            className="absolute top-1.5 right-1.5 w-6 h-6 rounded-full bg-[#111815]/80 text-white flex items-center justify-center hover:bg-[#111815] cursor-pointer"
                          >
                            <X className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      ))}
                    </div>
                  )}
                </div>

                {formError && (
                  <div className="rounded-xl border border-[#fecaca] bg-[#fef2f2] px-4 py-3 text-sm text-[#b91c1c]">
                    {formError}
                  </div>
                )}

                <div className="flex flex-wrap items-center justify-end gap-3 pt-2">
                  <button
                    type="button"
                    onClick={() => {
                      setShowForm(false);
                      setEditingWork(null);
                    }}
                    className="h-11 px-5 rounded-xl border border-[#dce3de] text-sm font-medium text-[#111815] hover:bg-[#f7f8f7] cursor-pointer"
                  >
                    Bekor qilish
                  </button>
                  <motion.button
                    type="submit"
                    disabled={submitting}
                    whileTap={{ scale: 0.985 }}
                    className="h-11 px-6 rounded-xl bg-[#15803d] hover:bg-[#166534] disabled:opacity-60 text-white text-sm font-medium transition-colors cursor-pointer"
                  >
                    {submitting
                      ? 'Saqlanmoqda...'
                      : editingWork
                        ? 'O‘zgarishlarni saqlash'
                        : 'Moderatsiyaga yuborish'}
                  </motion.button>
                </div>
              </form>
            </motion.section>
          )}
        </AnimatePresence>

        {/* Own Works List */}
        <section className="bg-white rounded-2xl border border-[#e4e9e5] p-6 sm:p-7">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-6 border-b border-[#eef1ef]">
            <div>
              <h2 className="font-display text-xl font-bold text-[#111815]">Maktabimiz ishlari</h2>
              <p className="text-xs text-[#526059] mt-0.5">
                Faqat “Kutilmoqda” holatidagi ishlarni tahrirlash yoki o‘chirish mumkin
              </p>
            </div>

            <div className="overflow-x-auto max-w-full">
              <SlidingTabs
                options={CABINET_STATUS_OPTIONS}
                value={statusFilter}
                onChange={setStatusFilter}
                layoutId="cabinet-status-tab"
                ariaLabel="Ishlar holati bo‘yicha filtr"
                size="sm"
              />
            </div>
          </div>

          <AnimatePresence mode="wait">
            <motion.div
              key={statusFilter}
              initial={{ opacity: 0, y: 6 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -4 }}
              transition={{ duration: 0.2, ease: EASE_OUT_EXPO }}
            >
              {filteredWorks.length === 0 ? (
                <div className="py-14 text-center">
                  <p className="text-sm text-[#526059] mb-4">
                    Ushbu bo‘limda hozircha ishlar yo‘q.
                  </p>
                  <button
                    type="button"
                    onClick={openCreateForm}
                    className="inline-flex items-center gap-2 h-10 px-5 rounded-xl bg-[#15803d] text-white text-sm font-medium cursor-pointer"
                  >
                    <Plus className="w-4 h-4" />
                    <span>Birinchi ishni qo‘shish</span>
                  </button>
                </div>
              ) : (
                <div className="divide-y divide-[#eef1ef]">
                  {filteredWorks.map((work) => (
                    <div
                      key={work.id}
                      className="py-5 flex flex-col md:flex-row md:items-start gap-5"
                    >
                      <button
                        type="button"
                        onClick={() => setPreviewWork(work)}
                        className="group w-full md:w-44 aspect-[4/3] rounded-xl overflow-hidden border border-[#e4e9e5] bg-[#f7f8f7] shrink-0 cursor-pointer text-left"
                      >
                        <EcoImage
                          src={work.images[0]?.imageUrl}
                          alt={work.title}
                          fallbackTitle={work.typeName}
                          className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-300"
                        />
                      </button>

                      <div className="flex-1 min-w-0">
                        <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-[#526059] mb-1.5">
                          {renderStatus(work.status)}
                          <span aria-hidden="true">·</span>
                          <span className="inline-flex items-center gap-1.5 font-medium text-[#111815]">
                            <WorkTypeIcon icon={work.typeIcon} className="w-3.5 h-3.5" />
                            <span>{work.typeName}</span>
                          </span>
                          <span aria-hidden="true">·</span>
                          <span className="font-mono text-[#15803d] font-medium tabular-nums">
                            +{work.typePoints} ball
                          </span>
                          <span aria-hidden="true">·</span>
                          <span>{formatUzDate(work.workDate)}</span>
                        </div>

                        <h3 className="font-display text-base font-bold text-[#111815] mb-1.5">
                          {work.title}
                        </h3>
                        <p className="text-sm text-[#526059] line-clamp-2 leading-relaxed">
                          {work.description}
                        </p>

                        {work.status === 'rejected' && work.rejectReason && (
                          <div className="mt-3 rounded-xl bg-[#fef2f2] border border-[#fecaca] px-3.5 py-2.5 text-xs text-[#991b1b]">
                            <span className="font-semibold">Rad etish sababi:</span>{' '}
                            {work.rejectReason}
                          </div>
                        )}
                      </div>

                      {work.status === 'pending' && (
                        <div className="flex items-center gap-2 shrink-0">
                          <button
                            type="button"
                            onClick={() => openEditForm(work)}
                            className="inline-flex items-center gap-1.5 h-9 px-3.5 rounded-lg border border-[#dce3de] hover:border-[#111815] text-xs font-medium text-[#111815] transition-colors cursor-pointer"
                          >
                            <Pencil className="w-3.5 h-3.5" />
                            <span>Tahrirlash</span>
                          </button>

                          {confirmDeleteId === work.id ? (
                            <div className="flex items-center gap-1.5">
                              <button
                                type="button"
                                disabled={deletingId === work.id}
                                onClick={() => handleDeleteWork(work.id)}
                                className="h-9 px-3 rounded-lg bg-[#dc2626] hover:bg-[#b91c1c] text-white text-xs font-medium cursor-pointer"
                              >
                                {deletingId === work.id ? '...' : 'Tasdiqlash'}
                              </button>
                              <button
                                type="button"
                                onClick={() => setConfirmDeleteId(null)}
                                className="h-9 px-2.5 rounded-lg border border-[#dce3de] text-xs text-[#526059] cursor-pointer"
                              >
                                Bekor
                              </button>
                            </div>
                          ) : (
                            <button
                              type="button"
                              onClick={() => setConfirmDeleteId(work.id)}
                              className="inline-flex items-center gap-1.5 h-9 px-3 rounded-lg border border-[#fecaca] text-xs font-medium text-[#b91c1c] hover:bg-[#fef2f2] transition-colors cursor-pointer"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                              <span>O‘chirish</span>
                            </button>
                          )}
                        </div>
                      )}
                    </div>
                  ))}
                </div>
              )}
            </motion.div>
          </AnimatePresence>
        </section>
      </main>

      <WorkDetailModal work={previewWork} onClose={() => setPreviewWork(null)} />
    </div>
  );
}
