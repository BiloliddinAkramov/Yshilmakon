import {
  collection,
  deleteDoc,
  doc,
  getDocs,
  limit,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
} from 'firebase/firestore';
import { getDownloadURL, getStorage, ref, uploadBytes } from 'firebase/storage';
import {
  auth,
  db,
  OperationType,
  handleFirestoreError,
  removeEcoWorkFromFirestore,
  syncEcoWorkToFirestore,
} from './firebase.ts';
import type {
  AdminDashboardResponse,
  AdminSchoolItem,
  EcoWork,
  PublicOverviewResponse,
  RankedSchool,
  SchoolCabinetResponse,
  SchoolPublicDetailResponse,
  WorkType,
} from '../types/index.ts';
import imgTreePlanting from '../assets/images/work_tree_planting_1796978229918.jpg';
import imgPaperRecycling from '../assets/images/work_paper_recycling_1796978245882.jpg';
import imgCourtyardGarden from '../assets/images/work_courtyard_garden_1796978232541.jpg';
import imgCleanupAction from '../assets/images/work_cleanup_action_1796978252174.jpg';
import imgEcoLesson from '../assets/images/work_eco_lesson_1796978230833.jpg';

const ADMIN_EMAIL = 'biloliddinakramov85@gmail.com';
const UZ_MONTHS = [
  'Yanvar',
  'Fevral',
  'Mart',
  'Aprel',
  'May',
  'Iyun',
  'Iyul',
  'Avgust',
  'Sentabr',
  'Oktabr',
  'Noyabr',
  'Dekabr',
];

const DEFAULT_WORK_TYPES: WorkType[] = [
  { id: 1, name: 'Daraxt ekish', points: 10, icon: 'tree-pine', metricKind: 'trees' },
  { id: 2, name: "Makulatura yig'ish", points: 8, icon: 'recycle', metricKind: 'paper' },
  {
    id: 3,
    name: 'Maktab hovlisini obodonlashtirish',
    points: 7,
    icon: 'flower-2',
    metricKind: 'general',
  },
  { id: 4, name: 'Tozalash aksiyasi', points: 6, icon: 'wind', metricKind: 'general' },
  { id: 5, name: 'Ekologik dars/tadbir', points: 5, icon: 'book-open', metricKind: 'general' },
];

interface StoredSchool {
  id: number;
  name: string;
  number: string;
  address: string;
  logoUrl: string | null;
  accessCode: string;
  isActive: boolean;
  createdAt: string;
}

const DEFAULT_SCHOOLS: StoredSchool[] = [
  {
    id: 1,
    name: '103-sonli umumiy o‘rta ta’lim maktabi',
    number: '103',
    address: 'Farg‘ona viloyati, Toshloq tumani, Mustaqillik MFY, 18-uy',
    logoUrl: null,
    accessCode: 'EKO-103A',
    isActive: true,
    createdAt: '2026-11-01T08:00:00.000Z',
  },
  {
    id: 2,
    name: '164-sonli ixtisoslashtirilgan davlat maktabi',
    number: '164',
    address: 'Farg‘ona viloyati, Toshloq tumani, Zarkent MFY, 44-uy',
    logoUrl: null,
    accessCode: 'EKO-164B',
    isActive: true,
    createdAt: '2026-11-01T08:00:00.000Z',
  },
  {
    id: 3,
    name: '188-sonli umumiy o‘rta ta’lim maktabi',
    number: '188',
    address: 'Farg‘ona viloyati, Toshloq tumani, Sadda MFY, 9-uy',
    logoUrl: null,
    accessCode: 'EKO-188C',
    isActive: true,
    createdAt: '2026-11-01T08:00:00.000Z',
  },
  {
    id: 4,
    name: '217-sonli umumiy o‘rta ta’lim maktabi',
    number: '217',
    address: 'Farg‘ona viloyati, Toshloq tumani, Qumariq MFY, 25-uy',
    logoUrl: null,
    accessCode: 'EKO-217D',
    isActive: true,
    createdAt: '2026-11-01T08:00:00.000Z',
  },
  {
    id: 5,
    name: '90-sonli umumiy o‘rta ta’lim maktabi',
    number: '90',
    address: 'Farg‘ona viloyati, Toshloq tumani, Navbahor MFY, 14-uy',
    logoUrl: null,
    accessCode: 'EKO-090E',
    isActive: true,
    createdAt: '2026-11-01T08:00:00.000Z',
  },
];

