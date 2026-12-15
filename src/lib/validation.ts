import { z } from 'zod';

export const schoolCodeLoginSchema = z.object({
  accessCode: z
    .string()
    .trim()
    .min(4, 'Tasdiqlash kodi kamida 4 ta belgidan iborat bo‘lishi kerak.')
    .max(32, 'Tasdiqlash kodi juda uzun.'),
});

export const adminLoginSchema = z.object({
  login: z.string().trim().min(3, 'Login kamida 3 ta belgidan iborat bo‘lishi kerak.').max(64),
  password: z.string().min(6, 'Parol kamida 6 ta belgidan iborat bo‘lishi kerak.').max(128),
});

export const adminSetupSchema = z.object({
  login: z
    .string()
    .trim()
    .min(3, 'Login kamida 3 ta belgidan iborat bo‘lishi kerak.')
    .max(40)
    .regex(/^[a-zA-Z0-9._-]+$/, 'Login faqat lotin harflari, raqam va ._- belgilaridan iborat bo‘lishi kerak.'),
  password: z
    .string()
    .min(8, 'Parol kamida 8 ta belgidan iborat bo‘lishi kerak.')
    .max(128),
});

export const createWorkSchema = z.object({
  typeId: z.coerce.number().int().positive('Ish turini tanlang.'),
  title: z
    .string()
    .trim()
    .min(4, 'Sarlavha kamida 4 ta belgidan iborat bo‘lishi kerak.')
    .max(160, 'Sarlavha 160 ta belgidan oshmasligi kerak.'),
  description: z
    .string()
    .trim()
    .min(10, 'Tavsif kamida 10 ta belgidan iborat bo‘lishi kerak.')
    .max(2000, 'Tavsif 2000 ta belgidan oshmasligi kerak.'),
  workDate: z
    .string()
    .regex(/^\d{4}-\d{2}-\d{2}$/, 'Sana YYYY-MM-DD formatida bo‘lishi kerak.'),
  quantity: z.coerce.number().int().min(0).max(100000).optional().default(0),
});

export const updateWorkSchema = createWorkSchema.partial().refine(
  (data) => Object.keys(data).length > 0,
  { message: 'Yangilash uchun kamida bitta maydon kiriting.' },
);

export const adminCreateWorkSchema = createWorkSchema.extend({
  schoolId: z.coerce.number().int().positive('Maktabni tanlang.'),
  status: z.enum(['approved', 'pending']).optional().default('approved'),
});

export const createSchoolSchema = z.object({
  name: z
    .string()
    .trim()
    .min(3, 'Maktab nomi kamida 3 ta belgidan iborat bo‘lishi kerak.')
    .max(160),
  number: z
    .string()
    .trim()
    .min(1, 'Maktab raqamini kiriting.')
    .max(30),
  address: z
    .string()
    .trim()
    .min(4, 'Manzil kamida 4 ta belgidan iborat bo‘lishi kerak.')
    .max(240),
  isActive: z.coerce.boolean().optional().default(true),
});

export const updateSchoolSchema = z.object({
  name: z.string().trim().min(3).max(160).optional(),
  number: z.string().trim().min(1).max(30).optional(),
  address: z.string().trim().min(4).max(240).optional(),
  isActive: z.coerce.boolean().optional(),
});

export const moderateWorkSchema = z
  .object({
    status: z.enum(['approved', 'rejected']),
    rejectReason: z.string().trim().max(500).optional(),
  })
  .refine(
    (data) => data.status !== 'rejected' || (data.rejectReason && data.rejectReason.length >= 4),
    {
      message: 'Rad etish sababini kamida 4 ta belgi bilan kiriting.',
      path: ['rejectReason'],
    },
  );

export const createWorkTypeSchema = z.object({
  name: z.string().trim().min(3, 'Ish turi nomi kamida 3 ta belgi bo‘lsin.').max(120),
  points: z.coerce.number().int().min(1, 'Ball kamida 1 bo‘lishi kerak.').max(500),
  icon: z.string().trim().min(2).max(40).default('leaf'),
  metricKind: z.enum(['trees', 'paper', 'general']).optional().default('general'),
});

export const updateWorkTypeSchema = z.object({
  name: z.string().trim().min(3).max(120).optional(),
  points: z.coerce.number().int().min(1).max(500).optional(),
  icon: z.string().trim().min(2).max(40).optional(),
  metricKind: z.enum(['trees', 'paper', 'general']).optional(),
});
