import { addDays } from '@/lib/time';

import { DEMO_LIBRARY, type DemoDocument, type DemoProgress } from './demo-library-data';
import {
  createDocument,
  DEFAULT_REVIEW_SETTINGS,
  findOrCreateTopic,
  getReadingDocument,
  linkTopics,
  listDocuments,
  markSectionRead,
  recordReview,
  startReminders,
} from './repositories';
import type { CarlDb } from './types';

/** Lecture datée de trois jours : le premier palier (un jour) est passé, les questions sont dues. */
const DUE_READING_DAYS_AGO = 3;

function readingDate(progress: DemoProgress, now: Date): Date {
  return progress === 'read' ? now : addDays(now, -DUE_READING_DAYS_AGO);
}

/** Lit toutes les parties, lance les rappels, et pour `known` réussit chaque question une fois. */
function applyProgress(db: CarlDb, documentId: number, progress: DemoProgress, now: Date): void {
  if (progress === 'unread') return;
  const document = getReadingDocument(db, documentId);
  if (!document) return;

  const readAt = readingDate(progress, now);
  for (const section of document.sections) markSectionRead(db, section.id, readAt);
  startReminders(db, documentId, DEFAULT_REVIEW_SETTINGS, readAt);

  if (progress !== 'known') return;
  for (const question of document.sections.flatMap((section) => section.questions)) {
    recordReview(db, question.id, 'known', now);
  }
}

function addDocument(db: CarlDb, topicId: number, demo: DemoDocument, now: Date): void {
  const createdAt = readingDate(demo.progress, now);
  const documentId = createDocument(
    db,
    { topicId, title: demo.title, sourceType: 'text', granularity: 2, parts: demo.parts },
    createdAt,
  );
  applyProgress(db, documentId, demo.progress, now);
}

/**
 * Ajoute la bibliothèque de test : plusieurs sujets reliés, des documents à divers stades
 * (non lus, à réviser, lus aujourd'hui, maîtrisés). Un document déjà présent dans son sujet
 * n'est pas recréé : appeler deux fois n'ajoute rien. Renvoie le nombre de documents ajoutés.
 */
export function addDemoLibrary(db: CarlDb, now: Date): number {
  return db.transaction((tx) => {
    let added = 0;
    const topicIds = new Map<string, number>();

    for (const demoTopic of DEMO_LIBRARY) {
      const topic = findOrCreateTopic(tx, demoTopic.name, now);
      topicIds.set(demoTopic.name, topic.id);
      const existing = new Set(listDocuments(tx, { topicId: topic.id }).map((document) => document.title));
      for (const demo of demoTopic.documents) {
        if (existing.has(demo.title)) continue;
        addDocument(tx, topic.id, demo, now);
        added += 1;
      }
    }

    // Les liens après coup : chaque sujet proche existe désormais.
    for (const demoTopic of DEMO_LIBRARY) {
      const topicId = topicIds.get(demoTopic.name);
      if (topicId !== undefined) linkTopics(tx, topicId, demoTopic.related);
    }
    return added;
  });
}

/** Taille de la bibliothèque de test, annoncée dans les Réglages. */
export const DEMO_LIBRARY_SIZE = {
  topics: DEMO_LIBRARY.length,
  documents: DEMO_LIBRARY.reduce((total, topic) => total + topic.documents.length, 0),
};