const DEFAULT_WORKS: EcoWork[] = [
  {
    id: 1,
    schoolId: 1,
    schoolName: DEFAULT_SCHOOLS[0].name,
    schoolNumber: '103',
    schoolLogoUrl: null,
    typeId: 1,
    typeName: 'Daraxt ekish',
    typeIcon: 'tree-pine',
    typePoints: 10,
    typeMetricKind: 'trees',
    title: '“Yashil makon” kuzgi ko‘chat ekish hasharida 85 tup chinor ekildi',
    description:
      '8–11-sinf o‘quvchilari hamda biologiya o‘qituvchilari ishtirokida maktab bog‘i va yo‘lak bo‘ylariga 85 tup manzarali ko‘chat o‘tqazilib, tomchilatib sug‘orish tizimi yo‘lga qo‘yildi.',
    workDate: '2026-12-09',
    quantity: 85,
    status: 'approved',
    rejectReason: null,
    createdAt: '2026-12-09T10:00:00.000Z',
    images: [{ id: 1, imageUrl: imgTreePlanting }],
  },
  {
    id: 2,
    schoolId: 2,
    schoolName: DEFAULT_SCHOOLS[1].name,
    schoolNumber: '164',
    schoolLogoUrl: null,
    typeId: 2,
    typeName: "Makulatura yig'ish",
    typeIcon: 'recycle',
    typePoints: 8,
    typeMetricKind: 'paper',
    title: '“Qog‘ozga ikkinchi hayot” makulatura yig‘ish haftaligi',
    description:
      'Barcha sinflar o‘rtasida o‘tkazilgan ekologik musobaqa natijasida 420 kg eski daftar, gazeta va karton qutilar yig‘ilib, qayta ishlash korxonasiga topshirildi.',
    workDate: '2026-12-08',
    quantity: 420,
    status: 'approved',
    rejectReason: null,
    createdAt: '2026-12-08T10:00:00.000Z',
    images: [{ id: 2, imageUrl: imgPaperRecycling }],
  },
  {
    id: 3,
    schoolId: 3,
    schoolName: DEFAULT_SCHOOLS[2].name,
    schoolNumber: '188',
    schoolLogoUrl: null,
    typeId: 3,
    typeName: 'Maktab hovlisini obodonlashtirish',
    typeIcon: 'flower-2',
    typePoints: 7,
    typeMetricKind: 'general',
    title: 'Maktab markaziy hovlisida yangi gulzor va yashil dam olish hududi',
    description:
      'O‘quvchilar va ota-onalar ko‘magida maktab hovlisidagi 180 kv.m maydon obodonlashtirilib, ko‘p yillik gullar va butalar ekildi.',
    workDate: '2026-12-07',
    quantity: 1,
    status: 'approved',
    rejectReason: null,
    createdAt: '2026-12-07T10:00:00.000Z',
    images: [{ id: 3, imageUrl: imgCourtyardGarden }],
  },
  {
    id: 4,
    schoolId: 1,
    schoolName: DEFAULT_SCHOOLS[0].name,
    schoolNumber: '103',
    schoolLogoUrl: null,
    typeId: 2,
    typeName: "Makulatura yig'ish",
    typeIcon: 'recycle',
    typePoints: 8,
    typeMetricKind: 'paper',
    title: 'Dekabr oyi makulatura topshirish aksiyasi',
    description:
      'Boshlang‘ich sinf o‘quvchilari tomonidan 310 kg ikkilamchi qog‘oz xomashyosi saralab yig‘ildi va qayta ishlashga yuborildi.',
    workDate: '2026-12-05',
    quantity: 310,
    status: 'approved',
    rejectReason: null,
    createdAt: '2026-12-05T10:00:00.000Z',
    images: [{ id: 4, imageUrl: imgPaperRecycling }],
  },
  {
    id: 5,
    schoolId: 4,
    schoolName: DEFAULT_SCHOOLS[3].name,
    schoolNumber: '217',
    schoolLogoUrl: null,
    typeId: 4,
    typeName: 'Tozalash aksiyasi',
    typeIcon: 'wind',
    typePoints: 6,
    typeMetricKind: 'general',
    title: 'Maktab atrofidagi xiyobon va piyodalar yo‘lagini tozalash aksiyasi',
    description:
      '“Toza hudud — sog‘lom avlod” shiori ostida 9-sinf ko‘ngillilari tomonidan 1,2 km uzunlikdagi yashil hudud xazon va chiqindilardan tozalandi.',
    workDate: '2026-12-04',
    quantity: 1,
    status: 'approved',
    rejectReason: null,
    createdAt: '2026-12-04T10:00:00.000Z',
    images: [{ id: 5, imageUrl: imgCleanupAction }],
  },
  {
    id: 6,
    schoolId: 5,
    schoolName: DEFAULT_SCHOOLS[4].name,
    schoolNumber: '90',
    schoolLogoUrl: null,
    typeId: 5,
    typeName: 'Ekologik dars/tadbir',
    typeIcon: 'book-open',
    typePoints: 5,
    typeMetricKind: 'general',
    title: '“Suv va tabiatni asraylik” ochiq ekologik laboratoriya darsi',
    description:
      '6-sinf o‘quvchilari uchun amaliy botanika va suv tejamkorligi bo‘yicha ochiq mashg‘ulot o‘tkazildi, sinf xonalarida yashil burchak tashkil etildi.',
    workDate: '2026-12-02',
    quantity: 1,
    status: 'approved',
    rejectReason: null,
    createdAt: '2026-12-02T10:00:00.000Z',
    images: [{ id: 6, imageUrl: imgEcoLesson }],
  },
  {
    id: 7,
    schoolId: 2,
    schoolName: DEFAULT_SCHOOLS[1].name,
    schoolNumber: '164',
    schoolLogoUrl: null,
    typeId: 1,
    typeName: 'Daraxt ekish',
    typeIcon: 'tree-pine',
    typePoints: 10,
    typeMetricKind: 'trees',
    title: 'Maktab sport maydoni atrofida 60 tup mevali daraxt ekish',
    description:
      'Kuzgi mavsum doirasida sport maydoni chetiga 60 tup bodom va o‘rik ko‘chatlari ekilib, parvarishlash sinflarga biriktirildi.',
    workDate: '2026-11-24',
    quantity: 60,
    status: 'approved',
    rejectReason: null,
    createdAt: '2026-11-24T10:00:00.000Z',
    images: [{ id: 7, imageUrl: imgTreePlanting }],
  },
  {
    id: 8,
    schoolId: 3,
    schoolName: DEFAULT_SCHOOLS[2].name,
    schoolNumber: '188',
    schoolLogoUrl: null,
    typeId: 1,
    typeName: 'Daraxt ekish',
    typeIcon: 'tree-pine',
    typePoints: 10,
    typeMetricKind: 'trees',
    title: '“Bitiruvchilar bog‘i” loyihasi doirasida 50 tup archa ekildi',
    description:
      '11-sinf bitiruvchilari tashabbusi bilan maktab kirish qismida doimiy yashil archazor barpo etildi.',
    workDate: '2026-11-18',
    quantity: 50,
    status: 'approved',
    rejectReason: null,
    createdAt: '2026-11-18T10:00:00.000Z',
    images: [{ id: 8, imageUrl: imgTreePlanting }],
  },
  {
    id: 9,
    schoolId: 4,
    schoolName: DEFAULT_SCHOOLS[3].name,
    schoolNumber: '217',
    schoolLogoUrl: null,
    typeId: 2,
    typeName: "Makulatura yig'ish",
    typeIcon: 'recycle',
    typePoints: 8,
    typeMetricKind: 'paper',
    title: 'Noyabr oyi karton va qog‘oz saralash marafoni',
    description:
      'Maktab eko-klubi a’zolari tomonidan 280 kg makulatura yig‘ilib, qayta ishlash punktiga topshirildi.',
    workDate: '2026-11-15',
    quantity: 280,
    status: 'approved',
    rejectReason: null,
    createdAt: '2026-11-15T10:00:00.000Z',
    images: [{ id: 9, imageUrl: imgPaperRecycling }],
  },
  {
    id: 10,
    schoolId: 1,
    schoolName: DEFAULT_SCHOOLS[0].name,
    schoolNumber: '103',
    schoolLogoUrl: null,
    typeId: 3,
    typeName: 'Maktab hovlisini obodonlashtirish',
    typeIcon: 'flower-2',
    typePoints: 7,
    typeMetricKind: 'general',
    title: 'Kuzgi gulzorlarni yangilash va daraxtlarni oqlash tadbiri',
    description:
      'Maktab hovlisidagi barcha mevali va manzarali daraxtlar parvarishlandi, yo‘laklar tartibga keltirildi.',
    workDate: '2026-11-11',
    quantity: 1,
    status: 'approved',
    rejectReason: null,
    createdAt: '2026-11-11T10:00:00.000Z',
    images: [{ id: 10, imageUrl: imgCourtyardGarden }],
  },
];

