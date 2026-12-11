export interface WorkType {
  id: number;
  name: string;
  points: number;
  icon: string;
  metricKind: 'trees' | 'paper' | 'general' | string;
}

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

export interface WorkImageItem {
  id: number;
  imageUrl: string;
}

export interface EcoWork {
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
  status: 'pending' | 'approved' | 'rejected' | string;
  rejectReason: string | null;
  createdAt: string;
  images: WorkImageItem[];
}

export interface PublicOverviewResponse {
  stats: {
    schoolsCount: number;
    approvedWorksCount: number;
    treesPlanted: number;
    paperCollectedKg: number;
  };
  workTypes: WorkType[];
  rankings: {
    monthLabel: string;
    overall: RankedSchool[];
    monthly: RankedSchool[];
  };
  recentWorks: EcoWork[];
  schools: RankedSchool[];
}

export interface SchoolPublicDetailResponse {
  school: {
    id: number;
    name: string;
    number: string;
    address: string;
    logoUrl: string | null;
    createdAt: string;
  };
  summary: {
    overallPoints: number;
    overallRank: number;
    monthlyPoints: number;
    monthlyRank: number;
    monthLabel: string;
    approvedWorksCount: number;
    totalSchoolsCount: number;
  };
  works: EcoWork[];
}

export interface SchoolCabinetResponse {
  school: {
    id: number;
    name: string;
    number: string;
    address: string;
    logoUrl: string | null;
    isActive: boolean;
  };
  summary: {
    overallPoints: number;
    overallRank: number;
    monthlyPoints: number;
    monthlyRank: number;
    monthLabel: string;
    totalSchoolsCount: number;
    counts: {
      pending: number;
      approved: number;
      rejected: number;
    };
  };
  workTypes: WorkType[];
  works: EcoWork[];
}

export interface AdminSchoolItem {
  id: number;
  name: string;
  number: string;
  address: string;
  logoUrl: string | null;
  accessCode: string;
  isActive: boolean;
  createdAt: string;
  points: number;
  approvedWorksCount: number;
  pendingWorksCount: number;
}

export interface AdminDashboardResponse {
  stats: {
    totalSchools: number;
    activeSchools: number;
    pendingWorks: number;
    approvedWorks: number;
    rejectedWorks: number;
    totalPointsAwarded: number;
    workTypesCount: number;
  };
  recentLogs: {
    id: number;
    actor: string;
    action: string;
    target: string;
    createdAt: string;
  }[];
}
