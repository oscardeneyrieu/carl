import { and, count, eq, gte, inArray, lte } from 'drizzle-orm';

import { afterFirstReading, FIRST_STEP } from '@/lib/scheduler';

import { questions, reviewStates, type Question } from '../schema';
import type { CarlDb } from '../types';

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
    .set(afterFirstReading(now))
    .where(and(inArray(reviewStates.questionId, ids), eq(reviewStates.step, 0)))
    .run();
}

/** Questions déjà lues à réviser au plus tard à `date` (maintenant, ou l'heure d'un rappel futur). */
export function countDueQuestions(db: CarlDb, date: Date): number {
  return (
    db
      .select({ value: count() })
      .from(reviewStates)
      .where(and(gte(reviewStates.step, FIRST_STEP), lte(reviewStates.dueAt, date)))
      .get()?.value ?? 0
  );
}
