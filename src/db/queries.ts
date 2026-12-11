import crypto from 'node:crypto';
import { and, desc, eq, inArray } from 'drizzle-orm';
import { db } from './index.ts';
import {
  adminActivityLogs,
  admins,
  schools,
  workImages,
  works,
  workTypes,
} from './schema.ts';

export interface RankedSchool {
  id: number;
  name: string;
  number: string;
  address: string;
  logoUrl: string | null;
  isActive: boolean;
  points: number;
  worksCount: number;
  rank: number;
}

export interface WorkWithDetails {
  id: number;
  schoolId: number;
  schoolName: string;
  schoolNumber: string;
  schoolLogoUrl: string | null;
  typeId: number;
  typeName: string;
  typePoints: number;
  typeIcon: string;
  typeMetricKind: string;
  title: string;
  description: string;
  workDate: string;
  quantity: number;
  status: string;
  rejectReason: string | null;
  createdAt: Date;
  images: { id: number; imageUrl: string }[];
}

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

export function getCurrentMonthInfo(): { prefix: string; label: string } {
  const now = new Date();
  const year = now.getFullYear();
  const monthIdx = now.getMonth();
  const monthNum = String(monthIdx + 1).padStart(2, '0');
  return {
    prefix: `${year}-${monthNum}`,
    label: `${UZ_MONTHS[monthIdx]} ${year}`,
  };
}

export function generateAccessCode(schoolNumber: string): string {
  const cleanNum = schoolNumber.replace(/[^0-9A-Za-z]/g, '').slice(0, 4).toUpperCase() || 'MK';
  const rand = crypto.randomBytes(3).toString('hex').slice(0, 4).toUpperCase();
  return `EKO-${cleanNum}-${rand}`;
}

export async function logActivity(actor: string, action: string, target: string): Promise<void> {
  try {
    await db.insert(adminActivityLogs).values({ actor, action, target });
  } catch (error) {
    console.error('Failed to write activity log:', error);
  }
}

function buildRankings(
  allSchools: Array<{
    id: number;
    name: string;
    number: string;
    address: string;
    logoUrl: string | null;
    isActive: boolean;
  }>,
  approvedWorks: Array<{
    schoolId: number;
    workDate: string;
    typePoints: number;
  }>,
  monthPrefix?: string,
): RankedSchool[] {
  const scoreMap = new Map<number, { points: number; count: number }>();

  for (const w of approvedWorks) {
    if (monthPrefix && !w.workDate.startsWith(monthPrefix)) {
      continue;
    }
    const prev = scoreMap.get(w.schoolId) || { points: 0, count: 0 };
    prev.points += w.typePoints;
    prev.count += 1;
    scoreMap.set(w.schoolId, prev);
  }

  const list = allSchools
    .filter((s) => s.isActive)
    .map((s) => {
      const agg = scoreMap.get(s.id) || { points: 0, count: 0 };
      return {
        id: s.id,
        name: s.name,
        number: s.number,
        address: s.address,
        logoUrl: s.logoUrl,
        isActive: s.isActive,
        points: agg.points,
        worksCount: agg.count,
        rank: 0,
      };
    })
    .sort((a, b) => {
      if (b.points !== a.points) return b.points - a.points;
      if (b.worksCount !== a.worksCount) return b.worksCount - a.worksCount;
      return a.id - b.id;
    });

  return list.map((item, idx) => ({ ...item, rank: idx + 1 }));
}

async function attachImagesToWorks<T extends { id: number }>(
  workRows: T[],
): Promise<Array<T & { images: { id: number; imageUrl: string }[] }>> {
  if (workRows.length === 0) return [];
  const ids = workRows.map((w) => w.id);
  const imgs = await db
    .select({
      id: workImages.id,
      workId: workImages.workId,
      imageUrl: workImages.imageUrl,
    })
    .from(workImages)
    .where(inArray(workImages.workId, ids));

  const map = new Map<number, { id: number; imageUrl: string }[]>();
  for (const img of imgs) {
    const arr = map.get(img.workId) || [];
    arr.push({ id: img.id, imageUrl: img.imageUrl });
    map.set(img.workId, arr);
  }

  return workRows.map((w) => ({
    ...w,
    images: map.get(w.id) || [],
  }));
}

