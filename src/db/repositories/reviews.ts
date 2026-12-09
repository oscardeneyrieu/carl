import { and, asc, count, eq, gt, gte, isNotNull, lte, min } from 'drizzle-orm';

import { applyReview, FIRST_STEP, type ReviewResult, type ReviewSchedule } from '@/lib/scheduler';

import { planOf } from './review-plans';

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

/** Questions révisables : lues, rappels du document en place, dues au plus tard à `date`. */
export function isDueBy(date: Date) {
  return and(
    gte(reviewStates.step, FIRST_STEP),
    lte(reviewStates.dueAt, date),
    isNotNull(documents.remindersStartedAt),
  );
}

export interface DueFilter {
  /** Seulement les questions de ce sujet (« Réviser ce sujet »). */
  topicId?: number;
}

function inTopic(filter: DueFilter) {
  return filter.topicId === undefined ? undefined : eq(documents.topicId, filter.topicId);
}

/**
 * Questions dues, les plus en retard d'abord, avec au plus `sessionCap` questions par
 * document : les autres restent dues et passent aux séances suivantes.
 */
export function listDueQuestions(db: CarlDb, now: Date, filter: DueFilter = {}): DueQuestion[] {
  const rows = db
    .select({
      id: questions.id,
      prompt: questions.prompt,
      answer: questions.answer,
      step: reviewStates.step,
      topicName: topics.name,
      documentTitle: documents.title,
      sectionTitle: sections.title,
      documentId: documents.id,
      sessionCap: documents.sessionCap,
    })
    .from(reviewStates)
    .innerJoin(questions, eq(questions.id, reviewStates.questionId))
    .innerJoin(sections, eq(sections.id, questions.sectionId))
    .innerJoin(documents, eq(documents.id, sections.documentId))
    .innerJoin(topics, eq(topics.id, documents.topicId))
    .where(and(isDueBy(now), inTopic(filter)))
    .orderBy(asc(reviewStates.dueAt), asc(questions.id))
    .all();

  const taken = new Map<number, number>();
  return rows
    .filter((row) => {
      const alreadyTaken = taken.get(row.documentId) ?? 0;
      if (row.sessionCap !== null && alreadyTaken >= row.sessionCap) return false;
      taken.set(row.documentId, alreadyTaken + 1);
      return true;
    })
    .map(({ documentId: _documentId, sessionCap: _sessionCap, ...question }) => question);
}

/** Nombre de questions d'une séance à `date` (maintenant ou l'heure d'un rappel), plafonds compris. */
export function countDueQuestions(db: CarlDb, date: Date, filter: DueFilter = {}): number {
  const perDocument = db
    .select({ total: count(), sessionCap: documents.sessionCap })
    .from(reviewStates)
    .innerJoin(questions, eq(questions.id, reviewStates.questionId))
    .innerJoin(sections, eq(sections.id, questions.sectionId))
    .innerJoin(documents, eq(documents.id, sections.documentId))
    .where(and(isDueBy(date), inTopic(filter)))
    .groupBy(documents.id)
    .all();
  return perDocument.reduce(
    (sum, row) => sum + (row.sessionCap === null ? row.total : Math.min(row.total, row.sessionCap)),
    0,
  );
}

/**
 * Enregistre une réponse de révision : nouvelle étape et date (scheduler), plus une
 * ligne de journal, dans une même transaction. `null` (rien d'écrit) si la question
 * a disparu, n'a pas encore été lue ou n'est pas due.
 */
export function recordReview(db: CarlDb, questionId: number, result: ReviewResult, now: Date): ReviewSchedule | null {
  return db.transaction((tx) => {
    const current = tx
      .select({
        step: reviewStates.step,
        dueAt: reviewStates.dueAt,
        lapses: reviewStates.lapses,
        intervalScale: documents.intervalScale,
        masteryStep: documents.masteryStep,
      })
      .from(reviewStates)
      .innerJoin(questions, eq(questions.id, reviewStates.questionId))
      .innerJoin(sections, eq(sections.id, questions.sectionId))
      .innerJoin(documents, eq(documents.id, sections.documentId))
      .where(eq(reviewStates.questionId, questionId))
      .get();
    // Seule une question lue et due se révise : un double appui ne la fait pas monter deux fois.
    if (!current || current.step < FIRST_STEP || current.dueAt === null || current.dueAt > now) return null;

    const next = applyReview(current, result, now, planOf(current));
    tx.update(reviewStates).set(next).where(eq(reviewStates.questionId, questionId)).run();
    tx.insert(reviewLogs).values({ questionId, result, reviewedAt: now }).run();
    return next;
  });
}

/** Prochaine révision planifiée après `now`, ou `null` s'il n'y en a aucune. */
export function nextReviewDate(db: CarlDb, now: Date, filter: DueFilter = {}): Date | null {
  const row = db
    .select({ next: min(reviewStates.dueAt) })
    .from(reviewStates)
    .innerJoin(questions, eq(questions.id, reviewStates.questionId))
    .innerJoin(sections, eq(sections.id, questions.sectionId))
    .innerJoin(documents, eq(documents.id, sections.documentId))
    .where(
      and(
        gte(reviewStates.step, FIRST_STEP),
        gt(reviewStates.dueAt, now),
        isNotNull(documents.remindersStartedAt),
        inTopic(filter),
      ),
    )
    .get();
  return row?.next ?? null;
}
