import crypto from 'node:crypto';
import fs from 'node:fs/promises';
import path from 'node:path';
import bcrypt from 'bcryptjs';
import cookieParser from 'cookie-parser';
import * as dotenv from 'dotenv';
import express, { type NextFunction, type Request, type Response } from 'express';
import { and, desc, eq, sql } from 'drizzle-orm';
import { createServer as createViteServer } from 'vite';
import { db } from './src/db/index.ts';
import {
  generateAccessCode,
  getAdminCount,
  getAdminDashboardData,
  getAdminSchoolsList,
  getAdminWorksList,
  getPublicOverview,
  getSchoolCabinetData,
  getSchoolPublicDetail,
  logActivity,
} from './src/db/queries.ts';
import { admins, schools, workImages, works, workTypes } from './src/db/schema.ts';
import {
  MAX_WORK_IMAGES,
  resolveSafeUploadPath,
  saveValidatedImage,
  uploadMiddleware,
} from './src/lib/uploads.ts';
import {
  adminCreateWorkSchema,
  adminLoginSchema,
  adminSetupSchema,
  createSchoolSchema,
  createWorkSchema,
  createWorkTypeSchema,
  moderateWorkSchema,
  schoolCodeLoginSchema,
  updateSchoolSchema,
  updateWorkSchema,
  updateWorkTypeSchema,
} from './src/lib/validation.ts';
import {
  ADMIN_COOKIE_NAME,
  type AuthedRequest,
  clearSessionCookie,
  createRateLimiter,
  requireAdminAuth,
  requireCsrfProtection,
  requireSchoolAuth,
  SCHOOL_COOKIE_NAME,
  setSessionCookie,
  signSessionToken,
  verifySessionToken,
} from './src/middleware/auth.ts';

dotenv.config();

const app = express();
app.set('trust proxy', 1);

app.use(express.json({ limit: '2mb' }));
app.use(express.urlencoded({ extended: true }));
app.use(cookieParser());

const schoolLoginLimiter = createRateLimiter({ windowMs: 15 * 60 * 1000, maxAttempts: 5 });
const adminLoginLimiter = createRateLimiter({ windowMs: 15 * 60 * 1000, maxAttempts: 5 });

// Safe static serving for user-uploaded images
app.get('/uploads/:filename', async (req: Request, res: Response) => {
  const safePath = resolveSafeUploadPath(req.params['filename'] || '');
  if (!safePath) {
    res.status(400).json({ error: "Noto'g'ri fayl nomi." });
    return;
  }
  try {
    await fs.access(safePath);
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.setHeader('Cache-Control', 'public, max-age=31536000, immutable');
    res.sendFile(safePath);
  } catch {
    res.status(404).json({ error: 'Rasm topilmadi.' });
  }
});

// ============================================================================
// PUBLIC API ROUTES
// ============================================================================

app.get('/api/public/overview', async (_req: Request, res: Response) => {
  try {
    const data = await getPublicOverview();
    res.json(data);
  } catch (error) {
    const message = error instanceof Error ? error.message : 'Server xatoligi.';
    res.status(500).json({ error: message });
  }
});

app.get('/api/public/schools/:id', async (req: Request, res: Response) => {
  const id = Number(req.params['id']);
  if (!Number.isInteger(id) || id <= 0) {
    res.status(400).json({ error: "Noto'g'ri maktab identifikatori." });
    return;
  }
  try {
    const detail = await getSchoolPublicDetail(id);
    if (!detail) {
      res.status(404).json({ error: 'Maktab topilmadi.' });
      return;
    }
    res.json(detail);
  } catch (error) {
    const message = error instanceof Error ? error.message : 'Server xatoligi.';
    res.status(500).json({ error: message });
  }
});

app.get('/api/public/work-types', async (_req: Request, res: Response) => {
  try {
    const rows = await db
      .select()
      .from(workTypes)
      .orderBy(desc(workTypes.points), workTypes.id);
    res.json({ workTypes: rows });
  } catch (error) {
    console.error('Failed to load work types:', error);
    res.status(500).json({ error: "Ish turlarini yuklashda xatolik yuz berdi." });
  }
});

// ============================================================================
// SCHOOL CABINET AUTH & ROUTES
// ============================================================================

