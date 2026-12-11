import crypto from 'node:crypto';
import type { NextFunction, Request, Response } from 'express';
import { eq } from 'drizzle-orm';
import { db } from '../db/index.ts';
import { admins, schools, users } from '../db/schema.ts';
import { adminAuth } from '../lib/firebase-admin.ts';

const EPHEMERAL_SECRET = crypto.randomBytes(32).toString('hex');

function getSigningSecret(): string {
  return process.env['SESSION_SECRET']?.trim() || EPHEMERAL_SECRET;
}

export const SCHOOL_COOKIE_NAME = 'ym_school_session';
export const ADMIN_COOKIE_NAME = 'ym_admin_session';

const INITIAL_OWNER_EMAIL = 'biloliddinakramov85@gmail.com';

interface SchoolSessionPayload {
  role: 'school';
  schoolId: number;
  exp: number;
}

interface AdminSessionPayload {
  role: 'admin';
  adminId: number;
  login: string;
  exp: number;
}

type SessionPayload = SchoolSessionPayload | AdminSessionPayload;

export function signSessionToken(payload: SessionPayload): string {
  const encoded = Buffer.from(JSON.stringify(payload), 'utf8').toString('base64url');
  const signature = crypto
    .createHmac('sha256', getSigningSecret())
    .update(encoded)
    .digest('base64url');
  return `${encoded}.${signature}`;
}

export function verifySessionToken<T extends SessionPayload>(
  token: string | undefined,
  expectedRole: T['role'],
): T | null {
  if (!token || !token.includes('.')) return null;
  const parts = token.split('.');
  if (parts.length !== 2) return null;
  const [encoded, providedSig] = parts;
  const expectedSig = crypto
    .createHmac('sha256', getSigningSecret())
    .update(encoded)
    .digest('base64url');

  const a = Buffer.from(providedSig, 'utf8');
  const b = Buffer.from(expectedSig, 'utf8');
  if (a.length !== b.length || !crypto.timingSafeEqual(a, b)) {
    return null;
  }

  try {
    const parsed = JSON.parse(Buffer.from(encoded, 'base64url').toString('utf8')) as SessionPayload;
    if (parsed.role !== expectedRole) return null;
    if (typeof parsed.exp !== 'number' || parsed.exp < Date.now()) return null;
    return parsed as T;
  } catch {
    return null;
  }
}

export function setSessionCookie(
  res: Response,
  name: string,
  token: string,
  maxAgeSeconds = 60 * 60 * 24 * 7,
): void {
  const cookieParts = [
    `${name}=${encodeURIComponent(token)}`,
    'Path=/',
    `Max-Age=${maxAgeSeconds}`,
    'HttpOnly',
    'Secure',
    'SameSite=None',
    'Partitioned',
  ];
  res.append('Set-Cookie', cookieParts.join('; '));
}

export function clearSessionCookie(res: Response, name: string): void {
  const cookieParts = [
    `${name}=`,
    'Path=/',
    'Max-Age=0',
    'HttpOnly',
    'Secure',
    'SameSite=None',
    'Partitioned',
  ];
  res.append('Set-Cookie', cookieParts.join('; '));
}

export interface AuthedRequest extends Request {
  school?: {
    id: number;
    name: string;
    number: string;
    address: string;
    logoUrl: string | null;
    isActive: boolean;
  };
  admin?: {
    id: number;
    login: string;
    email?: string | null;
  };
}

export function requireCsrfProtection(req: Request, res: Response, next: NextFunction): void {
  const method = req.method.toUpperCase();
  if (method === 'GET' || method === 'HEAD' || method === 'OPTIONS') {
    next();
    return;
  }

  const xRequestedWith = req.headers['x-requested-with'];
  if (xRequestedWith === 'XMLHttpRequest') {
    next();
    return;
  }

  const origin = req.headers.origin;
  const host = (req.headers['x-forwarded-host'] as string | undefined) || req.headers.host;
  if (origin && host) {
    try {
      const originHost = new URL(origin).host;
      if (originHost === host.split(',')[0].trim()) {
        next();
        return;
      }
    } catch {
      // invalid origin URL
    }
  }

  res.status(403).json({ error: "Xavfsizlik tekshiruvidan o'tmadi. Sahifani yangilab qayta urinib ko'ring." });
}

