import Database from 'better-sqlite3';
import { eq } from 'drizzle-orm';
import fs from 'node:fs';
import path from 'node:path';

import {
  countDueQuestions,
  createDocument,
  DEFAULT_REVIEW_SETTINGS,
  findOrCreateTopic,
  getDocumentReminders,
  getReadingDocument,
  listDocuments,
  listDueQuestions,
  markSectionRead,
  nextReviewDate,
  recordReview,
  startReminders,
} from '@/db/repositories';
import { reviewStates } from '@/db/schema';
import type { CarlDb } from '@/db/types';
import { addDays } from '@/lib/time';
import { createTestDb } from '@/test-utils/test-db';

const NOW = new Date(2026, 11, 9, 8, 0);
let db: CarlDb;

/** Document de deux parties (3 + 2 questions), lu en entier à NOW. */
function readDocument(title = 'Doc'): number {
  const topic = findOrCreateTopic(db, 'Sujet', NOW);
  const id = createDocument(
    db,
    {
      topicId: topic.id,
      title,
      sourceType: 'pdf',
      granularity: 2,
      parts: [
        { title: 'Un', content: 'A', questions: ['Q1', 'Q2', 'Q3'].map((prompt) => ({ prompt, answer: 'R' })) },
        { title: 'Deux', content: 'B', questions: ['Q4', 'Q5'].map((prompt) => ({ prompt, answer: 'R' })) },
      ],
    },
    NOW,
  );
  for (const section of getReadingDocument(db, id)!.sections) markSectionRead(db, section.id, NOW);
  return id;
}

beforeEach(() => {
  db = createTestDb();
});

describe('startReminders', () => {
  it('keeps a finished reading out of the reviews until the reminders are set', () => {
    const id = readDocument();
    const tomorrow = addDays(NOW, 1);

    expect(countDueQuestions(db, tomorrow)).toBe(0);
    expect(nextReviewDate(db, NOW)).toBeNull();
    expect(getDocumentReminders(db, id)).toEqual({ ...DEFAULT_REVIEW_SETTINGS, title: 'Doc', remindersStartedAt: null });

    startReminders(db, id, DEFAULT_REVIEW_SETTINGS, NOW);

    expect(countDueQuestions(db, tomorrow)).toBe(5);
    expect(nextReviewDate(db, NOW)).toEqual(tomorrow);
    expect(listDocuments(db)[0].remindersStarted).toBe(true);
    expect(getReadingDocument(db, id)!.remindersStarted).toBe(true);
  });

  it('applies the chosen frequency and recurrence to the first review and the next ones', () => {
    const id = readDocument();
    startReminders(db, id, { sessionCap: null, intervalScale: 2, masteryStep: 2 }, NOW);
    const due = addDays(NOW, 2);
    const [first] = listDueQuestions(db, due);

    expect(countDueQuestions(db, addDays(NOW, 1))).toBe(0);
    expect(recordReview(db, first.id, 'known', due)).toMatchObject({ step: 2, dueAt: addDays(due, 14) });
    expect(recordReview(db, first.id, 'known', addDays(due, 14))).toMatchObject({ step: 2, dueAt: null });
  });

  it('changes only the settings when called again', () => {
    const id = readDocument();
    startReminders(db, id, DEFAULT_REVIEW_SETTINGS, NOW);

    startReminders(db, id, { sessionCap: 3, intervalScale: 0.5, masteryStep: null }, addDays(NOW, 4));

    expect(getDocumentReminders(db, id)).toEqual({
      title: 'Doc',
      sessionCap: 3,
      intervalScale: 0.5,
      masteryStep: null,
      remindersStartedAt: NOW,
    });
    const states = db.select().from(reviewStates).all();
    expect(states.every((state) => state.dueAt?.getTime() === addDays(NOW, 1).getTime())).toBe(true);
  });

  it.each([
    { ...DEFAULT_REVIEW_SETTINGS, sessionCap: 0 },
    { ...DEFAULT_REVIEW_SETTINGS, sessionCap: 2.5 },
    { ...DEFAULT_REVIEW_SETTINGS, intervalScale: -1 },
    { ...DEFAULT_REVIEW_SETTINGS, masteryStep: 9 },
  ])('refuses settings that make no sense: %p', (settings) => {
    const id = readDocument();
    expect(() => startReminders(db, id, settings, NOW)).toThrow(RangeError);
    expect(getDocumentReminders(db, id)?.remindersStartedAt).toBeNull();
  });

  it('ignores an unknown document', () => {
    expect(() => startReminders(db, 999, DEFAULT_REVIEW_SETTINGS, NOW)).not.toThrow();
    expect(getDocumentReminders(db, 999)).toBeNull();
  });
});