app.post('/api/school/login', requireCsrfProtection, async (req: Request, res: Response) => {
  const rate = schoolLoginLimiter.check(req);
  if (!rate.allowed) {
    const mins = Math.ceil(rate.retryAfterSec / 60);
    res.status(429).json({
      error: `Juda ko‘p noto‘g‘ri urinish. Iltimos, ${mins} daqiqadan so‘ng qayta urinib ko‘ring.`,
    });
    return;
  }

  const parsed = schoolCodeLoginSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.issues[0]?.message || "Noto'g'ri tasdiqlash kodi." });
    return;
  }

  const normalizedCode = parsed.data.accessCode.trim().toUpperCase();

  try {
    const found = await db
      .select()
      .from(schools)
      .where(sql`UPPER(${schools.accessCode}) = ${normalizedCode}`)
      .limit(1);

    if (found.length === 0) {
      schoolLoginLimiter.recordFailure(req);
      res.status(401).json({ error: 'Tasdiqlash kodi noto‘g‘ri. Administrator bilan bog‘laning.' });
      return;
    }

    const school = found[0];
    if (!school.isActive) {
      res.status(403).json({ error: 'Ushbu maktab kabineti vaqtincha bloklangan.' });
      return;
    }

    schoolLoginLimiter.reset(req);

    const token = signSessionToken({
      role: 'school',
      schoolId: school.id,
      exp: Date.now() + 7 * 24 * 60 * 60 * 1000,
    });

    setSessionCookie(res, SCHOOL_COOKIE_NAME, token);

    res.json({
      school: {
        id: school.id,
        name: school.name,
        number: school.number,
        address: school.address,
        logoUrl: school.logoUrl,
      },
      token,
    });
  } catch (error) {
    console.error('School login failed:', error);
    res.status(500).json({ error: 'Kirishda server xatoligi yuz berdi.' });
  }
});

app.post('/api/school/logout', requireCsrfProtection, (_req: Request, res: Response) => {
  clearSessionCookie(res, SCHOOL_COOKIE_NAME);
  res.json({ ok: true });
});

app.get('/api/school/me', requireSchoolAuth, async (req: AuthedRequest, res: Response) => {
  try {
    const cabinet = await getSchoolCabinetData(req.school!.id);
    res.json({
      school: req.school,
      ...cabinet,
    });
  } catch (error) {
    const message = error instanceof Error ? error.message : 'Server xatoligi.';
    res.status(500).json({ error: message });
  }
});

app.post(
  '/api/school/works',
  requireCsrfProtection,
  requireSchoolAuth,
  (req: Request, res: Response, next: NextFunction) => {
    uploadMiddleware.array('images', MAX_WORK_IMAGES)(req, res, (err) => {
      if (err) {
        const msg =
          err instanceof Error
            ? err.message
            : `Rasm yuklashda xatolik (maksimal ${MAX_WORK_IMAGES} ta, har biri 5 MB gacha JPG/PNG/WebP).`;
        res.status(400).json({ error: msg });
        return;
      }
      next();
    });
  },
  async (req: AuthedRequest, res: Response) => {
    const parsed = createWorkSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: parsed.error.issues[0]?.message || 'Ma’lumotlar noto‘g‘ri.' });
      return;
    }

    const files = (req.files as Express.Multer.File[] | undefined) || [];
    if (files.length < 1 || files.length > MAX_WORK_IMAGES) {
      res.status(400).json({
        error: `Kamida 1 ta, ko‘pi bilan ${MAX_WORK_IMAGES} ta rasm yuklash shart.`,
      });
      return;
    }

    try {
      const [typeRow] = await db
        .select()
        .from(workTypes)
        .where(eq(workTypes.id, parsed.data.typeId))
        .limit(1);

      if (!typeRow) {
        res.status(400).json({ error: 'Tanlangan ish turi topilmadi.' });
        return;
      }

      const savedUrls: string[] = [];
      for (const file of files) {
        const url = await saveValidatedImage(file);
        savedUrls.push(url);
      }

      const [created] = await db
        .insert(works)
        .values({
          schoolId: req.school!.id,
          typeId: parsed.data.typeId,
          title: parsed.data.title,
          description: parsed.data.description,
          workDate: parsed.data.workDate,
          quantity: parsed.data.quantity ?? 0,
          status: 'pending',
        })
        .returning();

      await db.insert(workImages).values(
        savedUrls.map((imageUrl) => ({
          workId: created.id,
          imageUrl,
        })),
      );

      await logActivity(
        `${req.school!.number}-maktab`,
        'Yangi ish yuborildi',
        `${req.school!.number}-maktab — ${parsed.data.title}`,
      );

      res.status(201).json({ work: created, images: savedUrls });
    } catch (error) {
      console.error('Create school work failed:', error);
      const message =
        error instanceof Error ? error.message : 'Ishni saqlashda xatolik yuz berdi.';
      res.status(400).json({ error: message });
    }
  },
);

