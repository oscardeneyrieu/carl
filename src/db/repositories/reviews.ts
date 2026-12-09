import { and, asc, eq, gt, gte, lte, min } from 'drizzle-orm';

import { applyReview, FIRST_STEP, type ReviewResult, type ReviewSchedule } from '@/lib/scheduler';

import { documents, questions, reviewLogs, reviewStates, sections, topics } from '../schema';
import type { CarlDb } from '../types';

export interface DueQuestion {
  id: number;
  prompt: string;
  answer: string;
  step: number;
  topicName: string;
  documentTitle: string;
  sectionTitle: string;
}

/** Questions déjà lues dont la révision est due, les plus en retard d'abord. */
export function listDueQuestions(db: CarlDb, now: Date): DueQuestion[] {
  return db
    .select({
      id: questions.id,
      prompt: questions.prompt,
      answer: questions.answer,
      step: reviewStates.step,
      topicName: topics.name,
      documentTitle: documents.title,
      sectionTitle: sections.title,
    })
    .from(reviewStates)
    .innerJoin(questions, eq(questions.id, reviewStates.questionId))
    .innerJoin(sections, eq(sections.id, questions.sectionId))
    .innerJoin(documents, eq(documents.id, sections.documentId))
    .innerJoin(topics, eq(topics.id, documents.topicId))
    .where(and(gte(reviewStates.step, FIRST_STEP), lte(reviewStates.dueAt, now)))
    .orderBy(asc(reviewStates.dueAt), asc(questions.id))
    .all();
}

/**
 * Enregistre une réponse de révision : nouvelle étape et date (scheduler), plus une
 * ligne de journal, dans une même transaction. `null` (rien d'écrit) si la question
 * a disparu, n'a pas encore été lue ou n'est pas due.
 */
export function recordReview(db: CarlDb, questionId: number, result: ReviewResult, now: Date): ReviewSchedule | null {
  return db.transaction((tx) => {
    const current = tx.select().from(reviewStates).where(eq(reviewStates.questionId, questionId)).get();
    // Seule une question lue et due se révise : un double appui ne la fait pas monter deux fois.
    if (!current || current.step < FIRST_STEP || current.dueAt === null || current.dueAt > now) return null;

    const next = applyReview(current, result, now);
    tx.update(reviewStates).set(next).where(eq(reviewStates.questionId, questionId)).run();
    tx.insert(reviewLogs).values({ questionId, result, reviewedAt: now }).run();
    return next;
  });
}

/** Prochaine révision planifiée après `now`, ou `null` s'il n'y en a aucune. */
export function nextReviewDate(db: CarlDb, now: Date): Date | null {
  const row = db
    .select({ next: min(reviewStates.dueAt) })
    .from(reviewStates)
    .where(and(gte(reviewStates.step, FIRST_STEP), gt(reviewStates.dueAt, now)))
    .get();
  return row?.next ?? null;
}
