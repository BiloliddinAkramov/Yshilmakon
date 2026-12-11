import { type ChangeEvent, type FormEvent, useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { AnimatePresence, motion } from 'motion/react';
import {
  ArrowLeft,
  Check,
  CheckCircle2,
  Copy,
  Lock,
  LogOut,
  Pencil,
  Plus,
  RefreshCw,
  Trash2,
  Unlock,
  X,
  XCircle,
} from 'lucide-react';
import {
  ApiError,
  apiRequest,
  formatNumber,
  formatUzDate,
  setAdminMemoryToken,
  setFirebaseAdminToken,
} from '../lib/api.ts';
import { logOutFirebase, signInWithGoogle } from '../lib/firebase.ts';
import type {
  AdminDashboardResponse,
  AdminSchoolItem,
  EcoWork,
  WorkType,
} from '../types/index.ts';
import {
  DuotoneIcon,
  DuotoneIconFrame,
  type DuotoneIconName,
} from '../components/DuotoneIcons.tsx';
import { EcoImage } from '../components/EcoImage.tsx';
import {
  EASE_OUT_EXPO,
  SlidingTabs,
  SPRING_SNAPPY,
} from '../components/MotionPrimitives.tsx';
import { SchoolEmblem } from '../components/SchoolEmblem.tsx';
import { WorkDetailModal } from '../components/WorkDetailModal.tsx';
import { WorkTypeIcon } from '../components/WorkTypeIcon.tsx';

type AdminTab = 'dashboard' | 'moderation' | 'schools' | 'types';

const ICON_OPTIONS = [
  { value: 'tree-pine', label: 'Daraxt' },
  { value: 'recycle', label: 'Qayta ishlash' },
  { value: 'flower-2', label: 'Obodonlashtirish' },
  { value: 'wind', label: 'Tozalash' },
  { value: 'book-open', label: 'Dars / Tadbir' },
  { value: 'leaf', label: 'Umumiy ekologiya' },
];

const MODERATION_TABS = [
  { value: 'pending' as const, label: 'Kutilmoqda' },
  { value: 'approved' as const, label: 'Tasdiqlangan' },
  { value: 'rejected' as const, label: 'Rad etilgan' },
  { value: 'all' as const, label: 'Barchasi' },
];

export function AdminPage() {
  const [checkingAuth, setCheckingAuth] = useState(true);
  const [authenticated, setAuthenticated] = useState(false);
  const [needsSetup, setNeedsSetup] = useState(false);
  const [adminLoginName, setAdminLoginName] = useState<string>('');

  // Auth form state
  const [loginInput, setLoginInput] = useState('');
  const [passwordInput, setPasswordInput] = useState('');
  const [authError, setAuthError] = useState<string | null>(null);
  const [authSubmitting, setAuthSubmitting] = useState(false);

  // Admin workspace state
  const [activeTab, setActiveTab] = useState<AdminTab>('dashboard');
  const [dashboard, setDashboard] = useState<AdminDashboardResponse | null>(null);
  const [schoolsList, setSchoolsList] = useState<AdminSchoolItem[]>([]);
  const [worksList, setWorksList] = useState<EcoWork[]>([]);
  const [worksFilter, setWorksFilter] = useState<'pending' | 'approved' | 'rejected' | 'all'>(
    'pending',
  );
  const [typesList, setTypesList] = useState<WorkType[]>([]);
  const [busyMessage, setBusyMessage] = useState<string | null>(null);
  const [bannerError, setBannerError] = useState<string | null>(null);

  // School modal form state
  const [schoolFormOpen, setSchoolFormOpen] = useState(false);
  const [editingSchool, setEditingSchool] = useState<AdminSchoolItem | null>(null);
  const [sName, setSName] = useState('');
  const [sNumber, setSNumber] = useState('');
  const [sAddress, setSAddress] = useState('');
  const [sLogoFile, setSLogoFile] = useState<File | null>(null);
  const [copiedId, setCopiedId] = useState<number | null>(null);
  const [confirmDeleteSchoolId, setConfirmDeleteSchoolId] = useState<number | null>(null);

  // Moderation reject state
  const [rejectingWorkId, setRejectingWorkId] = useState<number | null>(null);
  const [rejectReason, setRejectReason] = useState('');
  const [previewWork, setPreviewWork] = useState<EcoWork | null>(null);

  // Work type form state
  const [editingType, setEditingType] = useState<WorkType | null>(null);
  const [tName, setTName] = useState('');
  const [tPoints, setTPoints] = useState('5');
  const [tIcon, setTIcon] = useState('leaf');
  const [tMetric, setTMetric] = useState<'trees' | 'paper' | 'general'>('general');

  const checkAdminStatus = useCallback(async () => {
    setCheckingAuth(true);
    try {
      const res = await apiRequest<{
        authenticated: boolean;
        admin: { id: number; login: string } | null;
        needsSetup: boolean;
      }>('/api/admin/status', { authMode: 'admin' });
      setAuthenticated(res.authenticated);
      setNeedsSetup(res.needsSetup);
      setAdminLoginName(res.admin?.login ?? '');
    } catch {
      setAuthenticated(false);
    } finally {
      setCheckingAuth(false);
    }
  }, []);

  useEffect(() => {
    checkAdminStatus();
  }, [checkAdminStatus]);

  const loadWorkspaceData = useCallback(async () => {
    if (!authenticated) return;
    setBannerError(null);
    try {
      const [dashRes, schoolsRes, worksRes, typesRes] = await Promise.all([
        apiRequest<AdminDashboardResponse>('/api/admin/dashboard', { authMode: 'admin' }),
        apiRequest<{ schools: AdminSchoolItem[] }>('/api/admin/schools', { authMode: 'admin' }),
        apiRequest<{ works: EcoWork[] }>(`/api/admin/works?status=${worksFilter}`, {
          authMode: 'admin',
        }),
        apiRequest<{ workTypes: WorkType[] }>('/api/admin/work-types', { authMode: 'admin' }),
      ]);
      setDashboard(dashRes);
      setSchoolsList(schoolsRes.schools);
      setWorksList(worksRes.works);
      setTypesList(typesRes.workTypes);
    } catch (err) {
      if (err instanceof ApiError && err.status === 401) {
        setAuthenticated(false);
      } else {
        setBannerError(err instanceof Error ? err.message : 'Ma’lumotlarni yuklab bo‘lmadi.');
      }
    }
  }, [authenticated, worksFilter]);

  useEffect(() => {
    loadWorkspaceData();
  }, [loadWorkspaceData]);

  async function handleAuthSubmit(e: FormEvent) {
    e.preventDefault();
    setAuthError(null);
    setAuthSubmitting(true);
    try {
      const endpoint = needsSetup ? '/api/admin/setup' : '/api/admin/login';
      const res = await apiRequest<{ admin: { id: number; login: string }; token?: string }>(
        endpoint,
        {
          method: 'POST',
          body: JSON.stringify({ login: loginInput.trim(), password: passwordInput }),
        },
      );
      if (res.token) {
        setAdminMemoryToken(res.token);
      }
      setAdminLoginName(res.admin.login);
      setAuthenticated(true);
      setNeedsSetup(false);
      setPasswordInput('');
    } catch (err) {
      setAuthError(err instanceof Error ? err.message : 'Kirishda xatolik yuz berdi.');
    } finally {
      setAuthSubmitting(false);
    }
  }

  async function handleGoogleAdminSignIn() {
    setAuthError(null);
    setAuthSubmitting(true);
    try {
      const cred = await signInWithGoogle();
      const idToken = await cred.user.getIdToken();
      setFirebaseAdminToken(idToken);
      const dashRes = await apiRequest<AdminDashboardResponse>('/api/admin/dashboard', {
        authMode: 'admin',
      });
      setDashboard(dashRes);
      setAdminLoginName(cred.user.email || 'Google Admin');
      setAuthenticated(true);
    } catch (err) {
      setFirebaseAdminToken(null);
      setAuthError(
        err instanceof Error ? err.message : 'Google orqali admin kirishi tasdiqlanmadi.',
      );
    } finally {
      setAuthSubmitting(false);
    }
  }

  async function handleLogout() {
    try {
      await apiRequest('/api/admin/logout', { method: 'POST', authMode: 'admin' });
      await logOutFirebase().catch(() => {});
    } catch {
      // ignore
    }
    setAdminMemoryToken(null);
    setFirebaseAdminToken(null);
    setAuthenticated(false);
    setAdminLoginName('');
  }

  // School CRUD handlers
  function openNewSchoolForm() {
    setEditingSchool(null);
    setSName('');
    setSNumber('');
    setSAddress('');
    setSLogoFile(null);
    setSchoolFormOpen(true);
  }

  function openEditSchoolForm(s: AdminSchoolItem) {
    setEditingSchool(s);
    setSName(s.name);
    setSNumber(s.number);
    setSAddress(s.address);
    setSLogoFile(null);
    setSchoolFormOpen(true);
  }

  async function handleSaveSchool(e: FormEvent) {
    e.preventDefault();
    setBannerError(null);
    const fd = new FormData();
    fd.append('name', sName.trim());
    fd.append('number', sNumber.trim());
    fd.append('address', sAddress.trim());
    if (sLogoFile) {
      fd.append('logo', sLogoFile);
    }

    setBusyMessage('Maktab saqlanmoqda...');
    try {
      if (editingSchool) {
        await apiRequest(`/api/admin/schools/${editingSchool.id}`, {
          method: 'PUT',
          authMode: 'admin',
          body: fd,
        });
      } else {
        await apiRequest('/api/admin/schools', {
          method: 'POST',
          authMode: 'admin',
          body: fd,
        });
      }
      setSchoolFormOpen(false);
      setEditingSchool(null);
      await loadWorkspaceData();
    } catch (err) {
      setBannerError(err instanceof Error ? err.message : 'Saqlashda xatolik.');
    } finally {
      setBusyMessage(null);
    }
  }

  async function handleRegenerateCode(id: number) {
    setBusyMessage('Yangi kod yaratilmoqda...');
    try {
      await apiRequest(`/api/admin/schools/${id}/regenerate-code`, {
        method: 'POST',
        authMode: 'admin',
      });
      await loadWorkspaceData();
    } catch (err) {
      setBannerError(err instanceof Error ? err.message : 'Kodni yangilashda xatolik.');
    } finally {
      setBusyMessage(null);
    }
  }

  async function handleToggleActive(id: number) {
    setBusyMessage('Holat o‘zgartirilmoqda...');
    try {
      await apiRequest(`/api/admin/schools/${id}/toggle-active`, {
        method: 'POST',
        authMode: 'admin',
      });
      await loadWorkspaceData();
    } catch (err) {
      setBannerError(err instanceof Error ? err.message : 'Holatni o‘zgartirishda xatolik.');
    } finally {
      setBusyMessage(null);
    }
  }

  async function handleDeleteSchool(id: number) {
    setBusyMessage('Maktab o‘chirilmoqda...');
    try {
      await apiRequest(`/api/admin/schools/${id}`, {
        method: 'DELETE',
        authMode: 'admin',
      });
      setConfirmDeleteSchoolId(null);
      await loadWorkspaceData();
    } catch (err) {
      setBannerError(err instanceof Error ? err.message : 'Maktabni o‘chirishda xatolik.');
    } finally {
      setBusyMessage(null);
    }
  }

  function handleCopyCode(id: number, code: string) {
    navigator.clipboard?.writeText(code).catch(() => {});
    setCopiedId(id);
    setTimeout(() => setCopiedId((prev) => (prev === id ? null : prev)), 1800);
  }

  // Moderation handlers
  async function handleApproveWork(id: number) {
    setBusyMessage('Tasdiqlanmoqda...');
    try {
      await apiRequest(`/api/admin/works/${id}/moderate`, {
        method: 'PATCH',
        authMode: 'admin',
        body: JSON.stringify({ status: 'approved' }),
      });
      await loadWorkspaceData();
    } catch (err) {
      setBannerError(err instanceof Error ? err.message : 'Tasdiqlashda xatolik.');
    } finally {
      setBusyMessage(null);
    }
  }

  async function handleRejectWork(id: number) {
    if (rejectReason.trim().length < 4) {
      setBannerError('Rad etish sababini kamida 4 ta belgi bilan yozing.');
      return;
    }
    setBusyMessage('Rad etilmoqda...');
    try {
      await apiRequest(`/api/admin/works/${id}/moderate`, {
        method: 'PATCH',
        authMode: 'admin',
        body: JSON.stringify({ status: 'rejected', rejectReason: rejectReason.trim() }),
      });
      setRejectingWorkId(null);
      setRejectReason('');
      await loadWorkspaceData();
    } catch (err) {
      setBannerError(err instanceof Error ? err.message : 'Rad etishda xatolik.');
    } finally {
      setBusyMessage(null);
    }
  }

  // Work Types CRUD
  function startEditType(wt: WorkType) {
    setEditingType(wt);
    setTName(wt.name);
    setTPoints(String(wt.points));
    setTIcon(wt.icon);
    setTMetric(
      wt.metricKind === 'trees' || wt.metricKind === 'paper' ? wt.metricKind : 'general',
    );
  }

  function resetTypeForm() {
    setEditingType(null);
    setTName('');
    setTPoints('5');
    setTIcon('leaf');
    setTMetric('general');
  }

  async function handleSaveWorkType(e: FormEvent) {
    e.preventDefault();
    setBannerError(null);
    setBusyMessage('Ish turi saqlanmoqda...');
    try {
      const payload = {
        name: tName.trim(),
        points: Number(tPoints),
        icon: tIcon,
        metricKind: tMetric,
      };
      if (editingType) {
        await apiRequest(`/api/admin/work-types/${editingType.id}`, {
          method: 'PUT',
          authMode: 'admin',
          body: JSON.stringify(payload),
        });
      } else {
        await apiRequest('/api/admin/work-types', {
          method: 'POST',
          authMode: 'admin',
          body: JSON.stringify(payload),
        });
      }
      resetTypeForm();
      await loadWorkspaceData();
    } catch (err) {
      setBannerError(err instanceof Error ? err.message : 'Ish turini saqlashda xatolik.');
    } finally {
      setBusyMessage(null);
    }
  }

  if (checkingAuth) {
    return (
      <div className="min-h-screen bg-[#f7f8f7] flex items-center justify-center p-6">
        <div className="text-sm text-[#526059]">Tekshirilmoqda...</div>
      </div>
    );
  }

  // LOGIN OR FIRST-RUN ADMIN SETUP
  if (!authenticated) {
    return (
      <div className="min-h-screen bg-[#f7f8f7] flex flex-col items-center justify-center p-4">
        <motion.div
          initial={{ opacity: 0, y: 16 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.38, ease: EASE_OUT_EXPO }}
          className="w-full max-w-md bg-white rounded-2xl border border-[#e4e9e5] p-7 sm:p-8 shadow-sm"
        >
          <div className="flex items-center justify-between mb-6">
            <DuotoneIconFrame size="md">
              <DuotoneIcon name="shield" className="w-6 h-6" />
            </DuotoneIconFrame>
            <Link
              to="/"
              className="inline-flex items-center gap-1.5 text-xs font-medium text-[#526059] hover:text-[#111815]"
            >
              <ArrowLeft className="w-3.5 h-3.5" />
              <span>Bosh sahifa</span>
            </Link>
          </div>

          <h1 className="font-display text-2xl font-bold tracking-tight text-[#111815] mb-1.5">
            {needsSetup ? 'Birinchi administratorni yaratish' : 'Admin paneliga kirish'}
          </h1>
          <p className="text-sm text-[#526059] leading-relaxed mb-6">
            {needsSetup
              ? 'Tizimda hali administrator yaratilmagan. Birinchi login va parolingizni belgilang (bcrypt bilan xavfsiz shifrlanadi).'
              : 'Maktablar, kirish kodlari va ekologik ishlarni moderatsiya qilish uchun tizimga kiring.'}
          </p>

          <form onSubmit={handleAuthSubmit} className="space-y-4">
            <div>
              <label
                htmlFor="admin-login"
                className="block text-xs font-medium text-[#111815] mb-1.5"
              >
                Login
              </label>
              <input
                id="admin-login"
                type="text"
                value={loginInput}
                onChange={(e) => setLoginInput(e.target.value)}
                placeholder="admin"
                required
                autoComplete="username"
                className="w-full h-11 px-3.5 rounded-xl border border-[#d6ded8] bg-white text-sm text-[#111815] focus:outline-none focus:border-[#15803d] focus:ring-2 focus:ring-[#15803d]/15"
              />
            </div>

            <div>
              <label
                htmlFor="admin-pass"
                className="block text-xs font-medium text-[#111815] mb-1.5"
              >
                Parol {needsSetup && '(kamida 8 ta belgi)'}
              </label>
              <input
                id="admin-pass"
                type="password"
                value={passwordInput}
                onChange={(e) => setPasswordInput(e.target.value)}
                placeholder="••••••••"
                required
                autoComplete={needsSetup ? 'new-password' : 'current-password'}
                className="w-full h-11 px-3.5 rounded-xl border border-[#d6ded8] bg-white text-sm text-[#111815] focus:outline-none focus:border-[#15803d] focus:ring-2 focus:ring-[#15803d]/15"
              />
            </div>

            {authError && (
              <div className="rounded-xl border border-[#fecaca] bg-[#fef2f2] px-4 py-3 text-sm text-[#b91c1c]">
                {authError}
              </div>
            )}

            <motion.button
              type="submit"
              disabled={authSubmitting}
              whileTap={{ scale: 0.985 }}
              className="w-full h-11 rounded-xl bg-[#15803d] hover:bg-[#166534] disabled:opacity-60 text-white text-sm font-medium transition-colors cursor-pointer"
            >
              {authSubmitting
                ? 'Kuting...'
                : needsSetup
                  ? 'Administratorni yaratish va kirish'
                  : 'Kirish'}
            </motion.button>
          </form>

          <div className="relative my-6">
            <div className="absolute inset-0 flex items-center">
              <div className="w-full border-t border-[#e4e9e5]" />
            </div>
            <div className="relative flex justify-center text-xs">
              <span className="bg-white px-3 text-[#6d7c74]">yoki</span>
            </div>
          </div>

          <motion.button
            type="button"
            disabled={authSubmitting}
            whileTap={{ scale: 0.985 }}
            onClick={handleGoogleAdminSignIn}
            className="w-full h-11 rounded-xl border border-[#dce3de] hover:border-[#111815] bg-white text-sm font-medium text-[#111815] transition-colors cursor-pointer"
          >
            Google hisobi bilan kirish
          </motion.button>
        </motion.div>
      </div>
    );
  }

  const navItems: { id: AdminTab; label: string; icon: DuotoneIconName; count?: number }[] = [
    { id: 'dashboard', label: 'Dashboard', icon: 'dashboard' },
    {
      id: 'moderation',
      label: 'Moderatsiya',
      icon: 'moderation',
      count: dashboard?.stats.pendingWorks,
    },
    { id: 'schools', label: 'Maktablar', icon: 'schools', count: dashboard?.stats.totalSchools },
    { id: 'types', label: 'Ish turlari', icon: 'sliders' },
  ];

  return (
    <div className="min-h-screen bg-[#f7f8f7] text-[#111815] flex flex-col lg:flex-row">
      {/* Desktop Sidebar */}
      <aside className="lg:w-64 bg-white border-b lg:border-b-0 lg:border-r border-[#e4e9e5] shrink-0 flex flex-col">
        <div className="h-16 px-5 border-b border-[#e4e9e5] flex items-center justify-between">
          <Link
            to="/"
            className="inline-flex items-center gap-2 font-display text-base font-bold text-[#111815] tracking-tight"
          >
            <DuotoneIcon name="leaf" className="w-5 h-5" />
            <span>Yashil Maktab</span>
          </Link>
          <span className="text-xs font-mono text-[#15803d]">Admin</span>
        </div>

        <nav className="p-3 flex lg:flex-col gap-1 overflow-x-auto">
          {navItems.map((item) => {
            const active = activeTab === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => setActiveTab(item.id)}
                className={`relative flex items-center justify-between gap-2.5 px-3.5 h-10 rounded-xl text-sm font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                  active ? 'text-[#15803d]' : 'text-[#526059] hover:text-[#111815]'
                }`}
              >
                {active && (
                  <motion.span
                    layoutId="admin-sidebar-active"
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
                  <span className="relative z-10 font-mono text-xs tabular-nums opacity-85">
                    {item.count}
                  </span>
                )}
              </button>
            );
          })}
        </nav>

        <div className="hidden lg:flex mt-auto p-4 border-t border-[#e4e9e5] flex-col gap-2">
          <div className="text-xs text-[#526059] truncate px-2">Kirgan: {adminLoginName}</div>
          <Link
            to="/"
            className="flex items-center gap-2 px-3 h-9 rounded-lg text-xs font-medium text-[#526059] hover:text-[#111815] hover:bg-[#f7f8f7]"
          >
            <ArrowLeft className="w-3.5 h-3.5" />
            <span>Saytga qaytish</span>
          </Link>
          <button
            type="button"
            onClick={handleLogout}
            className="flex items-center gap-2 px-3 h-9 rounded-lg text-xs font-medium text-[#b91c1c] hover:bg-[#fef2f2] cursor-pointer"
          >
            <LogOut className="w-3.5 h-3.5" />
            <span>Chiqish</span>
          </button>
        </div>
      </aside>

      {/* Main Workspace */}
      <div className="flex-1 min-w-0 flex flex-col">
        <header className="h-16 bg-white border-b border-[#e4e9e5] px-4 sm:px-8 flex items-center justify-between gap-4">
          <div className="text-sm text-[#526059]">
            <span>Admin</span>
            <span className="mx-2 text-[#cbd5ce]">/</span>
            <span className="font-semibold text-[#111815]">
              {navItems.find((n) => n.id === activeTab)?.label}
            </span>
          </div>

          <div className="flex items-center gap-3">
            {busyMessage && <span className="text-xs text-[#15803d]">{busyMessage}</span>}
            {activeTab === 'schools' && (
              <motion.button
                type="button"
                whileTap={{ scale: 0.97 }}
                onClick={openNewSchoolForm}
                className="inline-flex items-center gap-1.5 h-9 px-4 rounded-lg bg-[#15803d] hover:bg-[#166534] text-white text-xs font-medium whitespace-nowrap cursor-pointer"
              >
                <Plus className="w-3.5 h-3.5" />
                <span>Maktab qo‘shish</span>
              </motion.button>
            )}
            <button
              type="button"
              onClick={handleLogout}
              className="lg:hidden inline-flex items-center gap-1.5 h-9 px-3 rounded-lg border border-[#dce3de] text-xs font-medium text-[#111815]"
            >
              <LogOut className="w-3.5 h-3.5" />
              <span>Chiqish</span>
            </button>
          </div>
        </header>

        <main className="p-4 sm:p-8 max-w-[1140px] w-full space-y-6">
          {bannerError && (
            <div className="rounded-xl border border-[#fecaca] bg-[#fef2f2] px-4 py-3 text-sm text-[#b91c1c] flex items-center justify-between gap-3">
              <span>{bannerError}</span>
              <button type="button" onClick={() => setBannerError(null)} className="cursor-pointer">
                <X className="w-4 h-4" />
              </button>
            </div>
          )}

          <AnimatePresence mode="wait">
            <motion.div
              key={activeTab}
              initial={{ opacity: 0, y: 8 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -6 }}
              transition={{ duration: 0.22, ease: EASE_OUT_EXPO }}
            >
              {/* TAB 1: DASHBOARD */}
              {activeTab === 'dashboard' && dashboard && (
                <div className="space-y-6">
                  <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
                    <div className="bg-white rounded-2xl border border-[#e4e9e5] p-5">
                      <div className="mb-3">
                        <DuotoneIconFrame size="sm">
                          <DuotoneIcon name="schools" className="w-5 h-5" />
                        </DuotoneIconFrame>
                      </div>
                      <div className="text-xs text-[#526059] mb-0.5">Jami maktablar</div>
                      <div className="font-mono text-2xl sm:text-3xl font-semibold text-[#111815] tabular-nums">
                        {dashboard.stats.totalSchools}
                      </div>
                      <div className="text-xs text-[#526059] mt-1">
                        {dashboard.stats.activeSchools} tasi faol
                      </div>
                    </div>

                    <div className="bg-white rounded-2xl border border-[#e4e9e5] p-5">
                      <div className="mb-3">
                        <DuotoneIconFrame size="sm">
                          <DuotoneIcon name="moderation" className="w-5 h-5" />
                        </DuotoneIconFrame>
                      </div>
                      <div className="text-xs text-[#526059] mb-0.5">Kutilayotgan ishlar</div>
                      <div className="font-mono text-2xl sm:text-3xl font-semibold text-[#b45309] tabular-nums">
                        {dashboard.stats.pendingWorks}
                      </div>
                      <button
                        type="button"
                        onClick={() => {
                          setWorksFilter('pending');
                          setActiveTab('moderation');
                        }}
                        className="text-xs font-medium text-[#15803d] hover:underline mt-1 cursor-pointer"
                      >
                        Moderatsiyaga o‘tish →
                      </button>
                    </div>

                    <div className="bg-white rounded-2xl border border-[#e4e9e5] p-5">
                      <div className="mb-3">
                        <DuotoneIconFrame size="sm">
                          <DuotoneIcon name="verified-works" className="w-5 h-5" />
                        </DuotoneIconFrame>
                      </div>
                      <div className="text-xs text-[#526059] mb-0.5">Tasdiqlangan ishlar</div>
                      <div className="font-mono text-2xl sm:text-3xl font-semibold text-[#15803d] tabular-nums">
                        {dashboard.stats.approvedWorks}
                      </div>
                      <div className="text-xs text-[#526059] mt-1">
                        {dashboard.stats.rejectedWorks} ta rad etilgan
                      </div>
                    </div>

                    <div className="bg-white rounded-2xl border border-[#e4e9e5] p-5">
                      <div className="mb-3">
                        <DuotoneIconFrame size="sm">
                          <DuotoneIcon name="trophy" className="w-5 h-5" />
                        </DuotoneIconFrame>
                      </div>
                      <div className="text-xs text-[#526059] mb-0.5">Berilgan umumiy ball</div>
                      <div className="font-mono text-2xl sm:text-3xl font-semibold text-[#111815] tabular-nums">
                        {formatNumber(dashboard.stats.totalPointsAwarded)}
                      </div>
                      <div className="text-xs text-[#526059] mt-1">
                        {dashboard.stats.workTypesCount} xil ish turi
                      </div>
                    </div>
                  </div>

                  <div className="bg-white rounded-2xl border border-[#e4e9e5] overflow-hidden">
                    <div className="px-6 py-4 border-b border-[#eef1ef]">
                      <h2 className="font-display text-base font-bold text-[#111815]">
                        Oxirgi harakatlar
                      </h2>
                    </div>
                    {dashboard.recentLogs.length === 0 ? (
                      <div className="p-8 text-center text-sm text-[#526059]">
                        Hozircha harakatlar qayd etilmagan.
                      </div>
                    ) : (
                      <div className="divide-y divide-[#eef1ef]">
                        {dashboard.recentLogs.map((log) => (
                          <div
                            key={log.id}
                            className="px-6 py-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-sm"
                          >
                            <div className="min-w-0">
                              <span className="font-semibold text-[#111815]">{log.action}</span>
                              <span className="mx-2 text-[#cbd5ce]">·</span>
                              <span className="text-[#526059]">{log.target}</span>
                            </div>
                            <div className="text-xs font-mono text-[#6d7c74] shrink-0 tabular-nums">
                              {log.actor} · {formatUzDate(log.createdAt)}
                            </div>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>
                </div>
              )}

              {/* TAB 2: MODERATION */}
              {activeTab === 'moderation' && (
                <div className="space-y-5">
                  <div className="flex flex-wrap items-center justify-between gap-4">
                    <h1 className="font-display text-xl font-bold text-[#111815]">
                      Ishlarni moderatsiya qilish
                    </h1>

                    <SlidingTabs
                      options={MODERATION_TABS}
                      value={worksFilter}
                      onChange={setWorksFilter}
                      layoutId="admin-mod-tab"
                      ariaLabel="Moderatsiya holati"
                      size="sm"
                      tone="white"
                    />
                  </div>

                  {worksList.length === 0 ? (
                    <div className="bg-white rounded-2xl border border-[#e4e9e5] py-14 text-center text-sm text-[#526059]">
                      Tanlangan holat bo‘yicha ishlar topilmadi.
                    </div>
                  ) : (
                    <div className="space-y-4">
                      {worksList.map((work) => (
                        <div
                          key={work.id}
                          className="bg-white rounded-2xl border border-[#e4e9e5] p-5 sm:p-6 space-y-4"
                        >
                          <div className="flex flex-col md:flex-row md:items-start justify-between gap-4">
                            <div className="min-w-0">
                              <div className="flex flex-wrap items-center gap-2 text-xs text-[#526059] mb-1.5">
                                <span className="font-semibold text-[#111815]">
                                  {work.schoolName}
                                </span>
                                <span>·</span>
                                <span className="inline-flex items-center gap-1.5 font-medium text-[#15803d]">
                                  <WorkTypeIcon icon={work.typeIcon} className="w-3.5 h-3.5" />
                                  <span>{work.typeName}</span>
                                </span>
                                <span>·</span>
                                <span className="font-mono font-semibold text-[#15803d] tabular-nums">
                                  +{work.typePoints} ball
                                </span>
                                <span>·</span>
                                <span>{formatUzDate(work.workDate)}</span>
                              </div>
                              <h3 className="font-display text-lg font-bold text-[#111815]">
                                {work.title}
                              </h3>
                              <p className="text-sm text-[#526059] mt-1.5 leading-relaxed">
                                {work.description}
                              </p>
                            </div>

                            <div className="shrink-0">
                              {work.status === 'approved' && (
                                <span className="inline-flex items-center gap-1.5 text-xs font-medium text-[#15803d]">
                                  <CheckCircle2 className="w-4 h-4" /> Tasdiqlangan
                                </span>
                              )}
                              {work.status === 'rejected' && (
                                <span className="inline-flex items-center gap-1.5 text-xs font-medium text-[#b91c1c]">
                                  <XCircle className="w-4 h-4" /> Rad etilgan
                                </span>
                              )}
                            </div>
                          </div>

                          {work.images.length > 0 && (
                            <div className="grid grid-cols-2 sm:grid-cols-5 gap-3">
                              {work.images.map((img) => (
                                <button
                                  key={img.id}
                                  type="button"
                                  onClick={() => setPreviewWork(work)}
                                  className="aspect-[4/3] rounded-xl overflow-hidden border border-[#e4e9e5] bg-[#f7f8f7] cursor-pointer"
                                >
                                  <EcoImage
                                    src={img.imageUrl}
                                    alt={work.title}
                                    className="w-full h-full object-cover hover:scale-105 transition-transform duration-300"
                                  />
                                </button>
                              ))}
                            </div>
                          )}

                          {work.status === 'rejected' && work.rejectReason && (
                            <div className="rounded-xl bg-[#fef2f2] border border-[#fecaca] px-4 py-2.5 text-xs text-[#991b1b]">
                              <span className="font-semibold">Sabab:</span> {work.rejectReason}
                            </div>
                          )}

                          {work.status === 'pending' && (
                            <div className="pt-4 border-t border-[#eef1ef] space-y-3">
                              {rejectingWorkId === work.id ? (
                                <div className="flex flex-col sm:flex-row gap-2.5">
                                  <input
                                    type="text"
                                    value={rejectReason}
                                    onChange={(e) => setRejectReason(e.target.value)}
                                    placeholder="Rad etish sababini yozing (masalan: rasmlar aniq emas)..."
                                    className="flex-1 h-10 px-3.5 rounded-xl border border-[#d6ded8] text-sm focus:outline-none focus:border-[#dc2626]"
                                  />
                                  <button
                                    type="button"
                                    onClick={() => handleRejectWork(work.id)}
                                    className="h-10 px-4 rounded-xl bg-[#dc2626] hover:bg-[#b91c1c] text-white text-xs font-medium whitespace-nowrap cursor-pointer"
                                  >
                                    Rad etishni tasdiqlash
                                  </button>
                                  <button
                                    type="button"
                                    onClick={() => {
                                      setRejectingWorkId(null);
                                      setRejectReason('');
                                    }}
                                    className="h-10 px-3.5 rounded-xl border border-[#dce3de] text-xs font-medium text-[#526059] cursor-pointer"
                                  >
                                    Bekor
                                  </button>
                                </div>
                              ) : (
                                <div className="flex flex-wrap items-center gap-2.5">
                                  <motion.button
                                    type="button"
                                    whileTap={{ scale: 0.97 }}
                                    onClick={() => handleApproveWork(work.id)}
                                    className="inline-flex items-center gap-1.5 h-10 px-5 rounded-xl bg-[#15803d] hover:bg-[#166534] text-white text-xs font-medium cursor-pointer"
                                  >
                                    <Check className="w-4 h-4" />
                                    <span>Tasdiqlash (+{work.typePoints} ball)</span>
                                  </motion.button>
                                  <button
                                    type="button"
                                    onClick={() => {
                                      setRejectingWorkId(work.id);
                                      setRejectReason('');
                                    }}
                                    className="inline-flex items-center gap-1.5 h-10 px-4 rounded-xl border border-[#fecaca] text-[#b91c1c] hover:bg-[#fef2f2] text-xs font-medium cursor-pointer"
                                  >
                                    <X className="w-4 h-4" />
                                    <span>Rad etish</span>
                                  </button>
                                </div>
                              )}
                            </div>
                          )}
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              )}

              {/* TAB 3: SCHOOLS */}
              {activeTab === 'schools' && (
                <div className="space-y-5">
                  <AnimatePresence>
                    {schoolFormOpen && (
                      <motion.div
                        initial={{ opacity: 0, y: -10 }}
                        animate={{ opacity: 1, y: 0 }}
                        exit={{ opacity: 0, y: -10 }}
                        transition={{ duration: 0.24, ease: EASE_OUT_EXPO }}
                        className="bg-white rounded-2xl border border-[#e4e9e5] p-6"
                      >
                        <div className="flex items-center justify-between pb-4 mb-5 border-b border-[#eef1ef]">
                          <h2 className="font-display text-lg font-bold text-[#111815]">
                            {editingSchool ? 'Maktabni tahrirlash' : 'Yangi maktab qo‘shish'}
                          </h2>
                          <button
                            type="button"
                            onClick={() => setSchoolFormOpen(false)}
                            className="p-1.5 rounded-lg hover:bg-[#f7f8f7] cursor-pointer"
                          >
                            <X className="w-4 h-4" />
                          </button>
                        </div>

                        <form
                          onSubmit={handleSaveSchool}
                          className="grid grid-cols-1 md:grid-cols-2 gap-4"
                        >
                          <div>
                            <label className="block text-xs font-medium text-[#111815] mb-1.5">
                              Maktab raqami
                            </label>
                            <input
                              type="text"
                              value={sNumber}
                              onChange={(e) => setSNumber(e.target.value)}
                              placeholder="Masalan: 205"
                              required
                              className="w-full h-10 px-3.5 rounded-xl border border-[#d6ded8] text-sm"
                            />
                          </div>
                          <div>
                            <label className="block text-xs font-medium text-[#111815] mb-1.5">
                              Maktab nomi
                            </label>
                            <input
                              type="text"
                              value={sName}
                              onChange={(e) => setSName(e.target.value)}
                              placeholder="205-sonli umumiy o‘rta ta’lim maktabi"
                              required
                              className="w-full h-10 px-3.5 rounded-xl border border-[#d6ded8] text-sm"
                            />
                          </div>
                          <div>
                            <label className="block text-xs font-medium text-[#111815] mb-1.5">
                              Manzili
                            </label>
                            <input
                              type="text"
                              value={sAddress}
                              onChange={(e) => setSAddress(e.target.value)}
                              placeholder="Farg‘ona viloyati, Toshloq tumani, ..."
                              required
                              className="w-full h-10 px-3.5 rounded-xl border border-[#d6ded8] text-sm"
                            />
                          </div>
                          <div>
                            <label className="block text-xs font-medium text-[#111815] mb-1.5">
                              Logotip (ixtiyoriy · JPG/PNG/WebP · maks 5 MB)
                            </label>
                            <input
                              type="file"
                              accept="image/jpeg,image/png,image/webp"
                              onChange={(e: ChangeEvent<HTMLInputElement>) =>
                                setSLogoFile(e.target.files?.[0] || null)
                              }
                              className="w-full text-xs text-[#526059] file:mr-3 file:h-9 file:px-3 file:rounded-lg file:border file:border-[#d6ded8] file:bg-[#f7f8f7] file:text-xs file:font-medium file:text-[#111815]"
                            />
                          </div>

                          <div className="md:col-span-2 flex items-center justify-end gap-2.5 pt-2">
                            <button
                              type="button"
                              onClick={() => setSchoolFormOpen(false)}
                              className="h-10 px-4 rounded-xl border border-[#dce3de] text-xs font-medium text-[#111815] cursor-pointer"
                            >
                              Bekor qilish
                            </button>
                            <button
                              type="submit"
                              className="h-10 px-5 rounded-xl bg-[#15803d] hover:bg-[#166534] text-white text-xs font-medium cursor-pointer"
                            >
                              {editingSchool ? 'Yangilash' : 'Saqlash va kod yaratish'}
                            </button>
                          </div>
                        </form>
                      </motion.div>
                    )}
                  </AnimatePresence>

                  <div className="bg-white rounded-2xl border border-[#e4e9e5] overflow-hidden">
                    <div className="overflow-x-auto">
                      <table className="w-full text-left border-collapse">
                        <thead>
                          <tr className="border-b border-[#e4e9e5] bg-[#f7f8f7] text-xs font-medium text-[#526059]">
                            <th className="py-3.5 pl-5 pr-3">Maktab</th>
                            <th className="py-3.5 px-3">Kirish kodi</th>
                            <th className="py-3.5 px-3">Holat</th>
                            <th className="py-3.5 px-3 text-right">Ball</th>
                            <th className="py-3.5 pl-3 pr-5 text-right">Amallar</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-[#eef1ef]">
                          {schoolsList.map((school) => (
                            <tr key={school.id} className="hover:bg-[#fafbfa]">
                              <td className="py-4 pl-5 pr-3">
                                <div className="flex items-center gap-3 min-w-[200px]">
                                  <SchoolEmblem
                                    number={school.number}
                                    name={school.name}
                                    logoUrl={school.logoUrl}
                                    size="sm"
                                  />
                                  <div className="min-w-0">
                                    <div className="text-sm font-semibold text-[#111815] truncate">
                                      {school.name}
                                    </div>
                                    <div className="text-xs text-[#526059] truncate">
                                      {school.address}
                                    </div>
                                  </div>
                                </div>
                              </td>
                              <td className="py-4 px-3">
                                <div className="inline-flex items-center gap-2">
                                  <span className="font-mono text-xs font-semibold text-[#111815] bg-[#f3f5f4] px-2.5 py-1 rounded-md">
                                    {school.accessCode}
                                  </span>
                                  <button
                                    type="button"
                                    onClick={() => handleCopyCode(school.id, school.accessCode)}
                                    title="Nusxalash"
                                    className="p-1.5 rounded-lg text-[#526059] hover:text-[#111815] hover:bg-[#f3f5f4] cursor-pointer"
                                  >
                                    {copiedId === school.id ? (
                                      <Check className="w-3.5 h-3.5 text-[#15803d]" />
                                    ) : (
                                      <Copy className="w-3.5 h-3.5" />
                                    )}
                                  </button>
                                  <button
                                    type="button"
                                    onClick={() => handleRegenerateCode(school.id)}
                                    title="Yangi kod yaratish"
                                    className="p-1.5 rounded-lg text-[#526059] hover:text-[#15803d] hover:bg-[#f0fdf4] cursor-pointer"
                                  >
                                    <RefreshCw className="w-3.5 h-3.5" />
                                  </button>
                                </div>
                              </td>
                              <td className="py-4 px-3 text-xs font-medium whitespace-nowrap">
                                {school.isActive ? (
                                  <span className="text-[#15803d]">Faol</span>
                                ) : (
                                  <span className="text-[#b91c1c]">Bloklangan</span>
                                )}
                              </td>
                              <td className="py-4 px-3 text-right font-mono text-sm font-semibold text-[#111815] tabular-nums whitespace-nowrap">
                                {formatNumber(school.points)}
                              </td>
                              <td className="py-4 pl-3 pr-5 text-right whitespace-nowrap">
                                <div className="inline-flex items-center gap-1.5">
                                  <button
                                    type="button"
                                    onClick={() => openEditSchoolForm(school)}
                                    title="Tahrirlash"
                                    className="p-2 rounded-lg border border-[#e4e9e5] text-[#526059] hover:text-[#111815] cursor-pointer"
                                  >
                                    <Pencil className="w-3.5 h-3.5" />
                                  </button>
                                  <button
                                    type="button"
                                    onClick={() => handleToggleActive(school.id)}
                                    title={school.isActive ? 'Bloklash' : 'Faollashtirish'}
                                    className="p-2 rounded-lg border border-[#e4e9e5] text-[#526059] hover:text-[#111815] cursor-pointer"
                                  >
                                    {school.isActive ? (
                                      <Lock className="w-3.5 h-3.5" />
                                    ) : (
                                      <Unlock className="w-3.5 h-3.5 text-[#15803d]" />
                                    )}
                                  </button>
                                  {confirmDeleteSchoolId === school.id ? (
                                    <div className="inline-flex items-center gap-1">
                                      <button
                                        type="button"
                                        onClick={() => handleDeleteSchool(school.id)}
                                        className="h-8 px-2.5 rounded-lg bg-[#dc2626] text-white text-xs font-medium cursor-pointer"
                                      >
                                        O‘chir
                                      </button>
                                      <button
                                        type="button"
                                        onClick={() => setConfirmDeleteSchoolId(null)}
                                        className="h-8 px-2 rounded-lg border border-[#e4e9e5] text-xs cursor-pointer"
                                      >
                                        Yo‘q
                                      </button>
                                    </div>
                                  ) : (
                                    <button
                                      type="button"
                                      onClick={() => setConfirmDeleteSchoolId(school.id)}
                                      title="O‘chirish"
                                      className="p-2 rounded-lg border border-[#fecaca] text-[#b91c1c] hover:bg-[#fef2f2] cursor-pointer"
                                    >
                                      <Trash2 className="w-3.5 h-3.5" />
                                    </button>
                                  )}
                                </div>
                              </td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  </div>
                </div>
              )}

              {/* TAB 4: WORK TYPES */}
              {activeTab === 'types' && (
                <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
                  <div className="lg:col-span-5 bg-white rounded-2xl border border-[#e4e9e5] p-6">
                    <h2 className="font-display text-lg font-bold text-[#111815] mb-1">
                      {editingType ? 'Ish turini tahrirlash' : 'Yangi ish turi qo‘shish'}
                    </h2>
                    <p className="text-xs text-[#526059] mb-5">
                      Ball o‘zgartirilsa, shu turdagi tasdiqlangan ishlar reytingi avtomatik
                      yangilanadi
                    </p>

                    <form onSubmit={handleSaveWorkType} className="space-y-4">
                      <div>
                        <label className="block text-xs font-medium text-[#111815] mb-1.5">
                          Nomi
                        </label>
                        <input
                          type="text"
                          value={tName}
                          onChange={(e) => setTName(e.target.value)}
                          placeholder="Masalan: Quyosh paneli o‘rnatish"
                          required
                          className="w-full h-10 px-3.5 rounded-xl border border-[#d6ded8] text-sm"
                        />
                      </div>
                      <div className="grid grid-cols-2 gap-3">
                        <div>
                          <label className="block text-xs font-medium text-[#111815] mb-1.5">
                            Ball
                          </label>
                          <input
                            type="number"
                            min={1}
                            max={500}
                            value={tPoints}
                            onChange={(e) => setTPoints(e.target.value)}
                            required
                            className="w-full h-10 px-3.5 rounded-xl border border-[#d6ded8] text-sm font-mono"
                          />
                        </div>
                        <div>
                          <label className="block text-xs font-medium text-[#111815] mb-1.5">
                            Ikonka
                          </label>
                          <select
                            value={tIcon}
                            onChange={(e) => setTIcon(e.target.value)}
                            className="w-full h-10 px-3 rounded-xl border border-[#d6ded8] text-sm bg-white"
                          >
                            {ICON_OPTIONS.map((opt) => (
                              <option key={opt.value} value={opt.value}>
                                {opt.label}
                              </option>
                            ))}
                          </select>
                        </div>
                      </div>
                      <div>
                        <label className="block text-xs font-medium text-[#111815] mb-1.5">
                          Statistika toifasi
                        </label>
                        <select
                          value={tMetric}
                          onChange={(e) =>
                            setTMetric(e.target.value as 'trees' | 'paper' | 'general')
                          }
                          className="w-full h-10 px-3 rounded-xl border border-[#d6ded8] text-sm bg-white"
                        >
                          <option value="general">Umumiy ekologik ish</option>
                          <option value="trees">Ekilgan daraxtlar hisobiga qo‘shilsin</option>
                          <option value="paper">
                            Yig‘ilgan makulatura (kg) hisobiga qo‘shilsin
                          </option>
                        </select>
                      </div>

                      <div className="flex items-center gap-2.5 pt-2">
                        <button
                          type="submit"
                          className="flex-1 h-10 rounded-xl bg-[#15803d] hover:bg-[#166534] text-white text-xs font-medium cursor-pointer"
                        >
                          {editingType ? 'Saqlash' : 'Qo‘shish'}
                        </button>
                        {editingType && (
                          <button
                            type="button"
                            onClick={resetTypeForm}
                            className="h-10 px-4 rounded-xl border border-[#dce3de] text-xs font-medium text-[#526059] cursor-pointer"
                          >
                            Bekor
                          </button>
                        )}
                      </div>
                    </form>
                  </div>

                  <div className="lg:col-span-7 bg-white rounded-2xl border border-[#e4e9e5] overflow-hidden">
                    <div className="px-6 py-4 border-b border-[#eef1ef]">
                      <h2 className="font-display text-base font-bold text-[#111815]">
                        Mavjud ish turlari va ballari
                      </h2>
                    </div>
                    <div className="divide-y divide-[#eef1ef]">
                      {typesList.map((wt) => (
                        <div
                          key={wt.id}
                          className="px-6 py-4 flex items-center justify-between gap-4 hover:bg-[#fafbfa]"
                        >
                          <div className="flex items-center gap-3 min-w-0">
                            <DuotoneIconFrame size="sm">
                              <WorkTypeIcon icon={wt.icon} className="w-5 h-5" />
                            </DuotoneIconFrame>
                            <div className="min-w-0">
                              <div className="text-sm font-semibold text-[#111815] truncate">
                                {wt.name}
                              </div>
                              <div className="text-xs text-[#526059]">
                                {wt.metricKind === 'trees'
                                  ? 'Daraxtlar statistikasi'
                                  : wt.metricKind === 'paper'
                                    ? 'Makulatura statistikasi'
                                    : 'Umumiy ishlar'}
                              </div>
                            </div>
                          </div>

                          <div className="flex items-center gap-3 shrink-0">
                            <span className="font-mono text-sm font-semibold text-[#15803d] tabular-nums">
                              +{wt.points} ball
                            </span>
                            <button
                              type="button"
                              onClick={() => startEditType(wt)}
                              className="p-2 rounded-lg border border-[#e4e9e5] text-[#526059] hover:text-[#111815] cursor-pointer"
                              title="Tahrirlash"
                            >
                              <Pencil className="w-3.5 h-3.5" />
                            </button>
                          </div>
                        </div>
                      ))}
                    </div>
                  </div>
                </div>
              )}
            </motion.div>
          </AnimatePresence>
        </main>
      </div>

      <WorkDetailModal work={previewWork} onClose={() => setPreviewWork(null)} />
    </div>
  );
}