app.put(
  '/api/school/works/:id',
  requireCsrfProtection,
  requireSchoolAuth,
  (req: Request, res: Response, next: NextFunction) => {
    uploadMiddleware.array('images', MAX_WORK_IMAGES)(req, res, (err) => {
      if (err) {
        res.status(400).json({ error: err instanceof Error ? err.message : 'Rasm xatoligi.' });
        return;
      }
      next();
    });
  },
  async (req: AuthedRequest, res: Response) => {
    const workId = Number(req.params['id']);
    if (!Number.isInteger(workId) || workId <= 0) {
      res.status(400).json({ error: "Noto'g'ri ish identifikatori." });
      return;
    }

    const parsed = updateWorkSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: parsed.error.issues[0]?.message || 'Ma’lumotlar noto‘g‘ri.' });
      return;
    }

    try {
      const [existing] = await db
        .select()
        .from(works)
        .where(and(eq(works.id, workId), eq(works.schoolId, req.school!.id)))
        .limit(1);

      if (!existing) {
        res.status(404).json({ error: 'Ish topilmadi yoki sizga tegishli emas.' });
        return;
      }

      if (existing.status !== 'pending') {
        res.status(403).json({
          error: 'Faqat “Kutilmoqda” holatidagi ishlarni tahrirlash mumkin.',
        });
        return;
      }

      const files = (req.files as Express.Multer.File[] | undefined) || [];
      if (files.length > 0) {
        const savedUrls: string[] = [];
        for (const file of files) {
          savedUrls.push(await saveValidatedImage(file));
        }
        await db.delete(workImages).where(eq(workImages.workId, workId));
        await db
          .insert(workImages)
          .values(savedUrls.map((imageUrl) => ({ workId, imageUrl })));
      }

      const [updated] = await db
        .update(works)
        .set({
          typeId: parsed.data.typeId ?? existing.typeId,
          title: parsed.data.title ?? existing.title,
          description: parsed.data.description ?? existing.description,
          workDate: parsed.data.workDate ?? existing.workDate,
          quantity: parsed.data.quantity ?? existing.quantity,
        })
        .where(eq(works.id, workId))
        .returning();

      res.json({ work: updated });
    } catch (error) {
      console.error('Update school work failed:', error);
      res.status(400).json({
        error: error instanceof Error ? error.message : 'Ishni tahrirlashda xatolik yuz berdi.',
      });
    }
  },
);

app.delete(
  '/api/school/works/:id',
  requireCsrfProtection,
  requireSchoolAuth,
  async (req: AuthedRequest, res: Response) => {
    const workId = Number(req.params['id']);
    if (!Number.isInteger(workId) || workId <= 0) {
      res.status(400).json({ error: "Noto'g'ri ish identifikatori." });
      return;
    }

    try {
      const [existing] = await db
        .select()
        .from(works)
        .where(and(eq(works.id, workId), eq(works.schoolId, req.school!.id)))
        .limit(1);

      if (!existing) {
        res.status(404).json({ error: 'Ish topilmadi yoki sizga tegishli emas.' });
        return;
      }

      if (existing.status !== 'pending') {
        res.status(403).json({
          error: 'Faqat “Kutilmoqda” holatidagi ishlarni o‘chirish mumkin.',
        });
        return;
      }

      await db.delete(works).where(eq(works.id, workId));
      res.json({ ok: true });
    } catch (error) {
      console.error('Delete school work failed:', error);
      res.status(500).json({ error: "Ishni o'chirishda xatolik yuz berdi." });
    }
  },
);

// ============================================================================
// ADMIN AUTH & PANEL ROUTES
// ============================================================================

app.get('/api/admin/status', async (req: Request, res: Response) => {
  try {
    const envAdminConfigured = Boolean(
      process.env['ADMIN_LOGIN']?.trim() && process.env['ADMIN_PASSWORD']?.trim(),
    );
    const adminCount = await getAdminCount();
    const needsSetup = !envAdminConfigured && adminCount === 0;

    const cookieToken = req.cookies?.[ADMIN_COOKIE_NAME] as string | undefined;
    const authHeader = req.headers.authorization;
    const bearerAdminToken =
      authHeader && authHeader.startsWith('Bearer admin:')
        ? authHeader.slice('Bearer admin:'.length).trim()
        : undefined;

    const payload =
      verifySessionToken<{ role: 'admin'; adminId: number; login: string; exp: number }>(
        cookieToken,
        'admin',
      ) ||
      verifySessionToken<{ role: 'admin'; adminId: number; login: string; exp: number }>(
        bearerAdminToken,
        'admin',
      );

    res.json({
      authenticated: Boolean(payload),
      admin: payload ? { id: payload.adminId, login: payload.login } : null,
      needsSetup,
    });
  } catch (error) {
    console.error('Admin status check failed:', error);
    res.status(500).json({ error: 'Admin holatini tekshirishda xatolik.' });
  }
});

