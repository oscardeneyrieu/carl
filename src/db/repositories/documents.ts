import { asc, count, desc, eq, inArray, min } from 'drizzle-orm';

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
}

/** Une partie est lue quand aucune de ses questions n'est encore à l'étape 0. */
function isRead(minStep: number | null): boolean {
  return minStep === null || minStep >= 1;
}

/** Documents du plus récent au plus ancien, avec leur avancement de lecture. */
export function listDocuments(db: CarlDb): DocumentSummary[] {
  const rows = db
    .select({ id: documents.id, title: documents.title, topicName: topics.name })
    .from(documents)
    .innerJoin(topics, eq(topics.id, documents.topicId))
    .orderBy(desc(documents.createdAt), desc(documents.id))
    .all();
  if (rows.length === 0) return [];

  const sectionRows = db
    .select({
      documentId: sections.documentId,
      sectionId: sections.id,
      minStep: min(reviewStates.step),
    })
    .from(sections)
    .leftJoin(questions, eq(questions.sectionId, sections.id))
    .leftJoin(reviewStates, eq(reviewStates.questionId, questions.id))
    .where(
      inArray(
        sections.documentId,
        rows.map((row) => row.id),
      ),
    )
    .groupBy(sections.id)
    .all();

  const questionCounts = countQuestionsByDocument(
    db,
    rows.map((row) => row.id),
  );

  return rows.map((row) => {
    const own = sectionRows.filter((section) => section.documentId === row.id);
    return {
      ...row,
      sectionCount: own.length,
      readCount: own.filter((section) => isRead(section.minStep)).length,
      questionCount: questionCounts.get(row.id) ?? 0,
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
  sections: ReadingSection[];
}

/** Document complet pour l'écran de lecture, parties dans l'ordre. */
export function getReadingDocument(db: CarlDb, documentId: number): ReadingDocument | null {
  const document = db
    .select({ id: documents.id, title: documents.title, topicName: topics.name })
    .from(documents)
    .innerJoin(topics, eq(topics.id, documents.topicId))
    .where(eq(documents.id, documentId))
    .get();
  if (!document) return null;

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
            step: reviewStates.step,
          })
          .from(questions)
          .leftJoin(reviewStates, eq(reviewStates.questionId, questions.id))
          .where(
            inArray(
              questions.sectionId,
              sectionRows.map((section) => section.id),
            ),
          )
          .orderBy(asc(questions.id))
          .all();

  return {
    ...document,
    sections: sectionRows.map((section) => {
      const own = questionRows.filter((question) => question.sectionId === section.id);
      return {
        id: section.id,
        order: section.order,
        title: section.title,
        content: section.content,
        read: own.every((question) => (question.step ?? 0) >= 1),
        questions: own.map(({ id, prompt, answer }) => ({ id, prompt, answer })),
      };
    }),
  };
}

export function deleteDocument(db: CarlDb, documentId: number): void {
  db.delete(documents).where(eq(documents.id, documentId)).run();
}
