import { and, count, eq, gte, inArray, lte } from 'drizzle-orm';

import { addDays } from '@/lib/time';

import { questions, reviewStates, type Question } from '../schema';
import type { CarlDb } from '../types';

/** Après la première lecture d'une partie : étape 1, révision le lendemain. */
export const FIRST_READING_STEP = 1;
export const FIRST_READING_DELAY_DAYS = 1;

export function getQuestion(db: CarlDb, questionId: number): Question | null {
  return db.select().from(questions).where(eq(questions.id, questionId)).get() ?? null;
}

export interface QuestionEdit {
  prompt: string;
  answer: string;
}

export function updateQuestion(db: CarlDb, questionId: number, edit: QuestionEdit): void {
  db.update(questions).set({ prompt: edit.prompt, answer: edit.answer }).where(eq(questions.id, questionId)).run();
}

export function deleteQuestion(db: CarlDb, questionId: number): void {
  db.delete(questions).where(eq(questions.id, questionId)).run();
}

/**
 * Marque une partie comme lue : ses questions encore à l'étape 0 passent à l'étape 1,
 * à revoir dans un jour. Les questions déjà planifiées ne bougent pas (relecture).
 */
export function markSectionRead(db: CarlDb, sectionId: number, now: Date): void {
  const ids = db
    .select({ id: questions.id })
    .from(questions)
    .where(eq(questions.sectionId, sectionId))
    .all()
    .map((row) => row.id);
  if (ids.length === 0) return;

  db.update(reviewStates)
    .set({ step: FIRST_READING_STEP, dueAt: addDays(now, FIRST_READING_DELAY_DAYS) })
    .where(and(inArray(reviewStates.questionId, ids), eq(reviewStates.step, 0)))
    .run();
}

/** Questions déjà lues dont la date de révision est passée. */
export function countDueQuestions(db: CarlDb, now: Date): number {
  return (
    db
      .select({ value: count() })
      .from(reviewStates)
      .where(and(gte(reviewStates.step, FIRST_READING_STEP), lte(reviewStates.dueAt, now)))
      .get()?.value ?? 0
  );
}