app.post('/api/admin/setup', requireCsrfProtection, async (req: Request, res: Response) => {
  const envAdminConfigured = Boolean(
    process.env['ADMIN_LOGIN']?.trim() && process.env['ADMIN_PASSWORD']?.trim(),
  );
  if (envAdminConfigured) {
    res.status(403).json({ error: 'Administrator allaqachon muhit sozlamalari orqali belgilangan.' });
    return;
  }

  const parsed = adminSetupSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.issues[0]?.message || 'Ma’lumotlar noto‘g‘ri.' });
    return;
  }

  try {
    const existingCount = await getAdminCount();
    if (existingCount > 0) {
      res.status(409).json({ error: 'Birinchi administrator allaqachon yaratilgan.' });
      return;
    }

    const passwordHash = await bcrypt.hash(parsed.data.password, 12);
    const [created] = await db
      .insert(admins)
      .values({
        login: parsed.data.login,
        passwordHash,
      })
      .returning({ id: admins.id, login: admins.login });

    await logActivity(created.login, 'Admin yaratildi', `Birinchi administrator: ${created.login}`);

    const token = signSessionToken({
      role: 'admin',
      adminId: created.id,
      login: created.login,
      exp: Date.now() + 24 * 60 * 60 * 1000,
    });

    setSessionCookie(res, ADMIN_COOKIE_NAME, token, 60 * 60 * 24);
    res.status(201).json({ admin: created, token });
  } catch (error) {
    console.error('Admin setup failed:', error);
    res.status(500).json({ error: 'Administratorni yaratishda xatolik yuz berdi.' });
  }
});

app.post('/api/admin/login', requireCsrfProtection, async (req: Request, res: Response) => {
  const rate = adminLoginLimiter.check(req);
  if (!rate.allowed) {
    const mins = Math.ceil(rate.retryAfterSec / 60);
    res.status(429).json({
      error: `Juda ko‘p noto‘g‘ri urinish. ${mins} daqiqadan so‘ng qayta urinib ko‘ring.`,
    });
    return;
  }

  const parsed = adminLoginSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.issues[0]?.message || 'Login yoki parol noto‘g‘ri.' });
    return;
  }

  const { login, password } = parsed.data;

  try {
    // 1. Environment variable admin override (takes precedence if configured)
    const envLogin = process.env['ADMIN_LOGIN']?.trim();
    const envPassword = process.env['ADMIN_PASSWORD']?.trim();
    if (envLogin && envPassword && login === envLogin) {
      const a = Buffer.from(password, 'utf8');
      const b = Buffer.from(envPassword, 'utf8');
      if (a.length === b.length && crypto.timingSafeEqual(a, b)) {
        adminLoginLimiter.reset(req);
        const token = signSessionToken({
          role: 'admin',
          adminId: 0,
          login: envLogin,
          exp: Date.now() + 24 * 60 * 60 * 1000,
        });
        setSessionCookie(res, ADMIN_COOKIE_NAME, token, 60 * 60 * 24);
        res.json({ admin: { id: 0, login: envLogin }, token });
        return;
      }
    }

    // 2. Database bcrypt-hashed admin lookup
    const [found] = await db.select().from(admins).where(eq(admins.login, login)).limit(1);
    if (!found) {
      adminLoginLimiter.recordFailure(req);
      res.status(401).json({ error: 'Login yoki parol noto‘g‘ri.' });
      return;
    }

    const ok = await bcrypt.compare(password, found.passwordHash);
    if (!ok) {
      adminLoginLimiter.recordFailure(req);
      res.status(401).json({ error: 'Login yoki parol noto‘g‘ri.' });
      return;
    }

    adminLoginLimiter.reset(req);

    const token = signSessionToken({
      role: 'admin',
      adminId: found.id,
      login: found.login,
      exp: Date.now() + 24 * 60 * 60 * 1000,
    });

    setSessionCookie(res, ADMIN_COOKIE_NAME, token, 60 * 60 * 24);
    res.json({ admin: { id: found.id, login: found.login }, token });
  } catch (error) {
    console.error('Admin login failed:', error);
    res.status(500).json({ error: 'Kirishda server xatoligi yuz berdi.' });
  }
});