export async function getPublicOverview() {
  try {
    const [allSchools, allTypes, allApprovedWorksRaw] = await Promise.all([
      db.select().from(schools).orderBy(schools.id),
      db.select().from(workTypes).orderBy(desc(workTypes.points), workTypes.id),
      db
        .select({
          id: works.id,
          schoolId: works.schoolId,
          schoolName: schools.name,
          schoolNumber: schools.number,
          schoolLogoUrl: schools.logoUrl,
          typeId: works.typeId,
          typeName: workTypes.name,
          typePoints: workTypes.points,
          typeIcon: workTypes.icon,
          typeMetricKind: workTypes.metricKind,
          title: works.title,
          description: works.description,
          workDate: works.workDate,
          quantity: works.quantity,
          status: works.status,
          rejectReason: works.rejectReason,
          createdAt: works.createdAt,
        })
        .from(works)
        .innerJoin(schools, eq(works.schoolId, schools.id))
        .innerJoin(workTypes, eq(works.typeId, workTypes.id))
        .where(and(eq(works.status, 'approved'), eq(schools.isActive, true)))
        .orderBy(desc(works.workDate), desc(works.id)),
    ]);

    const { prefix: monthPrefix, label: monthLabel } = getCurrentMonthInfo();

    const overallRanking = buildRankings(allSchools, allApprovedWorksRaw);
    const monthlyRanking = buildRankings(allSchools, allApprovedWorksRaw, monthPrefix);

    const recentSlice = allApprovedWorksRaw.slice(0, 9);
    const recentWorks = await attachImagesToWorks(recentSlice);

    let treesPlanted = 0;
    let paperCollectedKg = 0;
    for (const w of allApprovedWorksRaw) {
      if (w.typeMetricKind === 'trees') {
        treesPlanted += w.quantity > 0 ? w.quantity : 15;
      } else if (w.typeMetricKind === 'paper') {
        paperCollectedKg += w.quantity > 0 ? w.quantity : 50;
      }
    }

    const activeSchoolsCount = allSchools.filter((s) => s.isActive).length;

    return {
      stats: {
        schoolsCount: activeSchoolsCount,
        approvedWorksCount: allApprovedWorksRaw.length,
        treesPlanted,
        paperCollectedKg,
      },
      workTypes: allTypes,
      rankings: {
        monthLabel,
        overall: overallRanking.slice(0, 10),
        monthly: monthlyRanking.slice(0, 10),
      },
      recentWorks,
      schools: overallRanking,
    };
  } catch (error) {
    console.error('Database query getPublicOverview failed:', error);
    throw new Error("Ma'lumotlarni yuklashda xatolik yuz berdi.", { cause: error });
  }
}

export async function getSchoolPublicDetail(schoolId: number) {
  try {
    const [allSchools, allApproved] = await Promise.all([
      db.select().from(schools),
      db
        .select({
          id: works.id,
          schoolId: works.schoolId,
          schoolName: schools.name,
          schoolNumber: schools.number,
          schoolLogoUrl: schools.logoUrl,
          typeId: works.typeId,
          typeName: workTypes.name,
          typePoints: workTypes.points,
          typeIcon: workTypes.icon,
          typeMetricKind: workTypes.metricKind,
          title: works.title,
          description: works.description,
          workDate: works.workDate,
          quantity: works.quantity,
          status: works.status,
          rejectReason: works.rejectReason,
          createdAt: works.createdAt,
        })
        .from(works)
        .innerJoin(schools, eq(works.schoolId, schools.id))
        .innerJoin(workTypes, eq(works.typeId, workTypes.id))
        .where(and(eq(works.status, 'approved'), eq(schools.isActive, true)))
        .orderBy(desc(works.workDate), desc(works.id)),
    ]);

    const target = allSchools.find((s) => s.id === schoolId && s.isActive);
    if (!target) return null;

    const { prefix: monthPrefix, label: monthLabel } = getCurrentMonthInfo();
    const overallRanking = buildRankings(allSchools, allApproved);
    const monthlyRanking = buildRankings(allSchools, allApproved, monthPrefix);

    const overallEntry = overallRanking.find((r) => r.id === schoolId);
    const monthlyEntry = monthlyRanking.find((r) => r.id === schoolId);

    const schoolWorksRaw = allApproved.filter((w) => w.schoolId === schoolId);
    const schoolWorks = await attachImagesToWorks(schoolWorksRaw);

    return {
      school: {
        id: target.id,
        name: target.name,
        number: target.number,
        address: target.address,
        logoUrl: target.logoUrl,
        createdAt: target.createdAt,
      },
      summary: {
        overallPoints: overallEntry?.points ?? 0,
        overallRank: overallEntry?.rank ?? overallRanking.length,
        monthlyPoints: monthlyEntry?.points ?? 0,
        monthlyRank: monthlyEntry?.rank ?? monthlyRanking.length,
        monthLabel,
        approvedWorksCount: schoolWorks.length,
        totalSchoolsCount: overallRanking.length,
      },
      works: schoolWorks,
    };
  } catch (error) {
    console.error('Database query getSchoolPublicDetail failed:', error);
    throw new Error("Maktab ma'lumotlarini yuklashda xatolik yuz berdi.", { cause: error });
  }
}

