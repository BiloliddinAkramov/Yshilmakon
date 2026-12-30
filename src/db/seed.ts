import * as dotenv from 'dotenv';
import bcrypt from 'bcryptjs';
import { eq } from 'drizzle-orm';
import { db } from './index.ts';
import {
  admins,
  schools,
  workTypes,
} from './schema.ts';

dotenv.config();

const DEFAULT_WORK_TYPES = [
  { name: 'Daraxt ekish', points: 10, icon: 'tree-pine', metricKind: 'trees' },
  { name: "Makulatura yig'ish", points: 8, icon: 'recycle', metricKind: 'paper' },
  { name: 'Maktab hovlisini obodonlashtirish', points: 7, icon: 'flower-2', metricKind: 'general' },
  { name: 'Tozalash aksiyasi', points: 6, icon: 'wind', metricKind: 'general' },
  { name: 'Ekologik dars/tadbir', points: 5, icon: 'book-open', metricKind: 'general' },
];

const SAMPLE_SCHOOLS = [
  {
    name: 'Quva tumani 21-maktab',
    number: '21',
    address: 'Farg‘ona viloyati, Quva tumani',
    accessCode: 'QUVA-021',
    isActive: true,
  },
  {
    name: 'Quva tumani 56-maktab',
    number: '56',
    address: 'Farg‘ona viloyati, Quva tumani',
    accessCode: 'QUVA-056',
    isActive: true,
  },
  {
    name: 'Quva tumani 15-maktab',
    number: '15',
    address: 'Farg‘ona viloyati, Quva tumani',
    accessCode: 'QUVA-015',
    isActive: true,
  },
  {
    name: 'Quva tumani 29-maktab',
    number: '29',
    address: 'Farg‘ona viloyati, Quva tumani',
    accessCode: 'QUVA-029',
    isActive: true,
  },
];

async function seed() {
  console.log('Seeding Yashil Maktab database...');

  // 1. Seed work types
  const existingTypes = await db.select().from(workTypes);
  const typeMap = new Map<string, number>();

  if (existingTypes.length === 0) {
    const inserted = await db.insert(workTypes).values(DEFAULT_WORK_TYPES).returning();
    for (const t of inserted) {
      typeMap.set(t.name, t.id);
    }
  } else {
    for (const t of existingTypes) {
      typeMap.set(t.name, t.id);
    }
  }

  // 2. Seed schools
  const existingSchools = await db.select().from(schools);
  const schoolMap = new Map<string, number>();

  if (existingSchools.length === 0) {
    const inserted = await db.insert(schools).values(SAMPLE_SCHOOLS).returning();
    for (const s of inserted) {
      schoolMap.set(s.number, s.id);
    }
  } else {
    for (const s of existingSchools) {
      schoolMap.set(s.number, s.id);
    }
  }

  // 3. Seed admin if ADMIN_LOGIN and ADMIN_PASSWORD are provided via env
  const envLogin = process.env['ADMIN_LOGIN']?.trim();
  const envPassword = process.env['ADMIN_PASSWORD']?.trim();
  if (envLogin && envPassword) {
    const existingAdmin = await db
      .select()
      .from(admins)
      .where(eq(admins.login, envLogin))
      .limit(1);
    if (existingAdmin.length === 0) {
      const passwordHash = await bcrypt.hash(envPassword, 12);
      await db.insert(admins).values({ login: envLogin, passwordHash });
      console.log(`Initial admin '${envLogin}' created.`);
    }
  }

  // 4. Skip synthetic demo works for real district school list
  console.log(`Seeded ${schoolMap.size} schools.`);

  console.log('Seed completed successfully.');
  process.exit(0);
}

seed().catch((err) => {
  console.error('Seed failed:', err);
  process.exit(1);
});