app.post('/api/admin/logout', requireCsrfProtection, (_req: Request, res: Response) => {
  clearSessionCookie(res, ADMIN_COOKIE_NAME);
  res.json({ ok: true });
});

app.get('/api/admin/dashboard', requireAdminAuth, async (_req: AuthedRequest, res: Response) => {
  try {
    const data = await getAdminDashboardData();
    res.json(data);
  } catch (error) {
    res.status(500).json({ error: error instanceof Error ? error.message : 'Server xatoligi.' });
  }
});

app.get('/api/admin/schools', requireAdminAuth, async (_req: AuthedRequest, res: Response) => {
  try {
    const list = await getAdminSchoolsList();
    res.json({ schools: list });
  } catch (error) {
    res.status(500).json({ error: error instanceof Error ? error.message : 'Server xatoligi.' });
  }
});

app.post(
  '/api/admin/schools',
  requireCsrfProtection,
  requireAdminAuth,
  (req: Request, res: Response, next: NextFunction) => {
    uploadMiddleware.single('logo')(req, res, (err) => {
      if (err) {
        res.status(400).json({ error: err instanceof Error ? err.message : 'Logotip xatoligi.' });
        return;
      }
      next();
    });
  },
  async (req: AuthedRequest, res: Response) => {
    const parsed = createSchoolSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: parsed.error.issues[0]?.message || 'Ma’lumotlar noto‘g‘ri.' });
      return;
    }

    try {
      let logoUrl: string | null = null;
      if (req.file) {
        logoUrl = await saveValidatedImage(req.file);
      }

      const accessCode = generateAccessCode(parsed.data.number);
      const [created] = await db
        .insert(schools)
        .values({
          name: parsed.data.name,
          number: parsed.data.number,
          address: parsed.data.address,
          logoUrl,
          accessCode,
          isActive: parsed.data.isActive,
        })
        .returning();

      await logActivity(
        req.admin!.login,
        'Maktab qo‘shildi',
        `${created.number}-maktab (${created.name})`,
      );

      res.status(201).json({ school: created });
    } catch (error) {
      console.error('Create school failed:', error);
      res.status(400).json({
        error: error instanceof Error ? error.message : 'Maktab qo‘shishda xatolik yuz berdi.',
      });
    }
  },
);

app.put(
  '/api/admin/schools/:id',
  requireCsrfProtection,
  requireAdminAuth,
  (req: Request, res: Response, next: NextFunction) => {
    uploadMiddleware.single('logo')(req, res, (err) => {
      if (err) {
        res.status(400).json({ error: err instanceof Error ? err.message : 'Logotip xatoligi.' });
        return;
      }
      next();
    });
  },
  async (req: AuthedRequest, res: Response) => {
    const id = Number(req.params['id']);
    if (!Number.isInteger(id) || id <= 0) {
      res.status(400).json({ error: "Noto'g'ri maktab identifikatori." });
      return;
    }

    const parsed = updateSchoolSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: parsed.error.issues[0]?.message || 'Ma’lumotlar noto‘g‘ri.' });
      return;
    }

    try {
      const [existing] = await db.select().from(schools).where(eq(schools.id, id)).limit(1);
      if (!existing) {
        res.status(404).json({ error: 'Maktab topilmadi.' });
        return;
      }

      let logoUrl = existing.logoUrl;
      if (req.file) {
        logoUrl = await saveValidatedImage(req.file);
      }

      const [updated] = await db
        .update(schools)
        .set({
          name: parsed.data.name ?? existing.name,
          number: parsed.data.number ?? existing.number,
          address: parsed.data.address ?? existing.address,
          isActive: parsed.data.isActive ?? existing.isActive,
          logoUrl,
        })
        .where(eq(schools.id, id))
        .returning();

      await logActivity(
        req.admin!.login,
        'Maktab tahrirlandi',
        `${updated.number}-maktab (${updated.name})`,
      );

      res.json({ school: updated });
    } catch (error) {
      console.error('Update school failed:', error);
      res.status(400).json({
        error: error instanceof Error ? error.message : 'Maktabni tahrirlashda xatolik yuz berdi.',
      });
    }
  },
);