export async function getSchoolCabinetData(schoolId: number) {
  try {
    const [allSchools, allTypes, allApprovedForRank, ownWorksRaw] = await Promise.all([
      db.select().from(schools),
      db.select().from(workTypes).orderBy(desc(workTypes.points), workTypes.id),
      db
        .select({
          schoolId: works.schoolId,
          workDate: works.workDate,
          typePoints: workTypes.points,
        })
        .from(works)
        .innerJoin(schools, eq(works.schoolId, schools.id))
        .innerJoin(workTypes, eq(works.typeId, workTypes.id))
        .where(and(eq(works.status, 'approved'), eq(schools.isActive, true))),
      db
        .select({
          id: works.id,
          schoolId: works.schoolId,
          schoolName: schools.name,
          schoolNumber: schools.number,
          schoolLogoUrl: schools.logoUrl,
          typeId: works.typeId,
          typeName: workTypes.name,
          typePoints: workTypes.points,
          typeIcon: workTypes.icon,
          typeMetricKind: workTypes.metricKind,
          title: works.title,
          description: works.description,
          workDate: works.workDate,
          quantity: works.quantity,
          status: works.status,
          rejectReason: works.rejectReason,
          createdAt: works.createdAt,
        })
        .from(works)
        .innerJoin(schools, eq(works.schoolId, schools.id))
        .innerJoin(workTypes, eq(works.typeId, workTypes.id))
        .where(eq(works.schoolId, schoolId))
        .orderBy(desc(works.createdAt), desc(works.id)),
    ]);

    const { prefix: monthPrefix, label: monthLabel } = getCurrentMonthInfo();
    const overallRanking = buildRankings(allSchools, allApprovedForRank);
    const monthlyRanking = buildRankings(allSchools, allApprovedForRank, monthPrefix);

    const overallEntry = overallRanking.find((r) => r.id === schoolId);
    const monthlyEntry = monthlyRanking.find((r) => r.id === schoolId);
    const ownWorks = await attachImagesToWorks(ownWorksRaw);

    const counts = {
      pending: ownWorks.filter((w) => w.status === 'pending').length,
      approved: ownWorks.filter((w) => w.status === 'approved').length,
      rejected: ownWorks.filter((w) => w.status === 'rejected').length,
    };

    return {
      summary: {
        overallPoints: overallEntry?.points ?? 0,
        overallRank: overallEntry?.rank ?? overallRanking.length,
        monthlyPoints: monthlyEntry?.points ?? 0,
        monthlyRank: monthlyEntry?.rank ?? monthlyRanking.length,
        monthLabel,
        totalSchoolsCount: overallRanking.length,
        counts,
      },
      workTypes: allTypes,
      works: ownWorks,
    };
  } catch (error) {
    console.error('Database query getSchoolCabinetData failed:', error);
    throw new Error("Kabinet ma'lumotlarini yuklashda xatolik yuz berdi.", { cause: error });
  }
}