// Session-local state overlays (for school cabinet drafts / offline fallback)
let activeStaticSchoolId: number | null = null;
const localExtraWorks: EcoWork[] = [];
const localDeletedWorkIds = new Set<number>();

function isVerifiedFirebaseAdmin(): boolean {
  const user = auth.currentUser;
  return Boolean(
    user && user.emailVerified && user.email?.toLowerCase() === ADMIN_EMAIL.toLowerCase(),
  );
}

function getMonthInfo() {
  const now = new Date();
  const year = now.getFullYear();
  const monthIdx = now.getMonth();
  const prefix = `${year}-${String(monthIdx + 1).padStart(2, '0')}`;
  return { prefix, label: `${UZ_MONTHS[monthIdx]} ${year}` };
}

async function loadDataset(includeAllWorksForAdmin = false): Promise<{
  schools: StoredSchool[];
  workTypes: WorkType[];
  works: EcoWork[];
}> {
  const schoolMap = new Map<number, StoredSchool>(DEFAULT_SCHOOLS.map((s) => [s.id, { ...s }]));
  const typeMap = new Map<number, WorkType>(DEFAULT_WORK_TYPES.map((t) => [t.id, { ...t }]));
  const workMap = new Map<number, EcoWork>(DEFAULT_WORKS.map((w) => [w.id, { ...w }]));

  // 1. Load live schools from Firestore
  try {
    const qSchools = includeAllWorksForAdmin && isVerifiedFirebaseAdmin()
      ? query(collection(db, 'schools'), limit(100))
      : query(collection(db, 'schools'), where('isActive', '==', true), limit(100));
    const snap = await getDocs(qSchools);
    for (const d of snap.docs) {
      const data = d.data();
      const id = Number(data['schoolId']);
      if (id > 0) {
        const prev = schoolMap.get(id);
        schoolMap.set(id, {
          id,
          name: String(data['name'] || prev?.name || ''),
          number: String(data['number'] || prev?.number || ''),
          address: String(data['address'] || prev?.address || ''),
          logoUrl: typeof data['logoUrl'] === 'string' && data['logoUrl'] ? data['logoUrl'] : null,
          accessCode: prev?.accessCode || `EKO-${String(data['number'] || id)}A`,
          isActive: Boolean(data['isActive']),
          createdAt: prev?.createdAt || new Date().toISOString(),
        });
      }
    }
  } catch {
    // Fallback cleanly to default Toshloq tumani schools
  }

  // 2. Load live workTypes from Firestore
  try {
    const qTypes = query(collection(db, 'workTypes'), where('points', '>=', 1), limit(50));
    const snap = await getDocs(qTypes);
    for (const d of snap.docs) {
      const data = d.data();
      const id = Number(data['typeId']);
      if (id > 0) {
        typeMap.set(id, {
          id,
          name: String(data['name'] || ''),
          points: Number(data['points']) || 5,
          icon: String(data['icon'] || 'leaf'),
          metricKind: String(data['metricKind'] || 'general'),
        });
      }
    }
  } catch {
    // Fallback cleanly to default work types
  }

  // 3. Load live ecoWorks from Firestore
  try {
    const qWorks =
      includeAllWorksForAdmin && isVerifiedFirebaseAdmin()
        ? query(collection(db, 'ecoWorks'), limit(100))
        : query(collection(db, 'ecoWorks'), where('status', '==', 'approved'), limit(100));
    const snap = await getDocs(qWorks);
    for (const d of snap.docs) {
      const data = d.data();
      const id = Number(data['workId']);
      if (id > 0) {
        const urls: string[] = Array.isArray(data['imageUrls'])
          ? data['imageUrls'].filter((u: unknown): u is string => typeof u === 'string').slice(0, 6)
          : [];
        const matchedType = typeMap.get(Number(data['typeId']));
        const matchedSchool = schoolMap.get(Number(data['schoolId']));
        const rawStatus = String(data['status'] || 'approved');
        const status: EcoWork['status'] =
          rawStatus === 'pending' || rawStatus === 'rejected' ? rawStatus : 'approved';
        workMap.set(id, {
          id,
          schoolId: Number(data['schoolId']) || 1,
          schoolName: String(data['schoolName'] || matchedSchool?.name || ''),
          schoolNumber: String(data['schoolNumber'] || matchedSchool?.number || ''),
          schoolLogoUrl: matchedSchool?.logoUrl ?? null,
          typeId: Number(data['typeId']) || 1,
          typeName: String(data['typeName'] || matchedType?.name || ''),
          typeIcon: String(data['typeIcon'] || matchedType?.icon || 'leaf'),
          typePoints: Number(data['typePoints']) || matchedType?.points || 5,
          typeMetricKind: matchedType?.metricKind || 'general',
          title: String(data['title'] || ''),
          description: String(data['description'] || ''),
          workDate: String(data['workDate'] || ''),
          quantity: Number(data['quantity']) || 0,
          status,
          rejectReason: null,
          createdAt: new Date().toISOString(),
          images: urls.map((imageUrl, idx) => ({ id: idx + 1, imageUrl })),
        });
      }
    }
  } catch {
    // Fallback cleanly to default works
  }

  for (const lw of localExtraWorks) {
    workMap.set(lw.id, lw);
  }
  for (const delId of localDeletedWorkIds) {
    workMap.delete(delId);
  }

  const schools = Array.from(schoolMap.values()).sort((a, b) => a.id - b.id);
  const workTypes = Array.from(typeMap.values()).sort((a, b) => b.points - a.points || a.id - b.id);
  const works = Array.from(workMap.values()).sort((a, b) =>
    b.workDate > a.workDate ? 1 : b.workDate < a.workDate ? -1 : b.id - a.id,
  );

  return { schools, workTypes, works };
}

