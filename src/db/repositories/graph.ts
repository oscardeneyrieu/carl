import { and, asc, eq, inArray, or, sql } from 'drizzle-orm';

import type { TopicPattern } from '@/theme/topics';

import { listDocuments, type DocumentSummary } from './documents';
import { countDueQuestions, isDueBy } from './reviews';

import { documents, questions, reviewStates, sections, topicLinks, topics } from '../schema';
import type { CarlDb } from '../types';

/** Une question est « maîtrisée » dès qu'elle a réussi une révision (palier 7 jours atteint). */
export const MASTERED_STEP = 2;

export interface GraphDocument {
  id: number;
  title: string;
  questionCount: number;
  masteredCount: number;
  /** Questions à réviser à la date donnée, plafonnées par la taille de séance du document. */
  dueCount: number;
}

export interface GraphTopic {
  id: number;
  name: string;
  pattern: TopicPattern;
  documents: GraphDocument[];
}

export interface GraphLink {
  sourceId: number;
  targetId: number;
}

export interface TopicGraph {
  topics: GraphTopic[];
  links: GraphLink[];
  /** Questions de la séance du jour, tous documents confondus. */
  dueTotal: number;
}

/** Statistiques de questions par document, en une requête. */
function questionStats(db: CarlDb, now: Date) {
  // Même règle que la séance de révision : le badge et la séance comptent les mêmes questions.
  const isDue = isDueBy(now);
  return db
    .select({
      documentId: documents.id,
      total: sql<number>`count(${questions.id})`.mapWith(Number),
      mastered:
        sql<number>`coalesce(sum(case when ${reviewStates.step} >= ${MASTERED_STEP} then 1 else 0 end), 0)`.mapWith(
          Number,
        ),
      due: sql<number>`coalesce(sum(case when ${isDue} then 1 else 0 end), 0)`.mapWith(Number),
    })
    .from(documents)
    .leftJoin(sections, eq(sections.documentId, documents.id))
    .leftJoin(questions, eq(questions.sectionId, sections.id))
    .leftJoin(reviewStates, eq(reviewStates.questionId, questions.id))
    .groupBy(documents.id)
    .all();
}

/**
 * Tout ce que dessine l'Accueil : les sujets qui ont au moins un document (du plus ancien au
 * plus récent), leurs documents et leurs statistiques, et les liens entre ces sujets.
 */
export function getTopicGraph(db: CarlDb, now: Date): TopicGraph {
  const documentRows = db
    .select({
      id: documents.id,
      title: documents.title,
      topicId: documents.topicId,
      sessionCap: documents.sessionCap,
    })
    .from(documents)
    .orderBy(asc(documents.createdAt), asc(documents.id))
    .all();
  if (documentRows.length === 0) return { topics: [], links: [], dueTotal: 0 };

  const stats = new Map(questionStats(db, now).map((row) => [row.documentId, row]));
  const topicIds = [...new Set(documentRows.map((row) => row.topicId))];
  const topicRows = db
    .select({ id: topics.id, name: topics.name, pattern: topics.color })
    .from(topics)
    .where(inArray(topics.id, topicIds))
    .orderBy(asc(topics.createdAt), asc(topics.id))
    .all();

  const graphTopics: GraphTopic[] = topicRows.map((topic) => ({
    ...topic,
    documents: documentRows
      .filter((row) => row.topicId === topic.id)
      .map((row) => {
        const own = stats.get(row.id);
        const due = Number(own?.due ?? 0);
        return {
          id: row.id,
          title: row.title,
          questionCount: Number(own?.total ?? 0),
          masteredCount: Number(own?.mastered ?? 0),
          dueCount: row.sessionCap === null ? due : Math.min(due, row.sessionCap),
        };
      }),
  }));

  const links = db
    .select({ sourceId: topicLinks.topicAId, targetId: topicLinks.topicBId })
    .from(topicLinks)
    .where(and(inArray(topicLinks.topicAId, topicIds), inArray(topicLinks.topicBId, topicIds)))
    .orderBy(asc(topicLinks.topicAId), asc(topicLinks.topicBId))
    .all();

  const dueTotal = graphTopics.reduce(
    (sum, topic) => sum + topic.documents.reduce((inner, document) => inner + document.dueCount, 0),
    0,
  );
  return { topics: graphTopics, links, dueTotal };
}

export interface LinkedTopic {
  id: number;
  name: string;
  pattern: TopicPattern;
}

export interface TopicDetail extends LinkedTopic {
  linked: LinkedTopic[];
  documents: DocumentSummary[];
  /** Questions de ce sujet à réviser à la date donnée. */
  dueCount: number;
}

/** Page sujet : le sujet, ses sujets liés et ses documents, ou `null` s'il n'existe pas. */
export function getTopicDetail(db: CarlDb, topicId: number, now: Date): TopicDetail | null {
  const topic = db
    .select({ id: topics.id, name: topics.name, pattern: topics.color })
    .from(topics)
    .where(eq(topics.id, topicId))
    .get();
  if (!topic) return null;

  const linkRows = db
    .select()
    .from(topicLinks)
    .where(or(eq(topicLinks.topicAId, topicId), eq(topicLinks.topicBId, topicId)))
    .all();
  const linkedIds = linkRows.map((link) => (link.topicAId === topicId ? link.topicBId : link.topicAId));
  const linked =
    linkedIds.length === 0
      ? []
      : db
          .select({ id: topics.id, name: topics.name, pattern: topics.color })
          .from(topics)
          .where(inArray(topics.id, linkedIds))
          .orderBy(asc(topics.name))
          .all();

  return {
    ...topic,
    linked,
    documents: listDocuments(db, { topicId }),
    dueCount: countDueQuestions(db, now, { topicId }),
  };
}
