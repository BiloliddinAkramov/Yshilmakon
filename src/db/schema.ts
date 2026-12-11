import { relations } from 'drizzle-orm';
import {
  boolean,
  integer,
  pgTable,
  serial,
  text,
  timestamp,
} from 'drizzle-orm/pg-core';

export const users = pgTable('users', {
  id: serial('id').primaryKey(),
  uid: text('uid').notNull().unique(),
  email: text('email').notNull(),
  createdAt: timestamp('created_at').defaultNow().notNull(),
});

export const schools = pgTable('schools', {
  id: serial('id').primaryKey(),
  name: text('name').notNull(),
  number: text('number').notNull(),
  address: text('address').notNull(),
  logoUrl: text('logo_url'),
  accessCode: text('access_code').notNull().unique(),
  isActive: boolean('is_active').default(true).notNull(),
  createdAt: timestamp('created_at').defaultNow().notNull(),
});

export const workTypes = pgTable('work_types', {
  id: serial('id').primaryKey(),
  name: text('name').notNull(),
  points: integer('points').notNull(),
  icon: text('icon').notNull(),
  metricKind: text('metric_kind').default('general').notNull(), // 'trees' | 'paper' | 'general'
});

export const works = pgTable('works', {
  id: serial('id').primaryKey(),
  schoolId: integer('school_id')
    .references(() => schools.id, { onDelete: 'cascade' })
    .notNull(),
  typeId: integer('type_id')
    .references(() => workTypes.id, { onDelete: 'restrict' })
    .notNull(),
  title: text('title').notNull(),
  description: text('description').notNull(),
  workDate: text('work_date').notNull(), // YYYY-MM-DD
  quantity: integer('quantity').default(0).notNull(),
  status: text('status').default('pending').notNull(), // 'pending' | 'approved' | 'rejected'
  rejectReason: text('reject_reason'),
  createdAt: timestamp('created_at').defaultNow().notNull(),
});

export const workImages = pgTable('work_images', {
  id: serial('id').primaryKey(),
  workId: integer('work_id')
    .references(() => works.id, { onDelete: 'cascade' })
    .notNull(),
  imageUrl: text('image_url').notNull(),
});

export const admins = pgTable('admins', {
  id: serial('id').primaryKey(),
  login: text('login').notNull().unique(),
  passwordHash: text('password_hash').notNull(),
  email: text('email'),
  createdAt: timestamp('created_at').defaultNow().notNull(),
});

export const adminActivityLogs = pgTable('admin_activity_logs', {
  id: serial('id').primaryKey(),
  actor: text('actor').notNull(),
  action: text('action').notNull(),
  target: text('target').notNull(),
  createdAt: timestamp('created_at').defaultNow().notNull(),
});

export const schoolsRelations = relations(schools, ({ many }) => ({
  works: many(works),
}));

export const workTypesRelations = relations(workTypes, ({ many }) => ({
  works: many(works),
}));

export const worksRelations = relations(works, ({ one, many }) => ({
  school: one(schools, {
    fields: [works.schoolId],
    references: [schools.id],
  }),
  workType: one(workTypes, {
    fields: [works.typeId],
    references: [workTypes.id],
  }),
  images: many(workImages),
}));

export const workImagesRelations = relations(workImages, ({ one }) => ({
  work: one(works, {
    fields: [workImages.workId],
    references: [works.id],
  }),
}));
