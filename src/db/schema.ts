import { index, integer, primaryKey, real, sqliteTable, text } from 'drizzle-orm/sqlite-core';

import type { TopicPattern } from '@/theme/topics';

/** Granularité des questions : 1 Essentiel, 2 Standard, 3 Expert. */
export type Granularity = 1 | 2 | 3;
export type SourceType = 'pdf' | 'pptx' | 'text';
export type ReviewResult = 'known' | 'unknown';
export type ThemeSetting = 'system' | 'light' | 'dark';

const createdAt = () => integer('created_at', { mode: 'timestamp_ms' }).notNull();

/** Conglomérat du graphe. `color` contient un motif : la palette n'a pas de teinte par sujet. */
export const topics = sqliteTable('topics', {
  id: integer('id').primaryKey({ autoIncrement: true }),
  name: text('name').notNull(),
  color: text('color').$type<TopicPattern>().notNull(),
  createdAt: createdAt(),
});

export const topicLinks = sqliteTable(
  'topic_links',
  {
    topicAId: integer('topic_a_id')
      .notNull()
      .references(() => topics.id, { onDelete: 'cascade' }),
    topicBId: integer('topic_b_id')
      .notNull()
      .references(() => topics.id, { onDelete: 'cascade' }),
  },
  (t) => [primaryKey({ columns: [t.topicAId, t.topicBId] })],
);

export const documents = sqliteTable(
  'documents',
  {
    id: integer('id').primaryKey({ autoIncrement: true }),
    topicId: integer('topic_id')
      .notNull()
      .references(() => topics.id, { onDelete: 'cascade' }),
    title: text('title').notNull(),
    sourceType: text('source_type', { enum: ['pdf', 'pptx', 'text'] }).notNull(),
    granularity: integer('granularity').$type<Granularity>().notNull(),
    createdAt: createdAt(),
    /** Rappels mis en place en fin de lecture ; `null` : pas encore, ses questions ne sont pas révisées. */
    remindersStartedAt: integer('reminders_started_at', { mode: 'timestamp_ms' }),
    /** Questions de ce document par séance de révision ; `null` : toutes. */
    sessionCap: integer('session_cap'),
    /** Multiplie les intervalles : < 1 plus serré, > 1 plus espacé. */
    intervalScale: real('interval_scale').notNull().default(1),
    /** Dernier palier avant « acquise » (3 = un mois… 6 = un an) ; `null` : chaque année, toujours. */
    masteryStep: integer('mastery_step').default(6),
  },
  (t) => [index('documents_topic_idx').on(t.topicId)],
);

export const sections = sqliteTable(
  'sections',
  {
    id: integer('id').primaryKey({ autoIncrement: true }),
    documentId: integer('document_id')
      .notNull()
      .references(() => documents.id, { onDelete: 'cascade' }),
    order: integer('sort_order').notNull(),
    title: text('title').notNull(),
    /** Markdown. */
    content: text('content').notNull(),
    /** Fin de la première lecture de la partie (questions de l'encadré faites). */
    readAt: integer('read_at', { mode: 'timestamp_ms' }),
  },
  (t) => [index('sections_document_idx').on(t.documentId, t.order)],
);

export const questions = sqliteTable(
  'questions',
  {
    id: integer('id').primaryKey({ autoIncrement: true }),
    sectionId: integer('section_id')
      .notNull()
      .references(() => sections.id, { onDelete: 'cascade' }),
    prompt: text('prompt').notNull(),
    answer: text('answer').notNull(),
    createdAt: createdAt(),
  },
  (t) => [index('questions_section_idx').on(t.sectionId)],
);

/** step 0 = pas encore lue ; 1 à 6 = paliers [1, 7, 30, 90, 180, 365] jours. */
export const reviewStates = sqliteTable(
  'review_states',
  {
    questionId: integer('question_id')
      .primaryKey()
      .references(() => questions.id, { onDelete: 'cascade' }),
    step: integer('step').notNull().default(0),
    dueAt: integer('due_at', { mode: 'timestamp_ms' }),
    lastReviewedAt: integer('last_reviewed_at', { mode: 'timestamp_ms' }),
    lapses: integer('lapses').notNull().default(0),
  },
  (t) => [index('review_states_due_idx').on(t.dueAt)],
);

export const reviewLogs = sqliteTable(
  'review_logs',
  {
    id: integer('id').primaryKey({ autoIncrement: true }),
    questionId: integer('question_id')
      .notNull()
      .references(() => questions.id, { onDelete: 'cascade' }),
    result: text('result', { enum: ['known', 'unknown'] }).notNull(),
    reviewedAt: integer('reviewed_at', { mode: 'timestamp_ms' }).notNull(),
  },
  (t) => [index('review_logs_question_idx').on(t.questionId)],
);

/** Une seule ligne (id = 1). */
export const settings = sqliteTable('settings', {
  id: integer('id').primaryKey(),
  reminderTime: text('reminder_time').notNull().default('08:00'),
  defaultGranularity: integer('default_granularity').$type<Granularity>().notNull().default(2),
  theme: text('theme', { enum: ['system', 'light', 'dark'] }).notNull().default('system'),
});

export type Topic = typeof topics.$inferSelect;
export type DocumentRow = typeof documents.$inferSelect;
export type Section = typeof sections.$inferSelect;
export type Question = typeof questions.$inferSelect;
export type ReviewState = typeof reviewStates.$inferSelect;
export type Settings = typeof settings.$inferSelect;
