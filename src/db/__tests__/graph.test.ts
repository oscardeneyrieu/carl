import { eq } from 'drizzle-orm';

import {
  countDueQuestions,
  createDocument,
  findOrCreateTopic,
  getReadingDocument,
  getTopicDetail,
  getTopicGraph,
  linkTopics,
  listDueQuestions,
  markSectionRead,
  nextReviewDate,
  recordReview,
  startReminders,
  DEFAULT_REVIEW_SETTINGS,
} from '@/db/repositories';
import { MASTERED_STEP } from '@/db/repositories/graph';
import { reviewStates, topics } from '@/db/schema';
import type { CarlDb } from '@/db/types';
import { addDays } from '@/lib/time';
import { createTestDb } from '@/test-utils/test-db';

const NOW = new Date('2026-12-09T08:00:00Z');
const TOMORROW = addDays(NOW, 1);

let db: CarlDb;

function addDocument(topicName: string, title: string, questionCount: number): number {
  const topic = findOrCreateTopic(db, topicName, NOW);
  return createDocument(
    db,
    {
      topicId: topic.id,
      title,
      sourceType: 'text',
      granularity: 2,
      parts: [
        {
          title: 'Partie',
          content: 'Texte',
          questions: Array.from({ length: questionCount }, (_, i) => ({ prompt: `Q${i}`, answer: `R${i}` })),
        },
      ],
    },
    NOW,
  );
}

/** Lit l'unique partie et met les rappels en place : toutes les questions sont dues demain. */
function readAndStart(documentId: number, sessionCap: number | null = null): number[] {
  const [section] = getReadingDocument(db, documentId)!.sections;
  markSectionRead(db, section.id, NOW);
  startReminders(db, documentId, { ...DEFAULT_REVIEW_SETTINGS, sessionCap }, NOW);
  return section.questions.map((q) => q.id);
}

beforeEach(() => {
  db = createTestDb();
});

describe('getTopicGraph', () => {
  it('returns an empty graph when there is no document', () => {
    findOrCreateTopic(db, 'Vide', NOW);

    expect(getTopicGraph(db, NOW)).toEqual({ topics: [], links: [], dueTotal: 0 });
  });

  it('groups documents by topic, oldest topic first, with their question counts', () => {
    addDocument('Mémoire', 'Oubli', 3);
    addDocument('Mémoire', 'Rappel', 2);
    addDocument('Sommeil', 'Cycles', 1);

    const graph = getTopicGraph(db, NOW);

    expect(graph.topics.map((t) => t.name)).toEqual(['Mémoire', 'Sommeil']);
    expect(graph.topics[0].pattern).toBe('solid');
    expect(graph.topics[1].pattern).toBe('hatch');
    expect(graph.topics[0].documents).toEqual([
      { id: expect.any(Number), title: 'Oubli', questionCount: 3, masteredCount: 0, dueCount: 0 },
      { id: expect.any(Number), title: 'Rappel', questionCount: 2, masteredCount: 0, dueCount: 0 },
    ]);
  });

  it('leaves out topics without documents and their links', () => {
    addDocument('Mémoire', 'Oubli', 1);
    const empty = findOrCreateTopic(db, 'Vide', NOW);
    const memory = db.select().from(topics).where(eq(topics.name, 'Mémoire')).get()!;
    linkTopics(db, empty.id, ['Mémoire']);

    const graph = getTopicGraph(db, NOW);

    expect(graph.topics.map((t) => t.id)).toEqual([memory.id]);
    expect(graph.links).toEqual([]);
  });

  it('lists links between topics that have documents', () => {
    addDocument('Mémoire', 'Oubli', 1);
    addDocument('Sommeil', 'Cycles', 1);
    const [memory, sleep] = getTopicGraph(db, NOW).topics;
    linkTopics(db, sleep.id, ['Mémoire']);

    expect(getTopicGraph(db, NOW).links).toEqual([{ sourceId: memory.id, targetId: sleep.id }]);
  });

  it('counts due questions per document, capped by the session size, and in total', () => {
    const forgetting = addDocument('Mémoire', 'Oubli', 3);
    const recall = addDocument('Mémoire', 'Rappel', 4);
    readAndStart(forgetting);
    readAndStart(recall, 2);

    const today = getTopicGraph(db, NOW);
    const tomorrow = getTopicGraph(db, TOMORROW);

    expect(today.dueTotal).toBe(0);
    expect(tomorrow.topics[0].documents.map((d) => d.dueCount)).toEqual([3, 2]);
    expect(tomorrow.dueTotal).toBe(5);
  });

  it('does not count questions of documents whose reminders are not set', () => {
    const documentId = addDocument('Mémoire', 'Oubli', 2);
    const [section] = getReadingDocument(db, documentId)!.sections;
    markSectionRead(db, section.id, NOW);

    expect(getTopicGraph(db, TOMORROW).topics[0].documents[0].dueCount).toBe(0);
  });

  it('counts a question as mastered once it passed a review', () => {
    const documentId = addDocument('Mémoire', 'Oubli', 2);
    const [first, second] = readAndStart(documentId);
    recordReview(db, first, 'known', TOMORROW);
    recordReview(db, second, 'unknown', TOMORROW);

    const [document] = getTopicGraph(db, TOMORROW).topics[0].documents;
    const steps = db.select({ step: reviewStates.step }).from(reviewStates).all();

    expect(MASTERED_STEP).toBe(2);
    expect(steps.map((s) => s.step).sort()).toEqual([1, 2]);
    expect(document).toMatchObject({ masteredCount: 1, dueCount: 0 });
  });
});

