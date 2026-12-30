import { type ChangeEvent, type FormEvent, useCallback, useEffect, useMemo, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { AnimatePresence, motion } from 'motion/react';
import {
  AlertCircle,
  ArrowLeft,
  CheckCircle2,
  Clock,
  LogOut,
  Menu,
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
  type DuotoneIconName,
  RankMedal,
} from '../components/DuotoneIcons.tsx';
import { EcoImage } from '../components/EcoImage.tsx';
import {
  EASE_OUT_EXPO,
  SlidingTabs,
  SpotlightCard,
  SPRING_SNAPPY,
} from '../components/MotionPrimitives.tsx';
import { SchoolEmblem } from '../components/SchoolEmblem.tsx';
import { ThemeToggle } from '../components/ThemeToggle.tsx';
import { WorkDetailModal } from '../components/WorkDetailModal.tsx';
import { WorkTypeIcon } from '../components/WorkTypeIcon.tsx';

interface SchoolCabinetPageProps {
  onOpenCodeModal: () => void;
}

type CabinetTab = 'overview' | 'works' | 'create' | 'ranking';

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

  // Navigation & mobile drawer
  const [activeTab, setActiveTab] = useState<CabinetTab>('overview');
  const [mobileDrawerOpen, setMobileDrawerOpen] = useState(false);
  const [statusFilter, setStatusFilter] = useState<'all' | 'pending' | 'approved' | 'rejected'>(
    'all',
  );

  // Form state (create or edit pending work)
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
    setActiveTab('create');
    setMobileDrawerOpen(false);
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
    setActiveTab('create');
    setMobileDrawerOpen(false);
  }

  function selectTab(tab: CabinetTab) {
    if (tab === 'create' && !editingWork) {
      openCreateForm();
      return;
    }
    setActiveTab(tab);
    setMobileDrawerOpen(false);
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
      setEditingWork(null);
      setFiles([]);
      setTitle('');
      setDescription('');
      setQuantity('');
      setActiveTab('works');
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
          <CheckCircle2 className="w-3.5 h-3.5 shrink-0" />
          <span>Tasdiqlandi</span>
        </span>
      );
    }
    if (status === 'rejected') {
      return (
        <span className="inline-flex items-center gap-1.5 text-xs font-medium text-[#b91c1c]">
          <XCircle className="w-3.5 h-3.5 shrink-0" />
          <span>Rad etildi</span>
        </span>
      );
    }
    return (
      <span className="inline-flex items-center gap-1.5 text-xs font-medium text-[#b45309]">
        <Clock className="w-3.5 h-3.5 shrink-0" />
        <span>Kutilmoqda</span>
      </span>
    );
  }

  if (loading && !data) {
    return (
      <div className="min-h-screen bg-[#f7f8f7] flex items-center justify-center p-6">
        <motion.div
          initial={{ opacity: 0, scale: 0.96 }}
          animate={{ opacity: 1, scale: 1 }}
          className="flex items-center gap-3 text-sm text-[#526059]"
        >
          <span className="w-4 h-4 rounded-full border-2 border-[#15803d] border-t-transparent animate-spin" />
          <span>Maktab kabineti yuklanmoqda...</span>
        </motion.div>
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
          className="w-full max-w-md bg-white rounded-2xl border border-[#e4e9e5] p-6 sm:p-8 text-center"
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

  const navItems: {
    id: CabinetTab;
    label: string;
    mobileLabel: string;
    icon: DuotoneIconName;
    count?: number;
  }[] = [
    { id: 'overview', label: 'Umumiy', mobileLabel: 'Umumiy', icon: 'dashboard' },
    {
      id: 'works',
      label: 'Mening ishlarim',
      mobileLabel: 'Ishlar',
      icon: 'moderation',
      count: data.works.length,
    },
    { id: 'create', label: 'Yangi ish qo‘shish', mobileLabel: 'Qo‘shish', icon: 'step-upload' },
    { id: 'ranking', label: 'Reyting & Ballar', mobileLabel: 'Reyting', icon: 'trophy' },
  ];

  const totalCount = Math.max(1, data.summary.counts.approved + data.summary.counts.pending + data.summary.counts.rejected);
  const approvedPct = Math.round((data.summary.counts.approved / totalCount) * 100);

  function renderWorkRow(work: EcoWork, compact = false) {
    return (
      <div
        key={work.id}
        className={`py-4 sm:py-5 flex flex-col sm:flex-row sm:items-start gap-4 ${compact ? 'first:pt-0 last:pb-0' : ''}`}
      >
        <button
          type="button"
          onClick={() => setPreviewWork(work)}
          className="group w-full sm:w-40 md:w-44 aspect-[16/10] sm:aspect-[4/3] rounded-xl overflow-hidden border border-[#e4e9e5] bg-[#f7f8f7] shrink-0 cursor-pointer text-left"
        >
          <EcoImage
            src={work.images[0]?.imageUrl}
            alt={work.title}
            fallbackTitle={work.typeName}
            className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-300"
          />
        </button>

        <div className="flex-1 min-w-0">
          <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1 text-xs text-[#526059] mb-1.5">
            {renderStatus(work.status)}
            <span aria-hidden="true">·</span>
            <span className="inline-flex items-center gap-1.5 font-medium text-[#111815]">
              <WorkTypeIcon icon={work.typeIcon} className="w-3.5 h-3.5 shrink-0" />
              <span>{work.typeName}</span>
            </span>
            <span aria-hidden="true">·</span>
            <span className="font-mono text-[#15803d] font-medium tabular-nums">
              +{work.typePoints} ball
            </span>
            <span aria-hidden="true">·</span>
            <span>{formatUzDate(work.workDate)}</span>
          </div>

          <button
            type="button"
            onClick={() => setPreviewWork(work)}
            className="text-left group/title cursor-pointer"
          >
            <h3 className="font-display text-sm sm:text-base font-bold text-[#111815] group-hover/title:text-[#15803d] transition-colors mb-1">
              {work.title}
            </h3>
          </button>
          <p className="text-xs sm:text-sm text-[#526059] line-clamp-2 leading-relaxed">
            {work.description}
          </p>

          {work.status === 'rejected' && work.rejectReason && (
            <div className="mt-2.5 rounded-xl bg-[#fef2f2] border border-[#fecaca] px-3.5 py-2.5 text-xs text-[#991b1b]">
              <span className="font-semibold">Rad etish sababi:</span> {work.rejectReason}
            </div>
          )}

          {!compact && work.status === 'pending' && (
            <div className="flex flex-wrap items-center gap-2 mt-3 sm:hidden">
              <button
                type="button"
                onClick={() => openEditForm(work)}
                className="inline-flex items-center gap-1.5 h-9 px-3.5 rounded-lg border border-[#dce3de] text-xs font-medium text-[#111815] cursor-pointer"
              >
                <Pencil className="w-3.5 h-3.5" />
                <span>Tahrirlash</span>
              </button>
              {confirmDeleteId === work.id ? (
                <>
                  <button
                    type="button"
                    disabled={deletingId === work.id}
                    onClick={() => handleDeleteWork(work.id)}
                    className="h-9 px-3 rounded-lg bg-[#dc2626] text-white text-xs font-medium cursor-pointer"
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
                </>
              ) : (
                <button
                  type="button"
                  onClick={() => setConfirmDeleteId(work.id)}
                  className="inline-flex items-center gap-1.5 h-9 px-3 rounded-lg border border-[#fecaca] text-xs font-medium text-[#b91c1c] cursor-pointer"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                  <span>O‘chirish</span>
                </button>
              )}
            </div>
          )}
        </div>

        {!compact && work.status === 'pending' && (
          <div className="hidden sm:flex items-center gap-2 shrink-0">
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
    );
  }

  return (
    <div className="min-h-screen lg:h-screen lg:overflow-hidden bg-[#f7f8f7] text-[#111815] flex flex-col lg:flex-row">
      {/* Pinned Desktop Left Sidebar */}
      <aside className="hidden lg:flex lg:w-64 lg:h-screen lg:overflow-y-auto bg-white border-r border-[#e4e9e5] shrink-0 flex-col">
        <div className="h-16 px-4 border-b border-[#e4e9e5] flex items-center gap-3 shrink-0">
          <SchoolEmblem
            number={data.school.number}
            name={data.school.name}
            logoUrl={data.school.logoUrl}
            size="sm"
          />
          <div className="min-w-0">
            <div className="font-display text-sm font-bold text-[#111815] truncate">
              {data.school.name}
            </div>
            <div className="text-[11px] font-medium text-[#15803d]">Maktab kabineti</div>
          </div>
        </div>

        <nav className="p-3 flex flex-col gap-1 shrink-0" aria-label="Kabinet bo‘limlari">
          {navItems.map((item) => {
            const active = activeTab === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => selectTab(item.id)}
                className={`relative flex items-center justify-between gap-2.5 px-3.5 h-10 rounded-xl text-sm font-medium transition-colors whitespace-nowrap cursor-pointer ${
                  active ? 'text-[#15803d]' : 'text-[#526059] hover:text-[#111815]'
                }`}
              >
                {active && (
                  <motion.span
                    layoutId="cabinet-sidebar-active"
                    transition={SPRING_SNAPPY}
                    className="absolute inset-0 rounded-xl bg-[#f0fdf4] border border-[#d1edd9]"
                    aria-hidden="true"
                  />
                )}
                <span className="relative z-10 flex items-center gap-2.5">
                  <DuotoneIcon name={item.icon} className="w-5 h-5 shrink-0" />
                  <span>{item.label}</span>
                </span>
                {typeof item.count === 'number' && item.count > 0 && (
                  <span className="relative z-10 font-mono text-xs tabular-nums opacity-80">
                    {item.count}
                  </span>
                )}
              </button>
            );
          })}
        </nav>

        <div className="mt-auto p-4 border-t border-[#e4e9e5] flex flex-col gap-2 shrink-0">
          <div className="px-2 pb-1 text-xs text-[#526059] flex items-center justify-between">
            <span>Reyting o‘rni</span>
            <span className="font-mono font-semibold text-[#15803d] tabular-nums">
              #{data.summary.overallRank} / {data.summary.totalSchoolsCount}
            </span>
          </div>
          <ThemeToggle showLabel />
          <Link
            to="/"
            className="flex items-center gap-2 px-3 h-9 rounded-lg text-xs font-medium text-[#526059] hover:text-[#111815] hover:bg-[#f7f8f7] transition-colors"
          >
            <ArrowLeft className="w-3.5 h-3.5" />
            <span>Bosh sahifa</span>
          </Link>
          <button
            type="button"
            onClick={handleLogout}
            className="flex items-center gap-2 px-3 h-9 rounded-lg text-xs font-medium text-[#b91c1c] hover:bg-[#fef2f2] transition-colors cursor-pointer"
          >
            <LogOut className="w-3.5 h-3.5" />
            <span>Chiqish</span>
          </button>
        </div>
      </aside>

      {/* Mobile Slide-Over Drawer */}
      <AnimatePresence>
        {mobileDrawerOpen && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.2 }}
            onClick={() => setMobileDrawerOpen(false)}
            className="fixed inset-0 z-50 lg:hidden bg-[#111815]/45 backdrop-blur-[2px]"
          >
            <motion.aside
              initial={{ x: '-100%' }}
              animate={{ x: 0 }}
              exit={{ x: '-100%' }}
              transition={{ duration: 0.28, ease: EASE_OUT_EXPO }}
              onClick={(e) => e.stopPropagation()}
              className="w-72 max-w-[85vw] h-full bg-white border-r border-[#e4e9e5] flex flex-col shadow-2xl"
            >
              <div className="h-16 px-4 border-b border-[#e4e9e5] flex items-center justify-between gap-2 shrink-0">
                <div className="flex items-center gap-2.5 min-w-0">
                  <SchoolEmblem
                    number={data.school.number}
                    name={data.school.name}
                    logoUrl={data.school.logoUrl}
                    size="sm"
                  />
                  <div className="min-w-0">
                    <div className="font-display text-sm font-bold text-[#111815] truncate">
                      {data.school.name}
                    </div>
                    <div className="text-[11px] font-medium text-[#15803d]">Maktab kabineti</div>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => setMobileDrawerOpen(false)}
                  aria-label="Yopish"
                  className="p-2 rounded-lg text-[#526059] hover:bg-[#f7f8f7] cursor-pointer"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>

              <nav className="p-3 flex flex-col gap-1 flex-1 overflow-y-auto">
                {navItems.map((item) => {
                  const active = activeTab === item.id;
                  return (
                    <button
                      key={item.id}
                      type="button"
                      onClick={() => selectTab(item.id)}
                      className={`flex items-center justify-between gap-2.5 px-3.5 h-12 rounded-xl text-sm font-medium transition-colors cursor-pointer ${
                        active
                          ? 'bg-[#f0fdf4] text-[#15803d] border border-[#d1edd9]'
                          : 'text-[#526059] hover:text-[#111815] hover:bg-[#f7f8f7]'
                      }`}
                    >
                      <span className="flex items-center gap-3">
                        <DuotoneIcon name={item.icon} className="w-5 h-5 shrink-0" />
                        <span>{item.label}</span>
                      </span>
                      {typeof item.count === 'number' && item.count > 0 && (
                        <span className="font-mono text-xs tabular-nums">{item.count}</span>
                      )}
                    </button>
                  );
                })}
              </nav>

              <div className="p-4 border-t border-[#e4e9e5] flex flex-col gap-2 shrink-0">
                <ThemeToggle showLabel />
                <Link
                  to="/"
                  onClick={() => setMobileDrawerOpen(false)}
                  className="flex items-center gap-2 px-3 h-10 rounded-lg text-sm font-medium text-[#526059] hover:bg-[#f7f8f7]"
                >
                  <ArrowLeft className="w-4 h-4" />
                  <span>Bosh sahifa</span>
                </Link>
                <button
                  type="button"
                  onClick={handleLogout}
                  className="flex items-center gap-2 px-3 h-10 rounded-lg text-sm font-medium text-[#b91c1c] hover:bg-[#fef2f2] cursor-pointer"
                >
                  <LogOut className="w-4 h-4" />
                  <span>Chiqish</span>
                </button>
              </div>
            </motion.aside>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Main Right Workspace */}
      <div className="flex-1 min-w-0 flex flex-col lg:h-screen lg:overflow-hidden">
        <header className="sticky top-0 z-30 lg:static h-16 shrink-0 bg-white/95 backdrop-blur-md border-b border-[#e4e9e5] px-4 sm:px-6 lg:px-8 flex items-center justify-between gap-3">
          <div className="flex items-center gap-2.5 min-w-0">
            <button
              type="button"
              onClick={() => setMobileDrawerOpen(true)}
              aria-label="Menyuni ochish"
              className="lg:hidden inline-flex items-center justify-center w-10 h-10 rounded-xl border border-[#e4e9e5] text-[#111815] hover:bg-[#f7f8f7] shrink-0 cursor-pointer"
            >
              <Menu className="w-5 h-5" />
            </button>

            <div className="min-w-0">
              <div className="hidden lg:flex items-center text-sm text-[#526059]">
                <span className="truncate max-w-[200px]">{data.school.name}</span>
                <span className="mx-2 text-[#cbd5ce]">/</span>
                <span className="font-semibold text-[#111815]">
                  {navItems.find((n) => n.id === activeTab)?.label}
                </span>
              </div>
              <div className="lg:hidden font-display text-sm font-bold text-[#111815] truncate">
                {navItems.find((n) => n.id === activeTab)?.label}
              </div>
            </div>
          </div>

          <div className="flex items-center gap-2 sm:gap-2.5 shrink-0">
            <ThemeToggle className="w-9 h-9" />
            {activeTab !== 'create' && (
              <motion.button
                type="button"
                whileTap={{ scale: 0.97 }}
                onClick={openCreateForm}
                className="inline-flex items-center gap-1.5 h-9 px-3 sm:px-4 rounded-xl bg-[#15803d] hover:bg-[#166534] text-white text-xs sm:text-sm font-medium whitespace-nowrap cursor-pointer"
              >
                <Plus className="w-4 h-4 shrink-0" />
                <span className="hidden sm:inline">Yangi ish qo‘shish</span>
                <span className="sm:hidden">Qo‘shish</span>
              </motion.button>
            )}
          </div>
        </header>

        <main className="flex-1 overflow-y-auto px-4 sm:px-6 lg:px-8 py-5 sm:py-8 pb-24 lg:pb-10 space-y-6">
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

          <AnimatePresence mode="wait">
            {/* TAB 1: OVERVIEW */}
            {activeTab === 'overview' && (
              <motion.div
                key="overview"
                initial={{ opacity: 0, y: 10 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -6 }}
                transition={{ duration: 0.25, ease: EASE_OUT_EXPO }}
                className="space-y-6"
              >
                <section className="bg-white rounded-2xl border border-[#e4e9e5] p-5 sm:p-7 flex flex-col sm:flex-row sm:items-center justify-between gap-5">
                  <div className="flex items-center gap-4 min-w-0">
                    <SchoolEmblem
                      number={data.school.number}
                      name={data.school.name}
                      logoUrl={data.school.logoUrl}
                      size="md"
                    />
                    <div className="min-w-0">
                      <h1 className="font-display text-lg sm:text-2xl font-bold tracking-tight text-[#111815] truncate">
                        {data.school.name}
                      </h1>
                      <p className="text-xs sm:text-sm text-[#526059] truncate mt-0.5">
                        {data.school.address}
                      </p>
                    </div>
                  </div>
                  <motion.button
                    type="button"
                    whileHover={{ y: -1 }}
                    whileTap={{ scale: 0.98 }}
                    onClick={openCreateForm}
                    className="inline-flex items-center justify-center gap-2 h-11 px-5 rounded-xl bg-[#15803d] hover:bg-[#166534] text-white text-sm font-medium whitespace-nowrap self-start sm:self-auto cursor-pointer"
                  >
                    <Plus className="w-4 h-4" />
                    <span>Yangi ish qo‘shish</span>
                  </motion.button>
                </section>

                <div className="grid grid-cols-2 xl:grid-cols-4 gap-3.5 sm:gap-5">
                  <SpotlightCard className="bg-white rounded-2xl border border-[#e4e9e5] p-4 sm:p-5">
                    <div className="mb-3">
                      <DuotoneIconFrame size="sm">
                        <DuotoneIcon name="leaf" className="w-5 h-5" />
                      </DuotoneIconFrame>
                    </div>
                    <div className="text-xs text-[#526059]">Umumiy ball</div>
                    <div className="font-mono text-2xl sm:text-3xl font-semibold text-[#15803d] tabular-nums mt-0.5">
                      {formatNumber(data.summary.overallPoints)}
                    </div>
                  </SpotlightCard>

                  <SpotlightCard className="bg-white rounded-2xl border border-[#e4e9e5] p-4 sm:p-5">
                    <div className="mb-3">
                      <DuotoneIconFrame size="sm">
                        <DuotoneIcon name="trophy" className="w-5 h-5" />
                      </DuotoneIconFrame>
                    </div>
                    <div className="text-xs text-[#526059]">Umumiy o‘rni</div>
                    <div className="flex items-center gap-2 mt-1">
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
                  </SpotlightCard>

                  <SpotlightCard className="bg-white rounded-2xl border border-[#e4e9e5] p-4 sm:p-5">
                    <div className="mb-3">
                      <DuotoneIconFrame size="sm">
                        <DuotoneIcon name="calendar" className="w-5 h-5" />
                      </DuotoneIconFrame>
                    </div>
                    <div className="text-xs text-[#526059] truncate">
                      Oylik ({data.summary.monthLabel})
                    </div>
                    <div className="font-mono text-2xl sm:text-3xl font-semibold text-[#111815] tabular-nums mt-0.5">
                      {formatNumber(data.summary.monthlyPoints)}{' '}
                      <span className="text-xs font-normal text-[#526059]">
                        (#{data.summary.monthlyRank})
                      </span>
                    </div>
                  </SpotlightCard>

                  <SpotlightCard className="bg-white rounded-2xl border border-[#e4e9e5] p-4 sm:p-5">
                    <div className="mb-3">
                      <DuotoneIconFrame size="sm">
                        <DuotoneIcon name="verified-works" className="w-5 h-5" />
                      </DuotoneIconFrame>
                    </div>
                    <div className="text-xs text-[#526059]">Tasdiqlash ulushi</div>
                    <div className="font-mono text-2xl sm:text-3xl font-semibold text-[#111815] tabular-nums mt-0.5">
                      {data.works.length > 0 ? `${approvedPct}%` : '0%'}
                    </div>
                    <div className="h-1.5 rounded-full bg-[#eef1ef] overflow-hidden mt-2">
                      <motion.div
                        initial={{ scaleX: 0 }}
                        animate={{ scaleX: data.works.length > 0 ? approvedPct / 100 : 0 }}
                        transition={{ duration: 0.65, ease: EASE_OUT_EXPO }}
                        className="h-full bg-[#15803d] origin-left rounded-full"
                      />
                    </div>
                  </SpotlightCard>
                </div>

                {/* Recent works preview */}
                <section className="bg-white rounded-2xl border border-[#e4e9e5] p-5 sm:p-7">
                  <div className="flex items-center justify-between gap-3 pb-4 mb-2 border-b border-[#eef1ef]">
                    <h2 className="font-display text-lg font-bold text-[#111815]">
                      So‘nggi yuklangan ishlar
                    </h2>
                    <button
                      type="button"
                      onClick={() => setActiveTab('works')}
                      className="text-xs sm:text-sm font-medium text-[#15803d] hover:underline cursor-pointer"
                    >
                      Barchasini ko‘rish
                    </button>
                  </div>

                  {data.works.length === 0 ? (
                    <div className="py-10 text-center">
                      <p className="text-sm text-[#526059] mb-4">
                        Hozircha yuklangan ekologik ishlar yo‘q.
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
                      {data.works.slice(0, 3).map((work) => renderWorkRow(work, true))}
                    </div>
                  )}
                </section>
              </motion.div>
            )}

            {/* TAB 2: WORKS LIST */}
            {activeTab === 'works' && (
              <motion.section
                key="works"
                initial={{ opacity: 0, y: 10 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -6 }}
                transition={{ duration: 0.25, ease: EASE_OUT_EXPO }}
                className="bg-white rounded-2xl border border-[#e4e9e5] p-5 sm:p-7"
              >
                <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 pb-5 border-b border-[#eef1ef]">
                  <div>
                    <h2 className="font-display text-xl font-bold text-[#111815]">
                      Maktabimiz ishlari
                    </h2>
                    <p className="text-xs sm:text-sm text-[#526059] mt-0.5">
                      Faqat “Kutilmoqda” holatidagi ishlarni tahrirlash yoki o‘chirish mumkin
                    </p>
                  </div>

                  <div className="overflow-x-auto max-w-full pb-1 -mb-1">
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
                          <span>Yangi ish qo‘shish</span>
                        </button>
                      </div>
                    ) : (
                      <div className="divide-y divide-[#eef1ef]">
                        {filteredWorks.map((work) => renderWorkRow(work, false))}
                      </div>
                    )}
                  </motion.div>
                </AnimatePresence>
              </motion.section>
            )}

            {/* TAB 3: CREATE / EDIT FORM */}
            {activeTab === 'create' && (
              <motion.section
                key="create"
                initial={{ opacity: 0, y: 10 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -6 }}
                transition={{ duration: 0.25, ease: EASE_OUT_EXPO }}
                className="bg-white rounded-2xl border border-[#e4e9e5] p-5 sm:p-8 max-w-4xl"
              >
                <div className="flex items-start justify-between gap-4 pb-5 mb-6 border-b border-[#eef1ef]">
                  <div className="flex items-center gap-3.5 min-w-0">
                    <DuotoneIconFrame size="md">
                      <DuotoneIcon name="step-upload" className="w-6 h-6" />
                    </DuotoneIconFrame>
                    <div className="min-w-0">
                      <h2 className="font-display text-lg sm:text-xl font-bold text-[#111815]">
                        {editingWork
                          ? 'Kutilayotgan ishni tahrirlash'
                          : 'Yangi ekologik ish qo‘shish'}
                      </h2>
                      <p className="text-xs sm:text-sm text-[#526059] mt-0.5">
                        Ish administrator tasdiqlagach reytingga ball sifatida qo‘shiladi
                      </p>
                    </div>
                  </div>
                  {selectedWorkType && (
                    <span className="font-mono text-xs sm:text-sm font-semibold text-[#15803d] shrink-0 tabular-nums">
                      +{selectedWorkType.points} ball
                    </span>
                  )}
                </div>

                <form onSubmit={handleSubmitWork} className="space-y-5">
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-4 sm:gap-5">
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

                  <div className="grid grid-cols-1 md:grid-cols-3 gap-4 sm:gap-5">
                    <div
                      className={
                        selectedWorkType?.metricKind === 'general'
                          ? 'md:col-span-3'
                          : 'md:col-span-2'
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
                            ? 'Ekilgan daraxtlar (tup)'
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
                      Batafsil tavsif / izoh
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
                        Yangi rasm tanlamasangiz, mavjud {editingWork.images.length} ta rasm
                        saqlanib qoladi.
                      </p>
                    )}

                    <label className="flex flex-col items-center justify-center border border-dashed border-[#c7d3cb] hover:border-[#15803d] rounded-xl p-6 bg-[#fafbfa] cursor-pointer transition-colors">
                      <DuotoneIcon name="step-upload" className="w-7 h-7 mb-2" />
                      <span className="text-sm font-medium text-[#111815]">Rasmlarni tanlang</span>
                      <span className="text-xs text-[#526059] mt-0.5 text-center">
                        Telefondan yoki kompyuterdan 6 tagacha rasm yuklash mumkin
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
                      <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-6 gap-3 mt-4">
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
                              className="absolute top-1.5 right-1.5 w-7 h-7 rounded-full bg-[#111815]/80 text-white flex items-center justify-center hover:bg-[#111815] cursor-pointer"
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

                  <div className="flex flex-col-reverse sm:flex-row sm:items-center justify-end gap-2.5 pt-2">
                    <button
                      type="button"
                      onClick={() => {
                        setEditingWork(null);
                        setActiveTab('works');
                      }}
                      className="w-full sm:w-auto h-11 px-5 rounded-xl border border-[#dce3de] text-sm font-medium text-[#111815] hover:bg-[#f7f8f7] cursor-pointer"
                    >
                      Bekor qilish
                    </button>
                    <motion.button
                      type="submit"
                      disabled={submitting}
                      whileTap={{ scale: 0.985 }}
                      className="w-full sm:w-auto h-11 px-6 rounded-xl bg-[#15803d] hover:bg-[#166534] disabled:opacity-60 text-white text-sm font-medium transition-colors cursor-pointer"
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

            {/* TAB 4: RANKING & SCORING CRITERIA */}
            {activeTab === 'ranking' && (
              <motion.div
                key="ranking"
                initial={{ opacity: 0, y: 10 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -6 }}
                transition={{ duration: 0.25, ease: EASE_OUT_EXPO }}
                className="space-y-6"
              >
                <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
                  <SpotlightCard className="bg-white rounded-2xl border border-[#e4e9e5] p-6">
                    <div className="flex items-center justify-between mb-4">
                      <span className="text-xs font-medium text-[#526059]">Umumiy reyting</span>
                      <RankMedal rank={data.summary.overallRank} />
                    </div>
                    <div className="font-mono text-3xl font-semibold text-[#15803d] tabular-nums">
                      {formatNumber(data.summary.overallPoints)} ball
                    </div>
                    <p className="text-xs text-[#526059] mt-2">
                      {data.summary.totalSchoolsCount} ta maktab ichida {data.summary.overallRank}
                      -o‘rin
                    </p>
                  </SpotlightCard>

                  <SpotlightCard className="bg-white rounded-2xl border border-[#e4e9e5] p-6">
                    <div className="flex items-center justify-between mb-4">
                      <span className="text-xs font-medium text-[#526059]">
                        Oylik reyting · {data.summary.monthLabel}
                      </span>
                      <RankMedal rank={data.summary.monthlyRank} />
                    </div>
                    <div className="font-mono text-3xl font-semibold text-[#111815] tabular-nums">
                      {formatNumber(data.summary.monthlyPoints)} ball
                    </div>
                    <p className="text-xs text-[#526059] mt-2">
                      Joriy oyda {data.summary.monthlyRank}-o‘rin
                    </p>
                  </SpotlightCard>
                </div>

                <section className="bg-white rounded-2xl border border-[#e4e9e5] p-5 sm:p-7">
                  <div className="pb-4 mb-5 border-b border-[#eef1ef]">
                    <h2 className="font-display text-lg font-bold text-[#111815]">
                      Baholash mezonlari
                    </h2>
                    <p className="text-xs sm:text-sm text-[#526059] mt-0.5">
                      Har bir tasdiqlangan ekologik ish turi uchun beriladigan ballar
                    </p>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
                    {data.workTypes.map((wt) => (
                      <div
                        key={wt.id}
                        className="flex items-center justify-between gap-3 p-4 rounded-xl border border-[#eef1ef] bg-[#fafbfa]"
                      >
                        <div className="flex items-center gap-3 min-w-0">
                          <DuotoneIconFrame size="sm">
                            <WorkTypeIcon icon={wt.icon} className="w-5 h-5" />
                          </DuotoneIconFrame>
                          <span className="text-sm font-medium text-[#111815] truncate">
                            {wt.name}
                          </span>
                        </div>
                        <span className="font-mono text-sm font-semibold text-[#15803d] shrink-0 tabular-nums">
                          +{wt.points}
                        </span>
                      </div>
                    ))}
                  </div>
                </section>
              </motion.div>
            )}
          </AnimatePresence>
        </main>
      </div>

      {/* Sticky Mobile Bottom Tab Bar */}
      <nav
        aria-label="Mobil kabinet navigatsiyasi"
        className="lg:hidden fixed bottom-0 left-0 right-0 z-30 h-16 bg-white/95 backdrop-blur-md border-t border-[#e4e9e5] grid grid-cols-4 px-1"
      >
        {navItems.map((item) => {
          const active = activeTab === item.id;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => selectTab(item.id)}
              className={`relative flex flex-col items-center justify-center gap-1 text-[11px] font-medium transition-colors cursor-pointer ${
                active ? 'text-[#15803d]' : 'text-[#526059]'
              }`}
            >
              {active && (
                <motion.span
                  layoutId="cabinet-mobile-active"
                  transition={SPRING_SNAPPY}
                  className="absolute top-0 left-3 right-3 h-[2.5px] rounded-b-full bg-[#15803d]"
                  aria-hidden="true"
                />
              )}
              <DuotoneIcon name={item.icon} className="w-5 h-5 shrink-0" />
              <span className="truncate max-w-full px-1">{item.mobileLabel}</span>
            </button>
          );
        })}
      </nav>

      <WorkDetailModal work={previewWork} onClose={() => setPreviewWork(null)} />
    </div>
  );
}
