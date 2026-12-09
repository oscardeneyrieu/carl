import { eq } from 'drizzle-orm';

import {
  createDocument,
  deleteDocument,
  deleteQuestion,
  findOrCreateTopic,
  getQuestion,
  getReadingDocument,
  getSettings,
  listDocuments,
  markSectionRead,
  DEFAULT_REVIEW_SETTINGS,
  startReminders,
  updateQuestion,
} from '@/db/repositories';
import { questions, reviewStates } from '@/db/schema';
import { SEED_DOCUMENT_TITLE, seedIfEmpty } from '@/db/seed';
import type { CarlDb } from '@/db/types';
import { DAY_MS } from '@/lib/time';
import { createTestDb } from '@/test-utils/test-db';

const NOW = new Date('2026-12-09T08:00:00Z');

function createSample(db: CarlDb, title = 'Doc'): number {
  const topic = findOrCreateTopic(db, 'Sujet', NOW);
  return createDocument(
    db,
    {
      topicId: topic.id,
      title,
      sourceType: 'text',
      granularity: 2,
      parts: [
        { title: 'Un', content: 'A', questions: [{ prompt: 'Q1', answer: 'R1' }, { prompt: 'Q2', answer: 'R2' }] },
        { title: 'Deux', content: 'B', questions: [{ prompt: 'Q3', answer: 'R3' }] },
      ],
    },
    NOW,
  );
}