describe('getTopicDetail', () => {
  it('returns null for an unknown topic', () => {
    expect(getTopicDetail(db, 42, NOW)).toBeNull();
  });

  it('returns the topic, its linked topics and its documents with their progress', () => {
    const forgetting = addDocument('Mémoire', 'Oubli', 2);
    addDocument('Mémoire', 'Rappel', 1);
    addDocument('Sommeil', 'Cycles', 1);
    const [memory, sleep] = getTopicGraph(db, NOW).topics;
    linkTopics(db, memory.id, ['Sommeil']);
    readAndStart(forgetting);

    const detail = getTopicDetail(db, memory.id, TOMORROW)!;

    expect(detail).toMatchObject({ id: memory.id, name: 'Mémoire', pattern: 'solid', dueCount: 2 });
    expect(detail.linked).toEqual([{ id: sleep.id, name: 'Sommeil', pattern: 'hatch' }]);
    expect(detail.documents.map((d) => [d.title, d.readCount, d.sectionCount, d.questionCount])).toEqual([
      ['Rappel', 0, 1, 1],
      ['Oubli', 1, 1, 2],
    ]);
  });
});

describe('listDueQuestions with a topic', () => {
  it('only lists the questions of that topic', () => {
    const forgetting = addDocument('Mémoire', 'Oubli', 2);
    const cycles = addDocument('Sommeil', 'Cycles', 1);
    const memoryIds = readAndStart(forgetting);
    readAndStart(cycles);
    const memory = db.select().from(topics).where(eq(topics.name, 'Mémoire')).get()!;

    expect(listDueQuestions(db, TOMORROW, { topicId: memory.id }).map((q) => q.id)).toEqual(memoryIds);
    expect(listDueQuestions(db, TOMORROW)).toHaveLength(3);
  });
});

describe('countDueQuestions and nextReviewDate with a topic', () => {
  it('only look at the questions of that topic', () => {
    const forgetting = addDocument('Mémoire', 'Oubli', 2);
    const cycles = addDocument('Sommeil', 'Cycles', 1);
    readAndStart(cycles);
    const memory = db.select().from(topics).where(eq(topics.name, 'Mémoire')).get()!;
    const sleep = db.select().from(topics).where(eq(topics.name, 'Sommeil')).get()!;

    expect(countDueQuestions(db, TOMORROW, { topicId: sleep.id })).toBe(1);
    expect(countDueQuestions(db, TOMORROW, { topicId: memory.id })).toBe(0);
    expect(nextReviewDate(db, NOW)).not.toBeNull();
    expect(nextReviewDate(db, NOW, { topicId: memory.id })).toBeNull();

    readAndStart(forgetting);
    expect(countDueQuestions(db, TOMORROW, { topicId: memory.id })).toBe(2);
    expect(countDueQuestions(db, TOMORROW)).toBe(3);
  });
});