describe('questions per session', () => {
  it('takes at most the cap of each document, most overdue first, and leaves the rest due', () => {
    const capped = readDocument('Plafonné');
    const free = readDocument('Libre');
    startReminders(db, capped, { ...DEFAULT_REVIEW_SETTINGS, sessionCap: 2 }, NOW);
    startReminders(db, free, DEFAULT_REVIEW_SETTINGS, NOW);
    const due = addDays(NOW, 1);

    const session = listDueQuestions(db, due);

    expect(session.filter((question) => question.documentTitle === 'Plafonné').map((question) => question.prompt)).toEqual([
      'Q1',
      'Q2',
    ]);
    expect(session.filter((question) => question.documentTitle === 'Libre')).toHaveLength(5);
    expect(countDueQuestions(db, due)).toBe(7);

    for (const question of session) recordReview(db, question.id, 'known', due);
    expect(listDueQuestions(db, due).map((question) => question.prompt)).toEqual(['Q3', 'Q4']);
    expect(db.select().from(reviewStates).where(eq(reviewStates.step, 1)).all()).toHaveLength(3);
  });
});

describe('migration 0001 on a base from step 2', () => {
  const folder = path.join(__dirname, '..', 'migrations');
  const statements = (file: string) =>
    fs
      .readFileSync(path.join(folder, file), 'utf8')
      .split('--> statement-breakpoint')
      .map((statement) => statement.trim())
      .filter(Boolean);

  it('keeps reminders running for parts already read and leaves the rest to the new flow', () => {
    const sqlite = new Database(':memory:');
    for (const statement of statements('0000_init.sql')) sqlite.exec(statement);
    const created = NOW.getTime();
    sqlite.exec(`
      INSERT INTO topics (id, name, color, created_at) VALUES (1, 'Sujet', 'solid', ${created});
      INSERT INTO documents (id, topic_id, title, source_type, granularity, created_at) VALUES
        (1, 1, 'Lu', 'text', 2, ${created}), (2, 1, 'Pas lu', 'text', 2, ${created});
      INSERT INTO sections (id, document_id, sort_order, title, content) VALUES
        (1, 1, 0, 'Lue', 'x'), (2, 1, 1, 'Pas lue', 'y'), (3, 2, 0, 'Pas lue', 'z'), (4, 2, 1, 'Sans question', 'w');
      INSERT INTO questions (id, section_id, prompt, answer, created_at) VALUES
        (1, 1, 'Q', 'R', ${created}), (2, 2, 'Q', 'R', ${created}), (3, 3, 'Q', 'R', ${created});
      INSERT INTO review_states (question_id, step, due_at, lapses) VALUES
        (1, 2, ${created}, 0), (2, 0, NULL, 0), (3, 0, NULL, 0);
    `);

    for (const statement of statements('0001_reading_and_review_plan.sql')) sqlite.exec(statement);

    expect(sqlite.prepare('SELECT id, read_at FROM sections ORDER BY id').all()).toEqual([
      { id: 1, read_at: created },
      { id: 2, read_at: null },
      { id: 3, read_at: null },
      // Une partie sans question comptait déjà comme lue ; elle ne lance pas les rappels.
      { id: 4, read_at: created },
    ]);
    expect(
      sqlite.prepare('SELECT id, reminders_started_at, interval_scale, mastery_step, session_cap FROM documents ORDER BY id').all(),
    ).toEqual([
      { id: 1, reminders_started_at: created, interval_scale: 1, mastery_step: 6, session_cap: null },
      { id: 2, reminders_started_at: null, interval_scale: 1, mastery_step: 6, session_cap: null },
    ]);
  });
});