app.post(
  '/api/admin/schools/:id/regenerate-code',
  requireCsrfProtection,
  requireAdminAuth,
  async (req: AuthedRequest, res: Response) => {
    const id = Number(req.params['id']);
    if (!Number.isInteger(id) || id <= 0) {
      res.status(400).json({ error: "Noto'g'ri maktab identifikatori." });
      return;
    }

    try {
      const [existing] = await db.select().from(schools).where(eq(schools.id, id)).limit(1);
      if (!existing) {
        res.status(404).json({ error: 'Maktab topilmadi.' });
        return;
      }

      const newCode = generateAccessCode(existing.number);
      const [updated] = await db
        .update(schools)
        .set({ accessCode: newCode })
        .where(eq(schools.id, id))
        .returning();

      await logActivity(
        req.admin!.login,
        'Kirish kodi yangilandi',
        `${updated.number}-maktab uchun yangi kod yaratildi`,
      );

      res.json({ school: updated });
    } catch (error) {
      console.error('Regenerate school code failed:', error);
      res.status(500).json({ error: 'Kodni yangilashda xatolik yuz berdi.' });
    }
  },
);

app.post(
  '/api/admin/schools/:id/toggle-active',
  requireCsrfProtection,
  requireAdminAuth,
  async (req: AuthedRequest, res: Response) => {
    const id = Number(req.params['id']);
    if (!Number.isInteger(id) || id <= 0) {
      res.status(400).json({ error: "Noto'g'ri maktab identifikatori." });
      return;
    }

    try {
      const [existing] = await db.select().from(schools).where(eq(schools.id, id)).limit(1);
      if (!existing) {
        res.status(404).json({ error: 'Maktab topilmadi.' });
        return;
      }

      const [updated] = await db
        .update(schools)
        .set({ isActive: !existing.isActive })
        .where(eq(schools.id, id))
        .returning();

      await logActivity(
        req.admin!.login,
        updated.isActive ? 'Maktab faollashtirildi' : 'Maktab bloklandi',
        `${updated.number}-maktab (${updated.name})`,
      );

      res.json({ school: updated });
    } catch (error) {
      console.error('Toggle active failed:', error);
      res.status(500).json({ error: 'Holatni o‘zgartirishda xatolik yuz berdi.' });
    }
  },
);

app.delete(
  '/api/admin/schools/:id',
  requireCsrfProtection,
  requireAdminAuth,
  async (req: AuthedRequest, res: Response) => {
    const id = Number(req.params['id']);
    if (!Number.isInteger(id) || id <= 0) {
      res.status(400).json({ error: "Noto'g'ri maktab identifikatori." });
      return;
    }

    try {
      const [existing] = await db.select().from(schools).where(eq(schools.id, id)).limit(1);
      if (!existing) {
        res.status(404).json({ error: 'Maktab topilmadi.' });
        return;
      }

      await db.delete(schools).where(eq(schools.id, id));

      await logActivity(
        req.admin!.login,
        'Maktab o‘chirildi',
        `${existing.number}-maktab (${existing.name})`,
      );

      res.json({ ok: true });
    } catch (error) {
      console.error('Delete school failed:', error);
      res.status(500).json({ error: "Maktabni o'chirishda xatolik yuz berdi." });
    }
  },
);

app.get('/api/admin/works', requireAdminAuth, async (req: AuthedRequest, res: Response) => {
  const status = typeof req.query['status'] === 'string' ? req.query['status'] : undefined;
  try {
    const list = await getAdminWorksList(status);
    res.json({ works: list });
  } catch (error) {
    res.status(500).json({ error: error instanceof Error ? error.message : 'Server xatoligi.' });
  }
});

