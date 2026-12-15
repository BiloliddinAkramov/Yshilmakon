import crypto from 'node:crypto';
import fs from 'node:fs/promises';
import path from 'node:path';
import multer from 'multer';

export const UPLOADS_DIR = path.resolve(process.cwd(), 'uploads');
export const MAX_WORK_IMAGES = 6;
const MAX_FILE_SIZE = 5 * 1024 * 1024; // 5 MB

const ALLOWED_MIMES = new Set(['image/jpeg', 'image/png', 'image/webp']);

export const uploadMiddleware = multer({
  storage: multer.memoryStorage(),
  limits: {
    fileSize: MAX_FILE_SIZE,
    files: MAX_WORK_IMAGES,
  },
  fileFilter: (_req, file, cb) => {
    if (!ALLOWED_MIMES.has(file.mimetype)) {
      cb(new Error('Faqat JPG, PNG yoki WebP formatidagi rasmlar qabul qilinadi.'));
      return;
    }
    cb(null, true);
  },
});

export function detectImageExtension(buffer: Buffer): 'jpg' | 'png' | 'webp' | null {
  if (buffer.length < 12) return null;

  // JPEG magic bytes: FF D8 FF
  if (buffer[0] === 0xff && buffer[1] === 0xd8 && buffer[2] === 0xff) {
    return 'jpg';
  }

  // PNG magic bytes: 89 50 4E 47 0D 0A 1A 0A
  if (
    buffer[0] === 0x89 &&
    buffer[1] === 0x50 &&
    buffer[2] === 0x4e &&
    buffer[3] === 0x47 &&
    buffer[4] === 0x0d &&
    buffer[5] === 0x0a &&
    buffer[6] === 0x1a &&
    buffer[7] === 0x0a
  ) {
    return 'png';
  }

  // WebP magic bytes: RIFF....WEBP
  if (
    buffer.subarray(0, 4).toString('ascii') === 'RIFF' &&
    buffer.subarray(8, 12).toString('ascii') === 'WEBP'
  ) {
    return 'webp';
  }

  return null;
}

export async function saveValidatedImage(file: Express.Multer.File): Promise<string> {
  if (file.size > MAX_FILE_SIZE) {
    throw new Error('Rasm hajmi 5 MB dan oshmasligi kerak.');
  }

  const ext = detectImageExtension(file.buffer);
  if (!ext) {
    throw new Error('Fayl haqiqiy JPG, PNG yoki WebP rasm emas.');
  }

  await fs.mkdir(UPLOADS_DIR, { recursive: true });

  const safeFilename = `${crypto.randomUUID()}.${ext}`;
  const resolvedPath = path.resolve(UPLOADS_DIR, safeFilename);

  if (!resolvedPath.startsWith(UPLOADS_DIR + path.sep)) {
    throw new Error('Fayl manzili xavfsizlik tekshiruvidan o‘tmadi.');
  }

  await fs.writeFile(resolvedPath, file.buffer);
  return `/uploads/${safeFilename}`;
}

export function resolveSafeUploadPath(requestedName: string): string | null {
  const base = path.basename(requestedName);
  if (!/^[a-f0-9-]+\.(jpg|png|webp)$/i.test(base)) {
    return null;
  }
  const resolved = path.resolve(UPLOADS_DIR, base);
  if (!resolved.startsWith(UPLOADS_DIR + path.sep)) {
    return null;
  }
  return resolved;
}