export async function getAdminDashboardData() {
  try {
    const [allSchools, allWorks, allTypes, recentLogs] = await Promise.all([
      db.select().from(schools),
      db
        .select({
          id: works.id,
          status: works.status,
          typePoints: workTypes.points,
        })
        .from(works)
        .innerJoin(workTypes, eq(works.typeId, workTypes.id)),
      db.select().from(workTypes),
      db.select().from(adminActivityLogs).orderBy(desc(adminActivityLogs.createdAt)).limit(15),
    ]);

    const approvedWorks = allWorks.filter((w) => w.status === 'approved');
    const pendingWorks = allWorks.filter((w) => w.status === 'pending');
    const rejectedWorks = allWorks.filter((w) => w.status === 'rejected');
    const totalPointsAwarded = approvedWorks.reduce((sum, w) => sum + w.typePoints, 0);

    return {
      stats: {
        totalSchools: allSchools.length,
        activeSchools: allSchools.filter((s) => s.isActive).length,
        pendingWorks: pendingWorks.length,
        approvedWorks: approvedWorks.length,
        rejectedWorks: rejectedWorks.length,
        totalPointsAwarded,
        workTypesCount: allTypes.length,
      },
      recentLogs,
    };
  } catch (error) {
    console.error('Database query getAdminDashboardData failed:', error);
    throw new Error("Admin statistikasini yuklashda xatolik yuz berdi.", { cause: error });
  }
}

export async function getAdminSchoolsList() {
  try {
    const [allSchools, allWorks] = await Promise.all([
      db.select().from(schools).orderBy(desc(schools.createdAt), schools.id),
      db
        .select({
          schoolId: works.schoolId,
          status: works.status,
          typePoints: workTypes.points,
        })
        .from(works)
        .innerJoin(workTypes, eq(works.typeId, workTypes.id)),
    ]);

    const map = new Map<number, { points: number; approved: number; pending: number }>();
    for (const w of allWorks) {
      const agg = map.get(w.schoolId) || { points: 0, approved: 0, pending: 0 };
      if (w.status === 'approved') {
        agg.points += w.typePoints;
        agg.approved += 1;
      } else if (w.status === 'pending') {
        agg.pending += 1;
      }
      map.set(w.schoolId, agg);
    }

    return allSchools.map((s) => {
      const agg = map.get(s.id) || { points: 0, approved: 0, pending: 0 };
      return {
        ...s,
        points: agg.points,
        approvedWorksCount: agg.approved,
        pendingWorksCount: agg.pending,
      };
    });
  } catch (error) {
    console.error('Database query getAdminSchoolsList failed:', error);
    throw new Error("Maktablar ro'yxatini yuklashda xatolik yuz berdi.", { cause: error });
  }
}

export async function getAdminWorksList(statusFilter?: string) {
  try {
    const baseQuery = db
      .select({
        id: works.id,
        schoolId: works.schoolId,
        schoolName: schools.name,
        schoolNumber: schools.number,
        schoolLogoUrl: schools.logoUrl,
        typeId: works.typeId,
        typeName: workTypes.name,
        typePoints: workTypes.points,
        typeIcon: workTypes.icon,
        typeMetricKind: workTypes.metricKind,
        title: works.title,
        description: works.description,
        workDate: works.workDate,
        quantity: works.quantity,
        status: works.status,
        rejectReason: works.rejectReason,
        createdAt: works.createdAt,
      })
      .from(works)
      .innerJoin(schools, eq(works.schoolId, schools.id))
      .innerJoin(workTypes, eq(works.typeId, workTypes.id));

    const rows =
      statusFilter && ['pending', 'approved', 'rejected'].includes(statusFilter)
        ? await baseQuery.where(eq(works.status, statusFilter)).orderBy(desc(works.createdAt), desc(works.id))
        : await baseQuery.orderBy(desc(works.createdAt), desc(works.id));

    return await attachImagesToWorks(rows);
  } catch (error) {
    console.error('Database query getAdminWorksList failed:', error);
    throw new Error("Ishlar ro'yxatini yuklashda xatolik yuz berdi.", { cause: error });
  }
}

export async function getAdminCount(): Promise<number> {
  try {
    const rows = await db.select({ id: admins.id }).from(admins);
    return rows.length;
  } catch (error) {
    console.error('Database query getAdminCount failed:', error);
    throw new Error("Admin holatini tekshirishda xatolik yuz berdi.", { cause: error });
  }
}