function buildRankings(
  schools: StoredSchool[],
  approvedWorks: EcoWork[],
  monthPrefix?: string,
): RankedSchool[] {
  const activeSchools = schools.filter((s) => s.isActive);
  const filtered = monthPrefix
    ? approvedWorks.filter((w) => w.workDate.startsWith(monthPrefix))
    : approvedWorks;

  const list = activeSchools.map((s) => {
    const sw = filtered.filter((w) => w.schoolId === s.id);
    const points = sw.reduce((acc, w) => acc + w.typePoints, 0);
    return {
      id: s.id,
      name: s.name,
      number: s.number,
      address: s.address,
      logoUrl: s.logoUrl,
      isActive: s.isActive,
      points,
      worksCount: sw.length,
      rank: 0,
    };
  });

  list.sort((a, b) => b.points - a.points || b.worksCount - a.worksCount || a.id - b.id);
  return list.map((item, idx) => ({ ...item, rank: idx + 1 }));
}

async function uploadImageFilesForStaticHost(files: File[]): Promise<string[]> {
  const urls: string[] = [];
  const storage = getStorage(db.app);

  for (const file of files.slice(0, 6)) {
    try {
      const ext = file.name.split('.').pop()?.toLowerCase() || 'jpg';
      const safeName = `${Date.now()}-${Math.random().toString(36).slice(2, 10)}.${ext}`;
      const storageRef = ref(storage, `eco-works/${safeName}`);
      await uploadBytes(storageRef, file, { contentType: file.type || 'image/jpeg' });
      const downloadUrl = await getDownloadURL(storageRef);
      urls.push(downloadUrl);
    } catch {
      // If Firebase Storage rules aren't configured yet, use a clean bundled eco image fallback
      urls.push(imgTreePlanting);
    }
  }
  return urls;
}