app.post(
  '/api/admin/works',
  requireCsrfProtection,
  requireAdminAuth,
  (req: Request, res: Response, next: NextFunction) => {
    uploadMiddleware.array('images', MAX_WORK_IMAGES)(req, res, (err) => {
      if (err) {
        const msg =
          err instanceof Error
            ? err.message
            : `Rasm yuklashda xatolik (maksimal ${MAX_WORK_IMAGES} ta, har biri 5 MB gacha JPG/PNG/WebP).`;
        res.status(400).json({ error: msg });
        return;
      }
      next();
    });
  },
  async (req: AuthedRequest, res: Response) => {
    const parsed = adminCreateWorkSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: parsed.error.issues[0]?.message || 'Ma’lumotlar noto‘g‘ri.' });
      return;
    }

    const files = (req.files as Express.Multer.File[] | undefined) || [];
    if (files.length < 1 || files.length > MAX_WORK_IMAGES) {
      res.status(400).json({
        error: `Kamida 1 ta, ko‘pi bilan ${MAX_WORK_IMAGES} ta rasm yuklash shart.`,
      });
      return;
    }

    try {
      const [[schoolRow], [typeRow]] = await Promise.all([
        db.select().from(schools).where(eq(schools.id, parsed.data.schoolId)).limit(1),
        db.select().from(workTypes).where(eq(workTypes.id, parsed.data.typeId)).limit(1),
      ]);

      if (!schoolRow) {
        res.status(404).json({ error: 'Tanlangan maktab topilmadi.' });
        return;
      }
      if (!typeRow) {
        res.status(404).json({ error: 'Tanlangan ish turi topilmadi.' });
        return;
      }

      const savedUrls: string[] = [];
      for (const file of files) {
        savedUrls.push(await saveValidatedImage(file));
      }

      const [created] = await db
        .insert(works)
        .values({
          schoolId: schoolRow.id,
          typeId: typeRow.id,
          title: parsed.data.title,
          description: parsed.data.description,
          workDate: parsed.data.workDate,
          quantity: parsed.data.quantity ?? 0,
          status: parsed.data.status,
        })
        .returning();

      const insertedImages = await db
        .insert(workImages)
        .values(
          savedUrls.map((imageUrl) => ({
            workId: created.id,
            imageUrl,
          })),
        )
        .returning({ id: workImages.id, imageUrl: workImages.imageUrl });

      await logActivity(
        req.admin!.login,
        parsed.data.status === 'approved' ? 'Admin ish joyladi' : 'Admin ish qo‘shdi (kutilmoqda)',
        `${schoolRow.number}-maktab — ${parsed.data.title} (${savedUrls.length} ta rasm)`,
      );

      res.status(201).json({
        work: {
          id: created.id,
          schoolId: schoolRow.id,
          schoolName: schoolRow.name,
          schoolNumber: schoolRow.number,
          typeId: typeRow.id,
          typeName: typeRow.name,
          typeIcon: typeRow.icon,
          typePoints: typeRow.points,
          title: created.title,
          description: created.description,
          workDate: created.workDate,
          quantity: created.quantity,
          status: created.status,
          rejectReason: created.rejectReason,
          createdAt: created.createdAt.toISOString(),
          images: insertedImages,
        },
      });
    } catch (error) {
      console.error('Admin create work failed:', error);
      res.status(400).json({
        error: error instanceof Error ? error.message : 'Ishni joylashda xatolik yuz berdi.',
      });
    }
  },
);

app.delete(
  '/api/admin/works/:id',
  requireCsrfProtection,
  requireAdminAuth,
  async (req: AuthedRequest, res: Response) => {
    const id = Number(req.params['id']);
    if (!Number.isInteger(id) || id <= 0) {
      res.status(400).json({ error: "Noto'g'ri ish identifikatori." });
      return;
    }

    try {
      const [existing] = await db
        .select({
          id: works.id,
          title: works.title,
          schoolNumber: schools.number,
        })
        .from(works)
        .innerJoin(schools, eq(works.schoolId, schools.id))
        .where(eq(works.id, id))
        .limit(1);

      if (!existing) {
        res.status(404).json({ error: 'Ish topilmadi.' });
        return;
      }

      await db.delete(works).where(eq(works.id, id));
      await logActivity(
        req.admin!.login,
        'Ish o‘chirildi',
        `${existing.schoolNumber}-maktab — ${existing.title}`,
      );

      res.json({ ok: true, id });
    } catch (error) {
      console.error('Admin delete work failed:', error);
      res.status(500).json({ error: "Ishni o'chirishda xatolik yuz berdi." });
    }
  },
);

