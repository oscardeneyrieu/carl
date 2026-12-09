import { eq } from 'drizzle-orm';

import {
  countDueQuestions,
  createDocument,
  findOrCreateTopic,
  getReadingDocument,
  getSettings,
  listDueQuestions,
  markSectionRead,
  nextReviewDate,
  recordReview,
  DEFAULT_REVIEW_SETTINGS,
  startReminders,
  updateSettings,
} from '@/db/repositories';
import { reviewLogs, reviewStates } from '@/db/schema';
import type { CarlDb } from '@/db/types';
import { isReminderTime } from '@/lib/reminders';
import { addDays } from '@/lib/time';
import { createTestDb } from '@/test-utils/test-db';

const NOW = new Date('2026-12-09T08:00:00Z');
const TOMORROW = addDays(NOW, 1);

let db: CarlDb;

/** Un document de deux parties ; la première est lue à NOW (ses 2 questions dues demain). */
function readFirstPart(): { dueIds: number[]; unreadIds: number[] } {
  const topic = findOrCreateTopic(db, 'Mémoire', NOW);
  const documentId = createDocument(
    db,
    {
      topicId: topic.id,
      title: 'Oubli',
      sourceType: 'text',
      granularity: 2,
      parts: [
        { title: 'Courbe', content: 'A', questions: [{ prompt: 'Q1', answer: 'R1' }, { prompt: 'Q2', answer: 'R2' }] },
        { title: 'Espacer', content: 'B', questions: [{ prompt: 'Q3', answer: 'R3' }] },
      ],
    },
    NOW,
  );
  const [first, second] = getReadingDocument(db, documentId)!.sections;
  markSectionRead(db, first.id, NOW);
  startReminders(db, documentId, DEFAULT_REVIEW_SETTINGS, NOW);
  return { dueIds: first.questions.map((q) => q.id), unreadIds: second.questions.map((q) => q.id) };
}

beforeEach(() => {
  db = createTestDb();
});

describe('listDueQuestions', () => {
  it('lists read questions due by the given date, with their context', () => {
    const { dueIds } = readFirstPart();

    expect(listDueQuestions(db, NOW)).toEqual([]);
    const due = listDueQuestions(db, TOMORROW);

    expect(due.map((q) => q.id)).toEqual(dueIds);
    expect(due[0]).toMatchObject({
      prompt: 'Q1',
      answer: 'R1',
      step: 1,
      topicName: 'Mémoire',
      documentTitle: 'Oubli',
      sectionTitle: 'Courbe',
    });
  });

  it('never lists questions that were not read yet', () => {
    const { unreadIds } = readFirstPart();

    expect(listDueQuestions(db, addDays(NOW, 400)).map((q) => q.id)).not.toContain(unreadIds[0]);
  });
});

describe('recordReview', () => {
  it('applies the scheduler and logs the answer', () => {
    const { dueIds } = readFirstPart();

    const known = recordReview(db, dueIds[0], 'known', TOMORROW);
    const unknown = recordReview(db, dueIds[1], 'unknown', TOMORROW);

    expect(known).toMatchObject({ step: 2, dueAt: addDays(TOMORROW, 7), lapses: 0 });
    expect(unknown).toMatchObject({ step: 1, dueAt: addDays(TOMORROW, 1), lapses: 1 });
    const stored = db.select().from(reviewStates).where(eq(reviewStates.questionId, dueIds[0])).get();
    expect(stored).toMatchObject({ step: 2, lastReviewedAt: TOMORROW });
    expect(db.select().from(reviewLogs).all()).toEqual([
      expect.objectContaining({ questionId: dueIds[0], result: 'known', reviewedAt: TOMORROW }),
      expect.objectContaining({ questionId: dueIds[1], result: 'unknown', reviewedAt: TOMORROW }),
    ]);
    expect(countDueQuestions(db, TOMORROW)).toBe(0);
  });

  it('records an answer once: a second tap or an unread question changes nothing', () => {
    const { dueIds, unreadIds } = readFirstPart();

    expect(recordReview(db, dueIds[0], 'known', TOMORROW)).toMatchObject({ step: 2 });
    expect(recordReview(db, dueIds[0], 'known', TOMORROW)).toBeNull();
    expect(recordReview(db, unreadIds[0], 'known', TOMORROW)).toBeNull();
    expect(recordReview(db, dueIds[1], 'known', NOW)).toBeNull();

    expect(db.select().from(reviewLogs).all()).toHaveLength(1);
    expect(db.select().from(reviewStates).where(eq(reviewStates.questionId, unreadIds[0])).get()).toMatchObject({ step: 0 });
  });

  it('returns null for a deleted question', () => {
    expect(recordReview(db, 999, 'known', NOW)).toBeNull();
    expect(db.select().from(reviewLogs).all()).toEqual([]);
  });
});

describe('nextReviewDate', () => {
  it('gives the earliest planned review after now, or null', () => {
    expect(nextReviewDate(db, NOW)).toBeNull();
    const { dueIds } = readFirstPart();

    expect(nextReviewDate(db, NOW)).toEqual(TOMORROW);

    recordReview(db, dueIds[0], 'known', TOMORROW);
    recordReview(db, dueIds[1], 'known', TOMORROW);
    expect(nextReviewDate(db, TOMORROW)).toEqual(addDays(TOMORROW, 7));
  });
});

describe('settings', () => {
  it('updates and keeps the other values', () => {
    expect(getSettings(db)).toMatchObject({ reminderTime: '08:00', defaultGranularity: 2, theme: 'system' });

    const updated = updateSettings(db, { reminderTime: '19:30', theme: 'dark' });

    expect(updated).toMatchObject({ reminderTime: '19:30', defaultGranularity: 2, theme: 'dark' });
    expect(updateSettings(db, { defaultGranularity: 3 })).toMatchObject({ reminderTime: '19:30', defaultGranularity: 3 });
  });

  it('refuses a malformed reminder time', () => {
    expect(() => updateSettings(db, { reminderTime: '25:00' })).toThrow(RangeError);
    expect(getSettings(db).reminderTime).toBe('08:00');
  });

  it('refuses an unknown theme or granularity and accepts an empty update', () => {
    expect(() => updateSettings(db, { theme: 'sepia' as never })).toThrow(RangeError);
    expect(() => updateSettings(db, { defaultGranularity: 4 as never })).toThrow(RangeError);

    expect(updateSettings(db, {})).toMatchObject({ theme: 'system', defaultGranularity: 2 });
  });

  it.each([
    ['08:00', true],
    ['23:59', true],
    ['8:00', false],
    ['24:00', false],
    ['12:60', false],
  ])('isReminderTime(%s) is %s', (value, expected) => {
    expect(isReminderTime(value)).toBe(expected);
  });
});
