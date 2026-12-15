import { handleStaticFallbackRequest } from './static-api.ts';

// In-memory auth token fallbacks (never stored in localStorage/sessionStorage).
// Primary sessions use HttpOnly; Secure; SameSite=None; Partitioned cookies.
let schoolMemoryToken: string | null = null;
let adminMemoryToken: string | null = null;
let firebaseAdminIdToken: string | null = null;
let staticHostMode = false;

export function setSchoolMemoryToken(token: string | null) {
  schoolMemoryToken = token;
}

export function setAdminMemoryToken(token: string | null) {
  adminMemoryToken = token;
}

export function setFirebaseAdminToken(token: string | null) {
  firebaseAdminIdToken = token;
}

export class ApiError extends Error {
  status: number;
  constructor(message: string, status: number) {
    super(message);
    this.status = status;
  }
}

interface RequestOptions extends RequestInit {
  authMode?: 'none' | 'school' | 'admin';
}

export async function apiRequest<T>(url: string, options: RequestOptions = {}): Promise<T> {
  const { authMode = 'none', headers: customHeaders, ...rest } = options;

  if (staticHostMode && url.startsWith('/api/')) {
    try {
      return await handleStaticFallbackRequest<T>(url, rest);
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'So‘rovni bajarishda xatolik yuz berdi.';
      throw new ApiError(msg, 400);
    }
  }

  const headers = new Headers(customHeaders);
  headers.set('X-Requested-With', 'XMLHttpRequest');

  if (typeof rest.body === 'string' && !headers.has('Content-Type')) {
    headers.set('Content-Type', 'application/json');
  }

  if (authMode === 'school' && schoolMemoryToken) {
    headers.set('Authorization', `Bearer school:${schoolMemoryToken}`);
  } else if (authMode === 'admin') {
    if (firebaseAdminIdToken) {
      headers.set('Authorization', `Bearer ${firebaseAdminIdToken}`);
    } else if (adminMemoryToken) {
      headers.set('Authorization', `Bearer admin:${adminMemoryToken}`);
    }
  }

  let response: Response;
  try {
    response = await fetch(url, {
      credentials: 'include',
      ...rest,
      headers,
    });
  } catch {
    if (url.startsWith('/api/')) {
      staticHostMode = true;
      try {
        return await handleStaticFallbackRequest<T>(url, rest);
      } catch (err) {
        const msg = err instanceof Error ? err.message : 'So‘rovni bajarishda xatolik yuz berdi.';
        throw new ApiError(msg, 400);
      }
    }
    throw new ApiError('Tarmoq bilan bog‘lanishda xatolik yuz berdi.', 0);
  }

  const contentType = response.headers.get('content-type') || '';

  // Static deployments (e.g. Netlify) have no Express /api server and return HTML or plain 404.
  // Automatically switch to the Firebase Firestore static-host engine in that case.
  if (url.startsWith('/api/') && !contentType.includes('application/json')) {
    staticHostMode = true;
    try {
      return await handleStaticFallbackRequest<T>(url, rest);
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'So‘rovni bajarishda xatolik yuz berdi.';
      throw new ApiError(msg, response.status === 401 ? 401 : 400);
    }
  }

  let data: unknown = null;
  if (contentType.includes('application/json')) {
    data = await response.json();
  }

  if (!response.ok) {
    const errMsg =
      typeof data === 'object' && data !== null && 'error' in data && typeof (data as { error: unknown }).error === 'string'
        ? (data as { error: string }).error
        : 'So‘rovni bajarishda xatolik yuz berdi.';
    throw new ApiError(errMsg, response.status);
  }

  return data as T;
}

export function formatUzDate(dateStr: string): string {
  if (!dateStr) return '';
  const parts = dateStr.slice(0, 10).split('-');
  if (parts.length !== 3) return dateStr;
  const [year, month, day] = parts;
  const months = [
    'yanvar',
    'fevral',
    'mart',
    'aprel',
    'may',
    'iyun',
    'iyul',
    'avgust',
    'sentabr',
    'oktabr',
    'noyabr',
    'dekabr',
  ];
  const mIndex = Number(month) - 1;
  const mName = months[mIndex] || month;
  return `${Number(day)}-${mName}, ${year}`;
}

export function formatNumber(n: number): string {
  return new Intl.NumberFormat('uz-UZ').format(n);
}