export async function requireSchoolAuth(
  req: AuthedRequest,
  res: Response,
  next: NextFunction,
): Promise<void> {
  const cookieToken = req.cookies?.[SCHOOL_COOKIE_NAME] as string | undefined;
  const authHeader = req.headers.authorization;
  const bearerToken =
    authHeader && authHeader.startsWith('Bearer school:')
      ? authHeader.slice('Bearer school:'.length).trim()
      : undefined;

  const payload =
    verifySessionToken<SchoolSessionPayload>(cookieToken, 'school') ||
    verifySessionToken<SchoolSessionPayload>(bearerToken, 'school');

  if (!payload) {
    res.status(401).json({ error: 'Maktab kabinetiga kirish talab qilinadi.' });
    return;
  }

  try {
    const found = await db
      .select({
        id: schools.id,
        name: schools.name,
        number: schools.number,
        address: schools.address,
        logoUrl: schools.logoUrl,
        isActive: schools.isActive,
      })
      .from(schools)
      .where(eq(schools.id, payload.schoolId))
      .limit(1);

    if (!found.length) {
      clearSessionCookie(res, SCHOOL_COOKIE_NAME);
      res.status(401).json({ error: 'Maktab topilmadi.' });
      return;
    }

    if (!found[0].isActive) {
      clearSessionCookie(res, SCHOOL_COOKIE_NAME);
      res.status(403).json({ error: 'Ushbu maktab kabineti administrator tomonidan bloklangan.' });
      return;
    }

    req.school = found[0];
    next();
  } catch (error) {
    console.error('School auth lookup failed:', error);
    res.status(500).json({ error: "Sessiyani tekshirishda xatolik yuz berdi." });
  }
}

export async function requireAdminAuth(
  req: AuthedRequest,
  res: Response,
  next: NextFunction,
): Promise<void> {
  // 1. Check signed admin session cookie or in-memory admin bearer token
  const cookieToken = req.cookies?.[ADMIN_COOKIE_NAME] as string | undefined;
  const authHeader = req.headers.authorization;
  const bearerAdminToken =
    authHeader && authHeader.startsWith('Bearer admin:')
      ? authHeader.slice('Bearer admin:'.length).trim()
      : undefined;

  const payload =
    verifySessionToken<AdminSessionPayload>(cookieToken, 'admin') ||
    verifySessionToken<AdminSessionPayload>(bearerAdminToken, 'admin');

  if (payload) {
    req.admin = { id: payload.adminId, login: payload.login };
    next();
    return;
  }

  // 2. Check Firebase Auth ID token for Google Sign-In admins
  if (authHeader && authHeader.startsWith('Bearer ') && !authHeader.startsWith('Bearer school:')) {
    const idToken = authHeader.slice('Bearer '.length).trim();
    if (idToken) {
      try {
        const decoded = await adminAuth.verifyIdToken(idToken);
        const email = (decoded.email || '').toLowerCase();

        // Atomic sync into users table
        if (decoded.uid && email) {
          await db
            .insert(users)
            .values({ uid: decoded.uid, email })
            .onConflictDoUpdate({
              target: users.uid,
              set: { email },
            });
        }

        const matchedAdmin = email
          ? await db.select().from(admins).where(eq(admins.email, email)).limit(1)
          : [];

        if (email === INITIAL_OWNER_EMAIL.toLowerCase() || matchedAdmin.length > 0) {
          req.admin = {
            id: matchedAdmin[0]?.id ?? 0,
            login: matchedAdmin[0]?.login ?? email,
            email,
          };
          next();
          return;
        }

        res.status(403).json({ error: 'Ushbu Google hisobida admin huquqlari mavjud emas.' });
        return;
      } catch (error) {
        console.error('Firebase admin token verification failed:', error);
      }
    }
  }

  res.status(401).json({ error: 'Admin paneliga kirish uchun avtorizatsiya talab qilinadi.' });
}

interface RateRecord {
  timestamps: number[];
}

export function createRateLimiter(options: { windowMs: number; maxAttempts: number }) {
  const store = new Map<string, RateRecord>();

  function getClientKey(req: Request): string {
    const forwarded = req.headers['x-forwarded-for'];
    const ip =
      typeof forwarded === 'string'
        ? forwarded.split(',')[0].trim()
        : req.socket.remoteAddress || 'unknown';
    return ip;
  }

  return {
    check(req: Request): { allowed: boolean; retryAfterSec: number } {
      const key = getClientKey(req);
      const now = Date.now();
      const cutoff = now - options.windowMs;
      const record = store.get(key);
      const recent = (record?.timestamps || []).filter((ts) => ts > cutoff);
      store.set(key, { timestamps: recent });

      if (recent.length >= options.maxAttempts) {
        const oldest = recent[0];
        const retryAfterSec = Math.max(1, Math.ceil((oldest + options.windowMs - now) / 1000));
        return { allowed: false, retryAfterSec };
      }
      return { allowed: true, retryAfterSec: 0 };
    },
    recordFailure(req: Request): void {
      const key = getClientKey(req);
      const now = Date.now();
      const cutoff = now - options.windowMs;
      const record = store.get(key);
      const recent = (record?.timestamps || []).filter((ts) => ts > cutoff);
      recent.push(now);
      store.set(key, { timestamps: recent });
    },
    reset(req: Request): void {
      store.delete(getClientKey(req));
    },
  };
}