describe('repositories', () => {
  let db: CarlDb;

  beforeEach(() => {
    db = createTestDb();
  });

  describe('findOrCreateTopic', () => {
    it('reuses a topic with the same name and gives new topics the next pattern', () => {
      const first = findOrCreateTopic(db, 'Histoire', NOW);
      const again = findOrCreateTopic(db, 'Histoire', NOW);
      const second = findOrCreateTopic(db, 'Biologie', NOW);

      expect(again.id).toBe(first.id);
      expect(first.color).toBe('solid');
      expect(second.color).toBe('hatch');
    });
  });

  describe('createDocument + getReadingDocument', () => {
    it('stores parts in order with their questions, all unread at step 0', () => {
      const id = createSample(db);

      const document = getReadingDocument(db, id);

      expect(document?.title).toBe('Doc');
      expect(document?.topicName).toBe('Sujet');
      expect(document?.sections.map((s) => s.title)).toEqual(['Un', 'Deux']);
      expect(document?.sections[0].questions.map((q) => q.prompt)).toEqual(['Q1', 'Q2']);
      expect(document?.sections.every((s) => !s.read)).toBe(true);
      expect(db.select().from(reviewStates).all().every((s) => s.step === 0 && s.dueAt === null)).toBe(true);
    });

    it('returns null for an unknown document', () => {
      expect(getReadingDocument(db, 999)).toBeNull();
    });

    it('counts a part without questions as read once it was passed', () => {
      const topic = findOrCreateTopic(db, 'Sujet', NOW);
      const id = createDocument(
        db,
        {
          topicId: topic.id,
          title: 'Vide',
          sourceType: 'text',
          granularity: 1,
          parts: [{ title: 'Seule', content: 'x', questions: [] }],
        },
        NOW,
      );

      expect(getReadingDocument(db, id)?.sections[0].read).toBe(false);
      markSectionRead(db, getReadingDocument(db, id)!.sections[0].id, NOW);

      expect(getReadingDocument(db, id)?.sections[0].read).toBe(true);
      expect(listDocuments(db)[0]).toMatchObject({ sectionCount: 1, readCount: 1, questionCount: 0, remindersStarted: false });
    });
  });

  describe('markSectionRead', () => {
    it('marks the part read but waits for the end of the reading to plan its questions', () => {
      const id = createSample(db);
      const first = getReadingDocument(db, id)!.sections[0];

      markSectionRead(db, first.id, NOW);

      expect(getReadingDocument(db, id)!.sections[0].read).toBe(true);
      expect(db.select().from(reviewStates).all().every((state) => state.step === 0)).toBe(true);
    });

    it('plans the part questions right away once the reminders run, and leaves other parts alone', () => {
      const id = createSample(db);
      const [first, second] = getReadingDocument(db, id)!.sections;
      startReminders(db, id, DEFAULT_REVIEW_SETTINGS, NOW);

      markSectionRead(db, first.id, NOW);

      const states = db.select().from(reviewStates).all();
      const firstIds = new Set(first.questions.map((q) => q.id));
      for (const state of states) {
        if (firstIds.has(state.questionId)) {
          expect(state.step).toBe(1);
          expect(state.dueAt?.getTime()).toBe(NOW.getTime() + DAY_MS);
        } else {
          expect(state.step).toBe(0);
        }
      }
      const reloaded = getReadingDocument(db, id)!;
      expect(reloaded.sections[0].read).toBe(true);
      expect(reloaded.sections[1].read).toBe(false);
      expect(second.read).toBe(false);
    });

    it('does not reschedule questions already scheduled (rereading)', () => {
      const id = createSample(db);
      const first = getReadingDocument(db, id)!.sections[0];
      markSectionRead(db, first.id, NOW);
      startReminders(db, id, DEFAULT_REVIEW_SETTINGS, NOW);

      markSectionRead(db, first.id, new Date(NOW.getTime() + 5 * DAY_MS));

      const state = db.select().from(reviewStates).where(eq(reviewStates.questionId, first.questions[0].id)).get();
      expect(state?.dueAt?.getTime()).toBe(NOW.getTime() + DAY_MS);
    });

    it('does nothing for a part without questions', () => {
      expect(() => markSectionRead(db, 12345, NOW)).not.toThrow();
    });
  });

  describe('listDocuments', () => {
    it('lists newest first with reading progress and question count', () => {
      const older = createSample(db, 'Ancien');
      const newer = createSample(db, 'Récent');
      markSectionRead(db, getReadingDocument(db, older)!.sections[0].id, NOW);

      const list = listDocuments(db);

      expect(list.map((d) => d.id)).toEqual([newer, older]);
      expect(list[1]).toMatchObject({ title: 'Ancien', sectionCount: 2, readCount: 1, questionCount: 3 });
      expect(list[0]).toMatchObject({ readCount: 0 });
    });

    it('returns an empty list when there is no document', () => {
      expect(listDocuments(db)).toEqual([]);
    });
  });

  describe('questions', () => {
    it('updates and deletes a question (and its review state)', () => {
      const id = createSample(db);
      const questionId = getReadingDocument(db, id)!.sections[0].questions[0].id;

      updateQuestion(db, questionId, { prompt: 'Nouvelle ?', answer: 'Nouvelle.' });
      expect(getQuestion(db, questionId)).toMatchObject({ prompt: 'Nouvelle ?', answer: 'Nouvelle.' });

      deleteQuestion(db, questionId);
      expect(getQuestion(db, questionId)).toBeNull();
      expect(db.select().from(reviewStates).where(eq(reviewStates.questionId, questionId)).get()).toBeUndefined();
    });
  });

  describe('deleteDocument', () => {
    it('removes the document with its parts and questions', () => {
      const id = createSample(db);

      deleteDocument(db, id);

      expect(getReadingDocument(db, id)).toBeNull();
      expect(db.select().from(questions).all()).toHaveLength(0);
    });
  });

  describe('settings and seed', () => {
    it('creates default settings once', () => {
      const first = getSettings(db);
      const second = getSettings(db);

      expect(first).toEqual({ id: 1, reminderTime: '08:00', defaultGranularity: 2, theme: 'system' });
      expect(second).toEqual(first);
    });

    it('seeds an empty database once, with a readable example', () => {
      expect(seedIfEmpty(db, NOW)).toBe(true);
      expect(seedIfEmpty(db, NOW)).toBe(false);

      const [summary] = listDocuments(db);
      expect(summary).toMatchObject({ title: SEED_DOCUMENT_TITLE, topicName: 'Exemple', sectionCount: 2 });
      expect(summary.questionCount).toBeGreaterThanOrEqual(6);
    });
  });
});