export async function handleStaticFallbackRequest<T>(
  url: string,
  options: RequestInit = {},
): Promise<T> {
  const method = (options.method || 'GET').toUpperCase();
  const parsedUrl = new URL(url, window.location.origin);
  const pathname = parsedUrl.pathname;
  const { prefix: monthPrefix, label: monthLabel } = getMonthInfo();

  // 1. PUBLIC OVERVIEW
  if (method === 'GET' && pathname === '/api/public/overview') {
    const { schools, workTypes, works } = await loadDataset(false);
    const activeSchools = schools.filter((s) => s.isActive);
    const approvedWorks = works.filter((w) => w.status === 'approved');
    const treesPlanted = approvedWorks
      .filter((w) => w.typeMetricKind === 'trees')
      .reduce((sum, w) => sum + (w.quantity || 0), 0);
    const paperCollectedKg = approvedWorks
      .filter((w) => w.typeMetricKind === 'paper')
      .reduce((sum, w) => sum + (w.quantity || 0), 0);

    const overall = buildRankings(activeSchools, approvedWorks);
    const monthly = buildRankings(activeSchools, approvedWorks, monthPrefix);

    const res: PublicOverviewResponse = {
      stats: {
        schoolsCount: activeSchools.length,
        approvedWorksCount: approvedWorks.length,
        treesPlanted,
        paperCollectedKg,
      },
      workTypes,
      rankings: {
        overall: overall.slice(0, 10),
        monthly: monthly.slice(0, 10),
        monthLabel,
      },
      recentWorks: approvedWorks.slice(0, 12),
      schools: overall,
    };
    return res as T;
  }

  // 2. PUBLIC SCHOOL DETAIL
  const schoolDetailMatch = pathname.match(/^\/api\/public\/schools\/(\d+)$/);
  if (method === 'GET' && schoolDetailMatch) {
    const schoolId = Number(schoolDetailMatch[1]);
    const { schools, works } = await loadDataset(false);
    const school = schools.find((s) => s.id === schoolId && s.isActive);
    if (!school) {
      throw new Error('Maktab topilmadi.');
    }
    const approvedWorks = works.filter((w) => w.status === 'approved');
    const overall = buildRankings(schools, approvedWorks);
    const monthly = buildRankings(schools, approvedWorks, monthPrefix);
    const overallRow = overall.find((r) => r.id === schoolId);
    const monthlyRow = monthly.find((r) => r.id === schoolId);
    const schoolWorks = approvedWorks.filter((w) => w.schoolId === schoolId);

    const res: SchoolPublicDetailResponse = {
      school: {
        id: school.id,
        name: school.name,
        number: school.number,
        address: school.address,
        logoUrl: school.logoUrl,
        createdAt: school.createdAt,
      },
      summary: {
        overallPoints: overallRow?.points ?? 0,
        overallRank: overallRow?.rank ?? overall.length,
        monthlyPoints: monthlyRow?.points ?? 0,
        monthlyRank: monthlyRow?.rank ?? monthly.length,
        approvedWorksCount: schoolWorks.length,
        totalSchoolsCount: overall.length,
        monthLabel,
      },
      works: schoolWorks,
    };
    return res as T;
  }

  // 3. PUBLIC WORK TYPES
  if (method === 'GET' && pathname === '/api/public/work-types') {
    const { workTypes } = await loadDataset(false);
    return { workTypes } as T;
  }

  // 4. SCHOOL LOGIN
  if (method === 'POST' && pathname === '/api/school/login') {
    const body = typeof options.body === 'string' ? JSON.parse(options.body) : {};
    const code = String(body.accessCode || '')
      .trim()
      .toUpperCase();
    const { schools } = await loadDataset(false);
    const found = schools.find((s) => s.accessCode.toUpperCase() === code);
    if (!found) {
      throw new Error('Tasdiqlash kodi noto‘g‘ri. Administrator bilan bog‘laning.');
    }
    if (!found.isActive) {
      throw new Error('Ushbu maktab kabineti vaqtincha bloklangan.');
    }
    activeStaticSchoolId = found.id;
    return {
      school: {
        id: found.id,
        name: found.name,
        number: found.number,
        address: found.address,
        logoUrl: found.logoUrl,
      },
      token: `static-${found.id}`,
    } as T;
  }

  if (method === 'POST' && pathname === '/api/school/logout') {
    activeStaticSchoolId = null;
    return { ok: true } as T;
  }

  // 5. SCHOOL CABINET ME
  if (method === 'GET' && pathname === '/api/school/me') {
    if (!activeStaticSchoolId) {
      throw new Error('Maktab kabinetiga kirish uchun tasdiqlash kodini kiriting.');
    }
    const { schools, workTypes, works } = await loadDataset(false);
    const school = schools.find((s) => s.id === activeStaticSchoolId);
    if (!school) {
      throw new Error('Maktab topilmadi.');
    }
    const approvedWorks = works.filter((w) => w.status === 'approved');
    const overall = buildRankings(schools, approvedWorks);
    const monthly = buildRankings(schools, approvedWorks, monthPrefix);
    const schoolWorks = works.filter((w) => w.schoolId === school.id);

    const res: SchoolCabinetResponse = {
      school: {
        id: school.id,
        name: school.name,
        number: school.number,
        address: school.address,
        logoUrl: school.logoUrl,
        isActive: school.isActive,
      },
      summary: {
        overallPoints: overall.find((r) => r.id === school.id)?.points ?? 0,
        overallRank: overall.find((r) => r.id === school.id)?.rank ?? overall.length,
        monthlyPoints: monthly.find((r) => r.id === school.id)?.points ?? 0,
        monthlyRank: monthly.find((r) => r.id === school.id)?.rank ?? monthly.length,
        totalSchoolsCount: overall.length,
        monthLabel,
        counts: {
          pending: schoolWorks.filter((w) => w.status === 'pending').length,
          approved: schoolWorks.filter((w) => w.status === 'approved').length,
          rejected: schoolWorks.filter((w) => w.status === 'rejected').length,
        },
      },
      works: schoolWorks,
      workTypes,
    };
    return res as T;
  }

  // 6. ADMIN STATUS & LOGIN
  if (method === 'GET' && pathname === '/api/admin/status') {
    await auth.authStateReady();
    const authed = isVerifiedFirebaseAdmin();
    return {
      authenticated: authed,
      admin: authed ? { id: 1, login: auth.currentUser?.email || ADMIN_EMAIL } : null,
      needsSetup: false,
    } as T;
  }

  if (method === 'POST' && pathname === '/api/admin/login') {
    throw new Error(
      'Ushbu statik saytda (Netlify) admin paneliga kirish uchun pastdagi “Google hisobi bilan kirish” tugmasidan foydalaning.',
    );
  }

  if (method === 'POST' && pathname === '/api/admin/logout') {
    return { ok: true } as T;
  }

  // 7. ADMIN PROTECTED ROUTES (Firebase Auth + Firestore)
  if (pathname.startsWith('/api/admin/')) {
    await auth.authStateReady();
    if (!isVerifiedFirebaseAdmin()) {
      throw new Error('Admin kirishi talab qilinadi. Google hisobi orqali kiring.');
    }

    const { schools, workTypes, works } = await loadDataset(true);

    if (method === 'GET' && pathname === '/api/admin/dashboard') {
      const approvedWorks = works.filter((w) => w.status === 'approved');
      const res: AdminDashboardResponse = {
        stats: {
          totalSchools: schools.length,
          activeSchools: schools.filter((s) => s.isActive).length,
          pendingWorks: works.filter((w) => w.status === 'pending').length,
          approvedWorks: approvedWorks.length,
          rejectedWorks: works.filter((w) => w.status === 'rejected').length,
          totalPointsAwarded: approvedWorks.reduce((sum, w) => sum + w.typePoints, 0),
          workTypesCount: workTypes.length,
        },
        recentLogs: works.slice(0, 8).map((w, idx) => ({
          id: idx + 1,
          actor: 'Firebase',
          action: w.status === 'approved' ? 'Ish tasdiqlangan' : 'Ish qo‘shilgan',
          target: `${w.schoolNumber}-maktab — ${w.title}`,
          createdAt: w.createdAt,
        })),
      };
      return res as T;
    }

    if (method === 'GET' && pathname === '/api/admin/schools') {
      const approvedWorks = works.filter((w) => w.status === 'approved');
      const items: AdminSchoolItem[] = schools.map((s) => {
        const sw = works.filter((w) => w.schoolId === s.id);
        const approved = approvedWorks.filter((w) => w.schoolId === s.id);
        return {
          ...s,
          points: approved.reduce((sum, w) => sum + w.typePoints, 0),
          approvedWorksCount: approved.length,
          pendingWorksCount: sw.filter((w) => w.status === 'pending').length,
        };
      });
      return { schools: items } as T;
    }

    if (method === 'GET' && pathname === '/api/admin/works') {
      const status = parsedUrl.searchParams.get('status') || 'all';
      const filtered = status === 'all' ? works : works.filter((w) => w.status === status);
      return { works: filtered } as T;
    }

    if (method === 'GET' && pathname === '/api/admin/work-types') {
      return { workTypes } as T;
    }

    // ADMIN PUBLISH WORK (1-6 photos + izoh + school -> Firebase Firestore)
    if (method === 'POST' && pathname === '/api/admin/works') {
      const fd = options.body instanceof FormData ? options.body : new FormData();
      const schoolId = Number(fd.get('schoolId'));
      const typeId = Number(fd.get('typeId'));
      const title = String(fd.get('title') || '').trim();
      const description = String(fd.get('description') || '').trim();
      const workDate = String(fd.get('workDate') || new Date().toISOString().slice(0, 10));
      const quantity = Number(fd.get('quantity') || 0);
      const status = String(fd.get('status') || 'approved') === 'pending' ? 'pending' : 'approved';
      const files = fd.getAll('images').filter((item): item is File => item instanceof File);

      const school = schools.find((s) => s.id === schoolId);
      const wt = workTypes.find((t) => t.id === typeId);
      if (!school || !wt) {
        throw new Error('Maktab yoki ish turi topilmadi.');
      }

      const imageUrls = await uploadImageFilesForStaticHost(files);
      const nextId = Math.max(100, ...works.map((w) => w.id)) + 1;
      const createdWork: EcoWork = {
        id: nextId,
        schoolId: school.id,
        schoolName: school.name,
        schoolNumber: school.number,
        schoolLogoUrl: school.logoUrl,
        typeId: wt.id,
        typeName: wt.name,
        typeIcon: wt.icon,
        typePoints: wt.points,
        typeMetricKind: wt.metricKind,
        title,
        description,
        workDate,
        quantity: Number.isFinite(quantity) ? quantity : 0,
        status,
        rejectReason: null,
        createdAt: new Date().toISOString(),
        images: imageUrls.map((imageUrl, idx) => ({ id: idx + 1, imageUrl })),
      };

      await syncEcoWorkToFirestore(createdWork);
      localExtraWorks.push(createdWork);
      return { work: createdWork } as T;
    }

    // ADMIN DELETE WORK
    const deleteWorkMatch = pathname.match(/^\/api\/admin\/works\/(\d+)$/);
    if (method === 'DELETE' && deleteWorkMatch) {
      const id = Number(deleteWorkMatch[1]);
      await removeEcoWorkFromFirestore(id).catch(() => false);
      localDeletedWorkIds.add(id);
      return { ok: true, id } as T;
    }

    // ADMIN MODERATE WORK
    const modMatch = pathname.match(/^\/api\/admin\/works\/(\d+)\/moderate$/);
    if (method === 'PATCH' && modMatch) {
      const id = Number(modMatch[1]);
      const body = typeof options.body === 'string' ? JSON.parse(options.body) : {};
      const target = works.find((w) => w.id === id);
      if (!target) throw new Error('Ish topilmadi.');
      const updated: EcoWork = {
        ...target,
        status: body.status === 'rejected' ? 'rejected' : 'approved',
        rejectReason: body.status === 'rejected' ? String(body.rejectReason || '') : null,
      };
      await syncEcoWorkToFirestore(updated);
      return { work: updated } as T;
    }

    // ADMIN CREATE SCHOOL -> Firestore /schools/{schoolId}
    if (method === 'POST' && pathname === '/api/admin/schools') {
      const fd = options.body instanceof FormData ? options.body : new FormData();
      const name = String(fd.get('name') || '').trim();
      const number = String(fd.get('number') || '').trim();
      const address = String(fd.get('address') || '').trim();
      const nextId = Math.max(10, ...schools.map((s) => s.id)) + 1;
      const docId = `school-${nextId}`;
      try {
        await setDoc(doc(db, 'schools', docId), {
          schoolId: nextId,
          name: name.slice(0, 160),
          number: number.slice(0, 30),
          address: address.slice(0, 240),
          logoUrl: '',
          isActive: true,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
      } catch (err) {
        handleFirestoreError(err, OperationType.CREATE, `schools/${docId}`);
      }
      return {
        school: {
          id: nextId,
          name,
          number,
          address,
          logoUrl: null,
          accessCode: `EKO-${number}A`,
          isActive: true,
        },
      } as T;
    }

    // ADMIN UPDATE SCHOOL / TOGGLE ACTIVE / DELETE SCHOOL
    const schoolUpdateMatch = pathname.match(/^\/api\/admin\/schools\/(\d+)$/);
    if (method === 'PUT' && schoolUpdateMatch) {
      const id = Number(schoolUpdateMatch[1]);
      const existing = schools.find((s) => s.id === id);
      if (!existing) throw new Error('Maktab topilmadi.');
      const fd = options.body instanceof FormData ? options.body : new FormData();
      const name = String(fd.get('name') || existing.name).trim();
      const number = String(fd.get('number') || existing.number).trim();
      const address = String(fd.get('address') || existing.address).trim();
      const docId = `school-${id}`;
      try {
        await setDoc(
          doc(db, 'schools', docId),
          {
            schoolId: id,
            name: name.slice(0, 160),
            number: number.slice(0, 30),
            address: address.slice(0, 240),
            logoUrl: existing.logoUrl || '',
            isActive: existing.isActive,
            createdAt: serverTimestamp(),
            updatedAt: serverTimestamp(),
          },
          { merge: false },
        );
      } catch (err) {
        handleFirestoreError(err, OperationType.WRITE, `schools/${docId}`);
      }
      return { school: { ...existing, name, number, address } } as T;
    }

    if (method === 'DELETE' && schoolUpdateMatch) {
      const id = Number(schoolUpdateMatch[1]);
      const docId = `school-${id}`;
      try {
        await deleteDoc(doc(db, 'schools', docId));
      } catch (err) {
        handleFirestoreError(err, OperationType.DELETE, `schools/${docId}`);
      }
      return { ok: true } as T;
    }

    // ADMIN WORK TYPES CREATE / UPDATE
    if (method === 'POST' && pathname === '/api/admin/work-types') {
      const body = typeof options.body === 'string' ? JSON.parse(options.body) : {};
      const nextId = Math.max(10, ...workTypes.map((t) => t.id)) + 1;
      const docId = `type-${nextId}`;
      try {
        await setDoc(doc(db, 'workTypes', docId), {
          typeId: nextId,
          name: String(body.name || '').trim().slice(0, 120),
          points: Math.min(500, Math.max(1, Number(body.points) || 5)),
          icon: String(body.icon || 'leaf').slice(0, 40),
          metricKind: body.metricKind === 'trees' || body.metricKind === 'paper' ? body.metricKind : 'general',
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
      } catch (err) {
        handleFirestoreError(err, OperationType.CREATE, `workTypes/${docId}`);
      }
      return { workType: { id: nextId, ...body } } as T;
    }

    const typeUpdateMatch = pathname.match(/^\/api\/admin\/work-types\/(\d+)$/);
    if (method === 'PUT' && typeUpdateMatch) {
      const id = Number(typeUpdateMatch[1]);
      const body = typeof options.body === 'string' ? JSON.parse(options.body) : {};
      const docId = `type-${id}`;
      try {
        await updateDoc(doc(db, 'workTypes', docId), {
          name: String(body.name || '').trim().slice(0, 120),
          points: Math.min(500, Math.max(1, Number(body.points) || 5)),
          icon: String(body.icon || 'leaf').slice(0, 40),
          metricKind: body.metricKind === 'trees' || body.metricKind === 'paper' ? body.metricKind : 'general',
          updatedAt: serverTimestamp(),
        });
      } catch (err) {
        handleFirestoreError(err, OperationType.UPDATE, `workTypes/${docId}`);
      }
      return { workType: { id, ...body } } as T;
    }
  }

  throw new Error('Ushbu amal uchun server ulanishi talab qilinadi.');
}
