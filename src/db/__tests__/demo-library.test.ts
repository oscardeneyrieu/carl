import { addDemoLibrary, DEMO_LIBRARY_SIZE } from '@/db/demo-library';
import { DEMO_LIBRARY } from '@/db/demo-library-data';
import { countDueQuestions, deleteDocument, getTopicGraph, listDocuments } from '@/db/repositories';
import { seedIfEmpty } from '@/db/seed';
import { createTestDb } from '@/test-utils/test-db';

const NOW = new Date(2026, 11, 9, 10, 0);
const DEMO_DOCUMENT_COUNT = DEMO_LIBRARY.reduce((total, topic) => total + topic.documents.length, 0);

describe('addDemoLibrary', () => {
  it('adds every test document, grouped in linked topics', () => {
    const db = createTestDb();

    const added = addDemoLibrary(db, NOW);

    expect(added).toBe(DEMO_DOCUMENT_COUNT);
    expect(listDocuments(db)).toHaveLength(DEMO_DOCUMENT_COUNT);
    const graph = getTopicGraph(db, NOW);
    expect(graph.topics.map((topic) => topic.name)).toEqual(
      expect.arrayContaining(['Neurosciences', 'Mémoire', 'Sommeil', 'Astronomie', 'Physique']),
    );
    expect(graph.links.length).toBeGreaterThanOrEqual(5);
  });

  it('leaves documents at different stages: some due, some mastered, some unread', () => {
    const db = createTestDb();

    addDemoLibrary(db, NOW);

    const documents = getTopicGraph(db, NOW).topics.flatMap((topic) => topic.documents);
    expect(countDueQuestions(db, NOW)).toBeGreaterThan(0);
    expect(
      documents.some((document) => document.questionCount > 0 && document.masteredCount === document.questionCount),
    ).toBe(true);
    expect(documents.some((document) => document.dueCount > 0)).toBe(true);
    expect(listDocuments(db).some((document) => document.readCount === 0)).toBe(true);
  });

  it('adds only the missing documents to a library loaded before the second batch', () => {
    const db = createTestDb();
    addDemoLibrary(db, NOW);
    const removed = getTopicGraph(db, NOW).topics.filter((topic) => ['Chimie', 'Histoire'].includes(topic.name));
    const removedCount = removed.reduce((total, topic) => total + topic.documents.length, 0);
    for (const document of removed.flatMap((topic) => topic.documents)) deleteDocument(db, document.id);

    expect(addDemoLibrary(db, NOW)).toBe(removedCount);
    expect(listDocuments(db)).toHaveLength(DEMO_DOCUMENT_COUNT);
  });

  it('spans sciences and humanities, and announces its size', () => {
    const names = DEMO_LIBRARY.map((topic) => topic.name);

    expect(names).toEqual(expect.arrayContaining(['Chimie', 'Psychologie', 'Philosophie', 'Histoire', 'Économie']));
    expect(DEMO_LIBRARY_SIZE).toEqual({ topics: DEMO_LIBRARY.length, documents: DEMO_DOCUMENT_COUNT });
    expect(DEMO_DOCUMENT_COUNT).toBeGreaterThanOrEqual(30);
  });

  it('adds nothing the second time', () => {
    const db = createTestDb();
    addDemoLibrary(db, NOW);

    expect(addDemoLibrary(db, NOW)).toBe(0);
    expect(listDocuments(db)).toHaveLength(DEMO_DOCUMENT_COUNT);
  });

  it('links « Mémoire » to the example topic when it exists', () => {
    const db = createTestDb();
    seedIfEmpty(db, NOW);

    addDemoLibrary(db, NOW);

    const graph = getTopicGraph(db, NOW);
    const idOf = (name: string) => graph.topics.find((topic) => topic.name === name)?.id;
    const memory = idOf('Mémoire');
    const example = idOf('Exemple');
    expect(
      graph.links.some(
        (link) =>
          (link.sourceId === memory && link.targetId === example) ||
          (link.sourceId === example && link.targetId === memory),
      ),
    ).toBe(true);
  });
});