app.patch(
  '/api/admin/works/:id/moderate',
  requireCsrfProtection,
  requireAdminAuth,
  async (req: AuthedRequest, res: Response) => {
    const id = Number(req.params['id']);
    if (!Number.isInteger(id) || id <= 0) {
      res.status(400).json({ error: "Noto'g'ri ish identifikatori." });
      return;
    }

    const parsed = moderateWorkSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: parsed.error.issues[0]?.message || 'Ma’lumotlar noto‘g‘ri.' });
      return;
    }

    try {
      const [existing] = await db
        .select({
          id: works.id,
          schoolId: works.schoolId,
          schoolName: schools.name,
          schoolNumber: schools.number,
          typeId: works.typeId,
          typeName: workTypes.name,
          typeIcon: workTypes.icon,
          typePoints: workTypes.points,
          title: works.title,
        })
        .from(works)
        .innerJoin(schools, eq(works.schoolId, schools.id))
        .innerJoin(workTypes, eq(works.typeId, workTypes.id))
        .where(eq(works.id, id))
        .limit(1);

      if (!existing) {
        res.status(404).json({ error: 'Ish topilmadi.' });
        return;
      }

      const [updated] = await db
        .update(works)
        .set({
          status: parsed.data.status,
          rejectReason: parsed.data.status === 'rejected' ? parsed.data.rejectReason || null : null,
        })
        .where(eq(works.id, id))
        .returning();

      const imgs = await db
        .select({ id: workImages.id, imageUrl: workImages.imageUrl })
        .from(workImages)
        .where(eq(workImages.workId, id));

      await logActivity(
        req.admin!.login,
        parsed.data.status === 'approved' ? 'Ish tasdiqlandi' : 'Ish rad etildi',
        `${existing.schoolNumber}-maktab — ${existing.title} ${
          parsed.data.status === 'approved' ? `(+${existing.typePoints} ball)` : ''
        }`.trim(),
      );

      res.json({
        work: {
          id: updated.id,
          schoolId: existing.schoolId,
          schoolName: existing.schoolName,
          schoolNumber: existing.schoolNumber,
          typeId: existing.typeId,
          typeName: existing.typeName,
          typeIcon: existing.typeIcon,
          typePoints: existing.typePoints,
          title: updated.title,
          description: updated.description,
          workDate: updated.workDate,
          quantity: updated.quantity,
          status: updated.status,
          rejectReason: updated.rejectReason,
          createdAt: updated.createdAt.toISOString(),
          images: imgs,
        },
      });
    } catch (error) {
      console.error('Moderate work failed:', error);
      res.status(500).json({ error: 'Moderatsiya amalini bajarishda xatolik.' });
    }
  },
);

app.get('/api/admin/work-types', requireAdminAuth, async (_req: AuthedRequest, res: Response) => {
  try {
    const list = await db
      .select()
      .from(workTypes)
      .orderBy(desc(workTypes.points), workTypes.id);
    res.json({ workTypes: list });
  } catch (error) {
    console.error('Fetch work types failed:', error);
    res.status(500).json({ error: "Ish turlarini yuklashda xatolik." });
  }
});

app.post(
  '/api/admin/work-types',
  requireCsrfProtection,
  requireAdminAuth,
  async (req: AuthedRequest, res: Response) => {
    const parsed = createWorkTypeSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: parsed.error.issues[0]?.message || 'Ma’lumotlar noto‘g‘ri.' });
      return;
    }

    try {
      const [created] = await db.insert(workTypes).values(parsed.data).returning();
      await logActivity(
        req.admin!.login,
        'Ish turi qo‘shildi',
        `${created.name} (${created.points} ball)`,
      );
      res.status(201).json({ workType: created });
    } catch (error) {
      console.error('Create work type failed:', error);
      res.status(500).json({ error: 'Ish turini qo‘shishda xatolik.' });
    }
  },
);

app.put(
  '/api/admin/work-types/:id',
  requireCsrfProtection,
  requireAdminAuth,
  async (req: AuthedRequest, res: Response) => {
    const id = Number(req.params['id']);
    if (!Number.isInteger(id) || id <= 0) {
      res.status(400).json({ error: "Noto'g'ri ish turi identifikatori." });
      return;
    }

    const parsed = updateWorkTypeSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: parsed.error.issues[0]?.message || 'Ma’lumotlar noto‘g‘ri.' });
      return;
    }

    try {
      const [existing] = await db.select().from(workTypes).where(eq(workTypes.id, id)).limit(1);
      if (!existing) {
        res.status(404).json({ error: 'Ish turi topilmadi.' });
        return;
      }

      const [updated] = await db
        .update(workTypes)
        .set({
          name: parsed.data.name ?? existing.name,
          points: parsed.data.points ?? existing.points,
          icon: parsed.data.icon ?? existing.icon,
          metricKind: parsed.data.metricKind ?? existing.metricKind,
        })
        .where(eq(workTypes.id, id))
        .returning();

      await logActivity(
        req.admin!.login,
        'Ish turi yangilandi',
        `${updated.name} (${updated.points} ball)`,
      );

      res.json({ workType: updated });
    } catch (error) {
      console.error('Update work type failed:', error);
      res.status(500).json({ error: 'Ish turini yangilashda xatolik.' });
    }
  },
);

// ============================================================================
// VITE DEV MIDDLEWARE / PRODUCTION STATIC SERVING
// ============================================================================

async function startServer() {
  const isProd = process.env['NODE_ENV'] === 'production';

  if (!isProd) {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(process.cwd(), 'dist');
    app.use(express.static(distDir));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distDir, 'index.html'));
    });
  }

  const port = Number(process.env['PORT']) || 3000;
  app.listen(port, '0.0.0.0', () => {
    console.log(`Yashil Maktab server listening on http://0.0.0.0:${port}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start server:', err);
  process.exit(1);
});
