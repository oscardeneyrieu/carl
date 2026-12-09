import { asc, count, desc, eq, inArray } from 'drizzle-orm';

import { documents, questions, reviewStates, sections, topics, type Granularity, type SourceType } from '../schema';
import type { CarlDb } from '../types';

export interface NewQuestion {
  prompt: string;
  answer: string;
}

export interface NewPart {
  title: string;
  content: string;
  questions: readonly NewQuestion[];
}

export interface NewDocument {
  topicId: number;
  title: string;
  sourceType: SourceType;
  granularity: Granularity;
  parts: readonly NewPart[];
}

/**
 * Enregistre un document, ses parties et ses questions en une transaction.
 * Chaque question démarre à l'étape 0 (pas encore lue, pas de date de révision).
 */
export function createDocument(db: CarlDb, input: NewDocument, now: Date): number {
  return db.transaction((tx) => {
    const document = tx
      .insert(documents)
      .values({
        topicId: input.topicId,
        title: input.title,
        sourceType: input.sourceType,
        granularity: input.granularity,
        createdAt: now,
      })
      .returning({ id: documents.id })
      .get();

    input.parts.forEach((part, order) => {
      const section = tx
        .insert(sections)
        .values({ documentId: document.id, order, title: part.title, content: part.content })
        .returning({ id: sections.id })
        .get();

      for (const question of part.questions) {
        const created = tx
          .insert(questions)
          .values({ sectionId: section.id, prompt: question.prompt, answer: question.answer, createdAt: now })
          .returning({ id: questions.id })
          .get();
        tx.insert(reviewStates).values({ questionId: created.id, step: 0 }).run();
      }
    });

    return document.id;
  });
}

export interface DocumentSummary {
  id: number;
  title: string;
  topicName: string;
  sectionCount: number;
  readCount: number;
  questionCount: number;
  /** Rappels mis en place (fin de la première lecture). */
  remindersStarted: boolean;
}

export interface DocumentFilter {
  /** Seulement les documents de ce sujet. */
  topicId?: number;
}

/** Documents du plus récent au plus ancien, avec leur avancement de lecture. */
export function listDocuments(db: CarlDb, filter: DocumentFilter = {}): DocumentSummary[] {
  const rows = db
    .select({
      id: documents.id,
      title: documents.title,
      topicName: topics.name,
      remindersStartedAt: documents.remindersStartedAt,
    })
    .from(documents)
    .innerJoin(topics, eq(topics.id, documents.topicId))
    .where(filter.topicId === undefined ? undefined : eq(documents.topicId, filter.topicId))
    .orderBy(desc(documents.createdAt), desc(documents.id))
    .all();
  if (rows.length === 0) return [];

  const sectionRows = db
    .select({ documentId: sections.documentId, readAt: sections.readAt })
    .from(sections)
    .where(
      inArray(
        sections.documentId,
        rows.map((row) => row.id),
      ),
    )
    .all();

  const questionCounts = countQuestionsByDocument(
    db,
    rows.map((row) => row.id),
  );

  return rows.map(({ remindersStartedAt, ...row }) => {
    const own = sectionRows.filter((section) => section.documentId === row.id);
    return {
      ...row,
      sectionCount: own.length,
      readCount: own.filter((section) => section.readAt !== null).length,
      questionCount: questionCounts.get(row.id) ?? 0,
      remindersStarted: remindersStartedAt !== null,
    };
  });
}

function countQuestionsByDocument(db: CarlDb, documentIds: readonly number[]): Map<number, number> {
  const rows = db
    .select({ documentId: sections.documentId, total: count() })
    .from(questions)
    .innerJoin(sections, eq(sections.id, questions.sectionId))
    .where(inArray(sections.documentId, [...documentIds]))
    .groupBy(sections.documentId)
    .all();
  return new Map(rows.map((row) => [row.documentId, row.total]));
}

export interface ReadingQuestion {
  id: number;
  prompt: string;
  answer: string;
}

export interface ReadingSection {
  id: number;
  order: number;
  title: string;
  content: string;
  read: boolean;
  questions: ReadingQuestion[];
}

export interface ReadingDocument {
  id: number;
  title: string;
  topicName: string;
  /** Rappels mis en place : sinon, l'écran de fin propose les curseurs. */
  remindersStarted: boolean;
  sections: ReadingSection[];
}

/** Document complet pour l'écran de lecture, parties dans l'ordre. */
export function getReadingDocument(db: CarlDb, documentId: number): ReadingDocument | null {
  const document = db
    .select({
      id: documents.id,
      title: documents.title,
      topicName: topics.name,
      remindersStartedAt: documents.remindersStartedAt,
    })
    .from(documents)
    .innerJoin(topics, eq(topics.id, documents.topicId))
    .where(eq(documents.id, documentId))
    .get();
  if (!document) return null;
  const { remindersStartedAt, ...identity } = document;

  const sectionRows = db
    .select()
    .from(sections)
    .where(eq(sections.documentId, documentId))
    .orderBy(asc(sections.order))
    .all();

  const questionRows =
    sectionRows.length === 0
      ? []
      : db
          .select({
            id: questions.id,
            sectionId: questions.sectionId,
            prompt: questions.prompt,
            answer: questions.answer,
          })
          .from(questions)
          .where(
            inArray(
              questions.sectionId,
              sectionRows.map((section) => section.id),
            ),
          )
          .orderBy(asc(questions.id))
          .all();

  return {
    ...identity,
    remindersStarted: remindersStartedAt !== null,
    sections: sectionRows.map((section) => {
      const own = questionRows.filter((question) => question.sectionId === section.id);
      return {
        id: section.id,
        order: section.order,
        title: section.title,
        content: section.content,
        read: section.readAt !== null,
        questions: own.map(({ id, prompt, answer }) => ({ id, prompt, answer })),
      };
    }),
  };
}

export function deleteDocument(db: CarlDb, documentId: number): void {
  db.delete(documents).where(eq(documents.id, documentId)).run();
}
